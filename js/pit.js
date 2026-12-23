import * as T from 'three'

export function createPit(scene,portal,low,still){
 const drift=new T.Group()
 scene.add(drift)
 const glow=new T.PointLight(0x66ffdf,10,9)
 glow.position.set(0,.5,1.7);scene.add(glow)
 const fog=new T.FogExp2(0x032328,.05)
 const depth=new T.Group()
 portal.add(depth)
 // Broken contour lines recede down the shaft, fading towards its centre.
 const paths=[]
 for(let j=0;j<18;j++){
   const points=[]
   for(let i=0;i<=116;i++){
     const a=i*.049
     const r=1+.016*Math.sin(a*5+j*.25)+.012*Math.cos(a*13)
     points.push(new T.Vector3(Math.cos(a)*r,Math.sin(a)*r,0))
   }
   const line=new T.Line(new T.BufferGeometry().setFromPoints(points),
     new T.LineBasicMaterial({color:0x53c9b4,transparent:true,depthWrite:false,fog:false}))
   line.position.z=.012;line.renderOrder=2
   depth.add(line);paths.push(line)
 }
 const count=low?460:1250
 const attr=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const grit=new T.Points(new T.BufferGeometry().setAttribute('position',attr),
   new T.PointsMaterial({size:.027,color:0xa3dcca,transparent:true,opacity:.72,depthWrite:false}))
 grit.position.y=-1.83;grit.renderOrder=3;grit.frustumCulled=false;drift.add(grit)
 const scraps=[]
 function fresh(models){
   if(!scraps.length)for(let i=0;i<(low?16:32);i++){
     const obj=models[(i*7+3)%models.length].clone()
     obj.visible=true;drift.add(obj);scraps.push(obj)
   }
   for(const obj of scraps){
     obj.userData={u:Math.random(),v:Math.random(),phase:Math.random()*6.28,speed:.08+Math.random()*.18}
   }
 }
 function update(t,aspect,rx,ry,pulse,drops,travel,sketch){
   drift.visible=glow.visible=travel<.22
   if(!drift.visible)return
   if(!travel)scene.fog=fog
   const pull=still?0:pulse*(.1+drops*.055)
   glow.intensity=9+Math.sin(t*.9)*2+pull*60
   for(const [j,line] of paths.entries()){
     const f=(j/18+t*.048+pull*.23)%1
     line.scale.setScalar(.984-f*.87)
     line.position.y=-.17*f
     line.rotation.z=j*2.4-t*.11
     line.material.opacity=(1-f)**2*.56*Math.min(1,f*26)
   }
   for(let i=0;i<count;i++){
     const age=(i*.618034+t*(.06+(i%7)*.009))%1
     const a=i*2.39996+age*2.7+pull
     // Coherent p5 noise bends adjacent grains together. Each throw changes the field.
     const flow=sketch.noise(Math.cos(a)+1,Math.sin(a)+1,t*.26+drops*.4)
     const r=(1.9-age*age*1.8)*(1-pull)*(1+.38*(flow-.5))
     attr.setXYZ(i,Math.cos(a)*r*rx,Math.sin(a)*ry*r+(1-age)**3*Math.sin(i*79)*1.3,.08+age*.12)
   }
   attr.needsUpdate=true
   scraps.forEach((o,i)=>{
     const {u,v,phase,speed}=o.userData
     const a=t*speed+phase
     const z=-1.6-v*12
     const half=(10-z)*.577
     const side=i%2?1:-1
     const falling=i%6===0
     const age=falling?(u+t*.051)%1:0
     const x=side*(.7+u*.4+.05*Math.sin(a))*(1-pull)
     const y=.7-1.4*((i*.382+v*.13)%1)+.06*Math.cos(a*1.4)
     o.position.set(x*aspect*half*(1-age)*(y<-.23&&!falling?1.26:1),half*(falling?(.66-age*.66):y),falling?z*(1-age)+.18:z)
     o.rotation.set(phase+a*.36,a,Math.sin(a)*1.15+phase)
     o.scale.setScalar(Math.min(1,aspect*1.5)*half*(falling?.074:.11+.32*(1-v)**2)*(1-age))
   })
 }
 return {fresh,update}
}
