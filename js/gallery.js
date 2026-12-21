import * as T from 'three'
import {load,scans} from './scans.js'
const stage=document.querySelector('.reactor')
const label=document.querySelector('#label')
let active=Math.floor(Math.random()*scans.length)
try {
 const key='away.spotlight'
 if(sessionStorage[key]!=null) active=(+sessionStorage[key]+1)%scans.length
 sessionStorage[key]=active
} catch {}
const scene=new T.Scene(), camera=new T.PerspectiveCamera(42,1,.01,15)
camera.position.z=3
const key=new T.DirectionalLight(0xffedd8,2.1)
key.position.set(-4,6,5)
scene.add(key,new T.HemisphereLight(0xeeffff,0xb8dada,2.7))
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
stage.append(renderer.domElement)
new ResizeObserver(()=>{
 camera.aspect=stage.clientWidth/stage.clientHeight
 camera.updateProjectionMatrix()
 renderer.setSize(stage.clientWidth,stage.clientHeight,false)
}).observe(stage)
let visible=true, tilt=0
new IntersectionObserver(([e])=>visible=e.isIntersecting).observe(stage)
stage.onpointermove=e=>tilt=e.offsetX/stage.clientWidth-.5
stage.onpointerleave=()=>tilt=0
const still=matchMedia('(prefers-reduced-motion:reduce)')
function select(delta){
 active=(active+delta+scans.length)%scans.length
 label.textContent=scans[active].label
}
select(0)
stage.onclick=document.querySelector('#next').onclick=()=>select(1)
document.querySelector('#prev').onclick=()=>select(-1)
scans.forEach(async (scan,i)=>{
 try {
  const model=await load(scan)
  model.userData.index=i
  scene.add(model)
 } catch {if(active===i)label.textContent='Scan unavailable'}
})
renderer.setAnimationLoop(now=>{
 if(!visible)return
 const time=still.matches?0:now*.00022
 scene.children.slice(2).forEach(model=>{
  const n=(model.userData.index-active+10)%10
  const a=time+n*2*Math.PI/9
  if(n)model.position.set(1.29*Math.cos(a),.88*Math.sin(a),-.45+.26*Math.sin(a*2))
  else model.position.set(0,0,0)
  model.scale.setScalar(n?.32:1.48)
  model.rotation.set(.15,time*2+tilt*2,n?a:-.23)
 })
 renderer.render(scene,camera)
})
