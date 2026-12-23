import * as T from 'three'

const $=s=>document.querySelector(s)
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>x*x*(3-2*x)
const pitY=-1.83

// A locally generated pose gives mouse and touch the same interaction as a camera.
function samplePose(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=200
 const g=canvas.getContext('2d')
 g.lineCap='round';g.lineJoin='round'
 function line(width,...points){
   g.lineWidth=width;g.beginPath()
   for(const [x,y] of points)g.lineTo(x,y)
   g.stroke()
 }
 g.beginPath();g.ellipse(100,24,16,20,0,0,Math.PI*2);g.fill()
 line(17,[100,32],[100,62])
 line(48,[100,72],[100,113])
 line(19,[80,59],[53,89],[28,64])
 line(18,[118,60],[145,69],[165,30])
 line(22,[89,115],[79,154],[65,188])
 line(22,[111,115],[122,150],[135,188])
 const pixels=g.getImageData(0,0,200,200).data
 return {w:200,h:200,bytes:Uint8Array.from({length:40000},(_,i)=>pixels[4*i+3]>128)}
}

export function createPresence(scene,low,still,sound){
 const group=new T.Group()
 scene.add(group);group.visible=false
 const video=document.createElement('video')
 video.muted=video.playsInline=true
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d',{alpha:false})
 const N=low?4400:9000, per=low?38:72
 const xyz=new Float32Array(N*3),colors=new Float32Array(N*3)
 const geo=new T.BufferGeometry()
 const positions=new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',positions)
 geo.setAttribute('color',new T.BufferAttribute(colors,3))
 const cloud=new T.Points(geo,new T.PointsMaterial({size:.025,vertexColors:true,transparent:true,depthWrite:false,fog:false}))
 cloud.frustumCulled=false; group.add(cloud)
 const pieces=[],status=$('#status'),hint=$('#hint'),toggle=$('#camera')
 const shake=$('#shake'),finish=$('#finish'),invite=$('#invite')
 let worker,stream,epoch=0,busy=false,last=0,previous,timer,mode='',pose,models
 let energy=0,burst=-Infinity,bursts=0,frozen=0,done=false,lean=0,dx=0,lastX,first=0
 let current=[],waitStart=0,notice='',moved=false,offline=false
 const demo=samplePose()
 function attach(source){models=source}
 function stop(){
   epoch++;clearTimeout(timer)
   stream?.getTracks().forEach(t=>t.stop());stream=null
   video.srcObject=null;worker?.terminate();worker=null
   ctx.clearRect(0,0,canvas.width,canvas.height)
   busy=false;previous=null;toggle.textContent='Input'
 }
 function reset(){
   stop();mode='';pose=null;energy=bursts=frozen=lean=dx=first=waitStart=0
   burst=-Infinity;done=moved=offline=false;current=[];notice='';lastX=null
   pieces.forEach(o=>group.remove(o));pieces.length=0
   group.visible=false;group.scale.setScalar(1);group.rotation.set(0,0,0)
   xyz.fill(0);shake.hidden=finish.hidden=true;invite.hidden=false
   status.textContent='';document.body.classList.remove('tracking','choosing','shaking')
 }
 function mask({bytes,w,h}){
   let delta=0,left=w,right=0,top=h,bottom=0
   const points=[],edge=[]
   for(let i=0;i<bytes.length;i++){
     if(previous&&previous[i]!==bytes[i])delta++
     if(!bytes[i])continue
     const x=i%w,y=Math.floor(i/w)
     left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
     points.push(i)
     if(x===0||x===w-1||!bytes[i-1]||!bytes[i+1]||!bytes[i-w]||!bytes[i+w])edge.push(i)
   }
   previous=bytes
   if(points.length<bytes.length*.009||bottom-top<10)return false
   offline=false
   if(!first)first=performance.now()
   const change=delta/points.length
   if(change>.044)moved=true
   energy=Math.max(energy,change)
   const height=bottom-top, width=right-left+1
   const sign=mode==='camera'?-1:1
   const offset=sign*((left+right)/2/w-.5)*.36
   const point=i=>[(i%w-(left+right)/2)/height*sign+offset,(bottom-Math.floor(i/w))/height]
   // Keep each sample at a stable height as the contour moves.
   const sample=(list,n)=>point(list[Math.min(list.length-1,Math.floor(n*list.length))])
   const dots=[],anchors=[]
   for(let i=0;i<N;i++){
     const rim=i%4===0
     dots.push(sample(rim?edge:points,i/N))
     colors.set(rim?[.47,1,.87]:[.075,.42,.4],i*3)
   }
   geo.attributes.color.needsUpdate=true
   for(let i=0;i<3*per;i++){
     const layer=Math.floor(i/per)
     const f=1-(layer+(i%per+.5)/per)/3
     anchors.push(sample(points,f))
   }
   pose={dots,anchors,width:width/height,size:Math.sqrt(points.length/(height*height*3*per)),offset}
   return true
 }
 function enter(kind,note=''){
   mode=kind;invite.hidden=true;status.textContent=note;notice=note
   document.body.classList.add('tracking')
   document.body.classList.remove('choosing')
   previous=null;first=0;pose=null;moved=false;offline=false
   toggle.textContent=kind==='camera'?'Camera off':'Input'
   if(kind==='sample')mask(demo)
 }
 function fallback(note){
   stop();enter('sample',note)
 }
 async function send(id){
   if(busy||id!==epoch)return
   busy=true
   try{
     const frame=await createImageBitmap(canvas)
     if(id!==epoch){frame.close();return}
     worker.postMessage(frame,[frame])
   }catch{if(id===epoch)fallback('Sample shadow · Camera unavailable')}
 }
 function sample(now){
   if(busy||now-last<(low?170:95)||video.readyState<2||!worker||!worker.loaded)return
   last=now;ctx.drawImage(video,0,0,canvas.width,canvas.height);send(epoch)
 }
 async function start(file){
   stop();const id=epoch
   enter(file?'photo':'camera')
   toggle.textContent='Cancel'
   status.textContent='Preparing your shadow…'
   timer=setTimeout(()=>{if(id===epoch)fallback('Taking too long · Sample shadow')},35000)
   try{
     if(file){
       const image=await createImageBitmap(file)
       if(id!==epoch){image.close();return}
       const scale=320/Math.max(image.width,image.height)
       canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale)
       ctx.drawImage(image,0,0,canvas.width,canvas.height);image.close()
     }else{
       const input=await navigator.mediaDevices.getUserMedia({audio:false,video:{width:{ideal:640},height:{ideal:480},facingMode:'user'}})
       if(id!==epoch){input.getTracks().forEach(t=>t.stop());return}
       stream=input;input.getVideoTracks()[0].onended=()=>{if(id===epoch)fallback('Camera disconnected · Sample shadow')}
       video.srcObject=input;await video.play()
       if(id!==epoch)return
       canvas.width=256;canvas.height=Math.round(256*video.videoHeight/video.videoWidth)
     }
     worker=new Worker(new URL('./mask-worker.js',import.meta.url),{type:'module'})
     worker.onerror=()=>{if(id===epoch)fallback('Tracking unavailable · Sample shadow')}
     worker.onmessage=({data})=>{
       if(id!==epoch)return
       if(data.error){fallback('Tracking unavailable · Sample shadow');return}
       if(data.ready){worker.loaded=true;if(file)send(id);return}
       busy=false;clearTimeout(timer)
       const ok=mask(data)
       if(file){
         stop()
         if(!ok)fallback('No person found · Sample shadow')
       }else{
         offline=!ok
         toggle.textContent=ok?'Camera off':'Use sample'
       }
     }
   }catch{if(id===epoch)fallback(file?'Photo unavailable · Sample shadow':'Camera unavailable · Sample shadow')}
 }
 $('#enable').onclick=()=>start()
 $('#skip').onclick=()=>fallback('')
 $('#upload').onclick=()=>$('#photo').click()
 $('#photo').onchange=e=>{
   const file=e.target.files[0];e.target.value=''
   if(file)start(file)
 }
 toggle.onclick=()=>{
   if(frozen)return
   if(stream||worker||mode==='camera'){fallback('Camera off · Sample shadow');return}
   if(!mode)return
   invite.hidden=!invite.hidden
   document.body.classList.toggle('choosing',!invite.hidden)
 }
 addEventListener('pagehide',()=>{if(stream||worker)fallback('Sample shadow')})
 function scatter(){
   const now=performance.now()
   if(!waitStart||frozen||now-burst<2100)return
   burst=now;bursts++;sound.play('throw',0,1);energy=0
 }
 shake.onclick=scatter
 finish.onclick=()=>{
   if(frozen||!bursts||performance.now()-burst<1900)return
   frozen=performance.now();stop();shake.hidden=finish.hidden=true;invite.hidden=true
   toggle.hidden=true;sound.play('dive')
 }
 addEventListener('pointermove',e=>{
   if(!pose||frozen||mode==='camera')return
   if(lastX!=null){
     const d=(e.clientX-lastX)/innerWidth
     if(Math.abs(d)>.01)moved=true
     energy+=Math.abs(d)*1.8
   }
   lastX=e.clientX;dx=(e.clientX/innerWidth-.5)*.57
 })
 function addLayer(item){
   if(!mode)fallback('')
   
   invite.hidden=true;document.body.classList.remove('choosing')
   current.push(item)
   for(let j=0;j<per;j++){
     const obj=models[item.i].clone()
     obj.visible=true;obj.scale.setScalar(0)
     obj.rotation.set(j*.72,j*1.41,j*2.4)
     pieces.push(obj);group.add(obj)
   }
 }
 function frame(now,aspect,active){
   if(!active||!mode){group.visible=false;return}
   if(!pose)group.visible=false
   if(mode==='camera'&&!frozen&&!document.hidden)sample(now)
   if(!pose){
     hint.textContent=offline?'Step into the frame, or choose a sample shadow.':'Wait for your outline, or press Cancel to try a sample.'
     if(offline)status.textContent='Step into the frame'
     return
   }
   const n=current.length
   const age=now-first
   if(n===3&&!waitStart&&now-current[2].drop.t>1350){
     waitStart=now;energy=0
     document.body.classList.add('shaking')
   }
   if(waitStart&&!frozen&&invite.hidden&&energy>.12&&now-waitStart>350&&!bursts)scatter()
   energy*=.66
   const since=now-burst
   if(waitStart&&!frozen){
     shake.hidden=since<2100;finish.hidden=!bursts||since<1900
     status.textContent=since<950?'There it goes.':since<2100?'It all comes back.':bursts?'Choose your final pose':'Try to shake it off'
     hint.textContent=since<2100?'You can move it. You can’t make it disappear.':bursts?'Hold a pose, then freeze your shadow.':mode==='camera'?'Wave your arms or lean quickly from side to side.':'Swipe across your shadow or tap Shake.'
   }else if(frozen){
     status.textContent='Nothing goes away.'
     hint.textContent='Your shadow is going in, too.'
   }else{
     status.textContent=offline?'Step back into view':notice&&age<4500?notice:['That’s your shadow','One throw. It stays with you.','Two throws. Still here.','You carry all three.'][n]
     hint.textContent=n===0&&!moved&&age<4800?(mode==='camera'?'Wave to see your shadow move.':'Move your pointer or swipe to shift your shadow.'):n<3?'Drag a piece into the pit or tap to discard.':'Watch your shadow fill.'
   }
   const collapse=frozen?ease(clamp((now-frozen-450)/1200)):0
   done=collapse===1
   group.visible=true
   const height=Math.min(5.65,aspect*9.6/(pose.width+.18+Math.abs(lean)*.8))
   group.position.set(0,pitY,.22)
   group.scale.setScalar(height*(1-collapse))
   if(!frozen)lean+=(dx-lean)*.21
   const wave=since<1900?Math.sin(Math.PI*since/1900)**1.3:0
   const scatterSize=wave*(still?.26:1)*(1+.14*Math.min(3,bursts))
   for(let i=0;i<N;i++){
     const [x,y]=pose.dots[i],p=i*3
     const a=i*2.4
     xyz[p]=x+lean*y+scatterSize*.36*Math.sin(a)
     xyz[p+1]=y+scatterSize*.32*Math.cos(a)
     xyz[p+2]=.032*Math.sin(a)
   }
   positions.needsUpdate=true
   cloud.material.opacity=n?.56:.94
   pieces.forEach((obj,i)=>{
     const layer=Math.floor(i/per),item=current[layer]
     const [x,y]=pose.anchors[i],a=i*2.399+bursts*.8
     const fill=ease(clamp((now-item.drop.t-320-(i%per)*370/per)/620))
     const kick=scatterSize*(.33+.41*(i%17)/17)
     obj.position.set((x+y*lean)*fill+kick*Math.cos(a),y*fill+kick*Math.sin(a),.052+.042*Math.sin(i*37)+kick*.37)
     obj.rotation.z=a+wave*5
     obj.scale.setScalar(fill*pose.size*(1.45+.33*Math.sin(i))*(1+.06*Math.min(4,bursts)))
   })
 }
 function sculpture(zoom,aspect){
   if(!pose||!done||zoom<=.44)return
   const reveal=ease(clamp((zoom-.44)/.56))
   const height=Math.min(29,aspect*44/(pose.width+.31))
   group.visible=true;group.position.set(-height*(pose.offset+lean*.5),3.4-height*.5,-25)
   group.scale.setScalar(height*reveal)
   cloud.material.opacity=.74;cloud.material.size=.15
   pieces.forEach((obj,i)=>{
     const [x,y]=pose.anchors[i]
     obj.position.set(x+y*lean,y,Math.sin(i*37)*.085)
     obj.scale.setScalar(pose.size*(1.42+.34*Math.sin(i)))
   })
 }
 return {attach,frame,sculpture,addLayer,reset(){
   reset();toggle.hidden=false;cloud.material.size=.025
 },get pending(){return !!mode&&!pose},get done(){return done}}
}
