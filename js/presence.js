import * as T from 'three'

// Camera frames stay in memory. Only a low resolution binary mask leaves the worker.
export function createPresence(scene,low,still){
 const $=s=>document.querySelector(s)
 const video=document.createElement('video')
 video.muted=true;video.playsInline=true
 const c=document.createElement('canvas')
 c.width=224;c.height=168
 const ctx=c.getContext('2d',{alpha:false})
 const fragments=new T.Group()
 scene.add(fragments)
 function attach(models){
   if(fragments.children.length)return
   for(let i=0;i<(low?5:15);i++){
     const piece=models[i%models.length].clone()
     fragments.add(piece)
   }
   fragments.visible=false
 }
 const n=low?1600:4500
 const xyz=new Float32Array(n*3),colors=new Float32Array(n*3)
 const geo=new T.BufferGeometry()
 const positions=new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',positions)
 geo.setAttribute('color',new T.BufferAttribute(colors,3))
 const palette=[0xb9ece2,0x5fa39e,0x8dc8c0,0xeef1d2,0xbd8c50].map(x=>new T.Color(x))
 for(let i=0;i<n;i++)palette[(i*13%31)%5].toArray(colors,3*i)
 const cloud=new T.Points(geo,new T.PointsMaterial({size:.043,vertexColors:true,transparent:true,depthWrite:false,fog:false}))
 cloud.frustumCulled=false;cloud.visible=fragments.visible=false;scene.add(cloud)
 let worker,stream,epoch=0,ready=false,busy=false,paused=false,last=0,previous,elapsed=0
 let body=[],edge=[],motion=0,seen=false,progress=0,lastTime=0,timeout,serial=0
 const status=$('#status'),toggle=$('#camera')
 function reset(){
   serial++;elapsed=0;progress=0;seen=false;motion=0;previous=null
   body=[];edge=[];xyz.fill(0);cloud.visible=fragments.visible=false
   document.body.classList.remove('tracking')
   if(stream)status.textContent='Move into view'
 }
 function stop(note=''){
   epoch++;clearTimeout(timeout)
   if(stream)stream.getTracks().forEach(t=>t.stop())
   stream=null;video.srcObject=null;worker?.terminate();worker=null
   ready=busy=paused=false;ctx.clearRect(0,0,c.width,c.height)
   document.body.classList.remove('tracking')
   toggle.textContent='Camera';reset();status.textContent=note
 }
 function fail(){stop('Camera unavailable · You can still throw')}
 function mask({bytes,w,h}){
   let delta=0
   const next=[],rim=[]
   for(let i=0;i<bytes.length;i++){
     if(previous && previous[i]!==bytes[i])delta++
     if(!bytes[i])continue
     const x=i%w,y=Math.floor(i/w)
     const point=[.5-x/w,1-y/h]
     next.push(point)
     if(!bytes[i-1]||!bytes[i+1]||!bytes[i-w]||!bytes[i+w])rim.push(point)
   }
   previous=bytes
   motion=.6*motion+.4*Math.min(1,delta/bytes.length*13)
   body=next;edge=rim.length?rim:next
   if(body.length>80)seen=true
 }
 async function enable(){
   stop();const id=epoch
   $('#invite').hidden=true
   toggle.textContent='Cancel camera';status.textContent='Connecting…'
   try{
     const input=await navigator.mediaDevices.getUserMedia({audio:false,video:{width:{ideal:480},height:{ideal:360},facingMode:'user'}})
     if(id!==epoch){input.getTracks().forEach(t=>t.stop());return}
     stream=input;input.getVideoTracks()[0].onended=()=>{if(id===epoch)fail()}
     video.srcObject=input;await video.play()
     if(id!==epoch)return
     toggle.textContent='Camera off';status.textContent='Tracing presence…'
     worker=new Worker(new URL('./mask-worker.js',import.meta.url),{type:'module'})
     timeout=setTimeout(()=>{if(epoch===id&&!ready)fail()},30000)
     worker.onerror=()=>{if(id===epoch)fail()}
     worker.onmessage=({data})=>{
       if(id!==epoch)return
       if(data.error){fail();return}
       if(data.ready){ready=true;status.textContent='Move into view';return}
       busy=false
       if(!paused&&serial===sent)mask(data)
     }
   }catch{if(id===epoch)fail()}
 }
 let sent=0
 async function sample(now){
   if(busy||now-last<(low?170:95)||video.readyState<2)return
   const id=epoch
   busy=true;last=now;sent=serial
   try{
     const w=video.videoWidth,h=video.videoHeight,s=Math.min(w/4,h/3)
     ctx.drawImage(video,(w-4*s)/2,(h-3*s)/2,s*4,s*3,0,0,c.width,c.height)
     const bitmap=await createImageBitmap(c)
     if(id!==epoch){bitmap.close();return}
     worker.postMessage(bitmap,[bitmap])
   }catch{if(id===epoch)fail()}
 }
 $('#enable').onclick=enable
 $('#skip').onclick=()=>$('#invite').hidden=true
 toggle.onclick=()=>{
   if(stream||toggle.textContent==='Cancel camera')stop()
   else {$('#invite').hidden=!$('#invite').hidden;status.textContent=''}
 }
 addEventListener('pagehide',()=>stop())
 function frame(now,count,pulse,active,aspect){
   const dt=Math.min(.15,(now-lastTime)/1000);lastTime=now
   if(!ready)return
   const suspend=!active||document.hidden||progress>=1
   if(suspend!==paused){
     paused=suspend
     stream.getVideoTracks().forEach(t=>t.enabled=!paused)
   }
   if(suspend){cloud.visible=fragments.visible=false;return}
   sample(now)
   if(body.length<80){
     cloud.visible=fragments.visible=false;document.body.classList.remove('tracking')
     status.textContent='Move into view';return
   }
   elapsed+=dt*(1+motion*.38)
   progress=Math.min(1,Math.max(progress,elapsed/29)+dt*(count===3?1.2:count*.017))
   elapsed=Math.max(elapsed,progress*29)
   const stage=Math.min(4,Math.floor(progress*5))
   const label=['Presence','Contamination','Accumulation','Dissolution','Absorption'][stage]
   if(status.textContent!==label)status.textContent=label
   document.body.classList.add('tracking')
   const density=Math.min(1,.13+progress*1.22+motion*.24+count*.1)
   const visible=Math.floor(n*density)
   const scale=Math.min(4.25,aspect*6.3)
   const t=still?0:now*.001
   for(let i=0;i<visible;i++){
     const j=i*3,seed=(i*719%997)/997
     const pool=seed<Math.max(.15,.95-progress*1.8)?edge:body
     const [x,y]=pool[(i*7919+17)%pool.length]
     const loss=Math.min(1,Math.max(0,(progress-.58-seed*.25)/.17))
     const escape=still?0:Math.pow(Math.max(0,Math.sin(i*19+t*1.4)),12)*(.18+motion*.3)
     const k=(1-loss)*(1-pulse*(.09+.04*count))
     const follow=1-Math.exp(-dt*(7+seed*6))
     const sway=escape+.016+motion*.06
     xyz[j]+=(k*(x*scale*1.33+Math.sin(i+t)*sway+loss*Math.sin(i+t*4))-xyz[j])*follow
     xyz[j+1]+=(k*(.14+y*scale+Math.cos(i+t)*sway)-xyz[j+1])*follow
     xyz[j+2]=.09+seed*.38
   }
   geo.setDrawRange(0,visible);positions.needsUpdate=true
   cloud.material.opacity=Math.min(.93,elapsed*1.4,(1-progress)*11)
   cloud.visible=fragments.visible=true
   // Fragments lift out of the rim and join individual points in the mask.
   fragments.children.forEach((piece,i)=>{
     const growth=Math.min(1,Math.max(0,(progress-.14-i*.024+count*.055)*5))
     const j=(i*113+29)*3
     const k=Math.min(1,Math.max(0,(visible-j/3)/60))*growth
     const blend=1-Math.exp(-dt*4)
     piece.visible=k>0 && progress<1
     if(!piece.visible){piece.position.set(0,0,0);return}
     piece.position.x+=(xyz[j]*k-piece.position.x)*blend
     piece.position.y+=(xyz[j+1]*k-piece.position.y)*blend
     piece.position.z=.5
     piece.scale.setScalar((.12+.045*(i%4))*k*Math.min(1,(1-progress)*6)*scale/4.25)
     piece.rotation.set(i+t*.25,i*11+t*.7,i+t)
   })
   if(progress>=1){document.body.classList.remove('tracking');status.textContent='Your trace remains'}
 }
 return {frame,attach,reset,get seen(){return seen},get active(){return ready}}
}
