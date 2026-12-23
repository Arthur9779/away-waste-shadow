import {createPit} from './pit.js'
import {createPresence} from './presence.js'
import {createSoundscape} from './soundscape.js'
import * as T from 'three'
import {load,scans} from './scans.js'
const $=s=>document.querySelector(s),main=$('main'),hint=$('#hint'),title=$('#title')
const scene=new T.Scene(), cam=new T.PerspectiveCamera(60,1,.03,100)
const render=new T.WebGLRenderer({alpha:true,antialias:true})
document.body.prepend(render.domElement)
const TAU=Math.PI*2,rand=Math.random,clamp=(v,l,h)=>Math.min(h,Math.max(l,v)),ease=t=>t*t*(3-2*t)
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
const layouts = ['current', 'pile', 'belts']

function newVisit() {
 const seed = crypto.getRandomValues(new Uint32Array(1))[0]
 let layoutIndex = 0
 try {
   const previous = JSON.parse(sessionStorage.getItem('shadow.formation-v1') || 'null')
   if (Number.isInteger(previous?.layoutIndex)) {
     layoutIndex = (previous.layoutIndex + 1) % layouts.length
   }
   sessionStorage.setItem('shadow.formation-v1',JSON.stringify({layoutIndex}))
 } catch { /* The scene also works with browser storage disabled. */ }
 return {seed,layoutIndex}
}

let visit = newVisit()
let layout = layouts[visit.layoutIndex]
let randomState = visit.seed
function layoutRandom() {
 randomState = (Math.imul(randomState,1664525) + 1013904223) >>> 0
 return randomState / 4294967296
}

const worldColor = new T.Color(0x062b32)
const light = new T.DirectionalLight(0xffedd8,2.1)
const back = new T.DirectionalLight(0x66ffff,3)
light.position.set(-4,6,5)
back.position.set(1,3,-4)
scene.add(light,back,new T.HemisphereLight(0xeeffff,0xb8dada,2.7))
let w,h,unit,radius,ry,phase='load',order=[],drag,look,start,yaw=0,pitch=0,sound=true
const items=[],swarm=[]
const soundscape = createSoundscape()
document.addEventListener('pointerdown',soundscape.wake,true)
document.addEventListener('keydown',soundscape.wake,true)
$('#sound').onclick = event => {
 sound = !sound
 soundscape.setEnabled(sound)
 const button = event.currentTarget
 button.setAttribute('aria-pressed',sound)
 button.lastChild.textContent = sound ? 'Sound on' : 'Sound off'
}
// Draw a luminous accretion disk from thousands of independent filaments.
function disk(){
 const c=document.createElement('canvas');c.width=c.height=2048
 const g=c.getContext('2d');g.translate(1024,1024)
 const grad=g.createRadialGradient(0,0,0,0,0,1024)
 for(const [r,col] of [[0,'#000206'],[.32,'#000307'],[.37,'#031418'],[.387,'#03979a'],[.395,'#e6ffff'],[.404,'#5cffff'],[.425,'#09a7ac'],[.49,'#067b8088'],[.7,'#07798533'],[1,'#046b7600']])grad.addColorStop(r,col)
 g.fillStyle=grad;g.fillRect(-1024,-1024,2048,2048)
 g.globalCompositeOperation='lighter'
 for(let i=0;i<4300;i++){
  let a=rand()*TAU,r=398+Math.pow(rand(),2)*540,len=rand()*.85
  g.beginPath()
  for(let j=0;j<28;j++){
   let u=a+j*len/28,d=r+(r-398)*j*.006+Math.sin(7*u+r)*2
   g.lineTo(Math.cos(u)*d,Math.sin(u)*d)
  }
  g.strokeStyle='rgba(90,235,240,'+(.13*rand()*(1-(r-398)/540))+')';g.lineWidth=rand()*2.7;g.stroke()
 }
 for(let i=0;i<17000;i++){
  let a=rand()*TAU,r=410+rand()**2*600
  g.fillStyle=rand()<.09?'#ff992b':'#adffff';g.globalAlpha=rand()*(1-(r-410)/600)
  g.fillRect(Math.cos(a)*r,Math.sin(a)*r,rand()*5,rand()*5)
 }
 return new T.CanvasTexture(c)
}
const portal=new T.Group(),ring=new T.Mesh(new T.PlaneGeometry(5.07,5.07),new T.MeshBasicMaterial({map:disk(),transparent:true,depthWrite:false,fog:false}))
portal.add(ring);scene.add(portal)
const dust=[]
for(let i=0;i<6200;i++)dust.push((rand()-.5)*50,(rand()-.5)*34,rand()*48-39)
const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(dust,3)),new T.PointsMaterial({color:0x96fafa,size:.025,opacity:.64,transparent:true,depthWrite:false,fog:false}))
scene.add(stars)
const deep=new T.Group();deep.position.z=-25;scene.add(deep)
const low=(navigator.hardwareConcurrency||4)<=4 || (navigator.deviceMemory||8)<=4
const pit=createPit(scene,portal,low,reduced)
const presence=createPresence(scene,low,reduced,soundscape)
let returning=false, fresh=false
function resize(){
 w=innerWidth;h=innerHeight;unit=11.547/h;radius=Math.min(w*(w<h?.36:.24),h*.385);ry=Math.min(h*.083,radius*.33)
 cam.aspect=w/h;cam.updateProjectionMatrix();render.setPixelRatio(Math.min(devicePixelRatio,low?1:1.6));render.setSize(w,h)
 items.forEach((o,i)=>{
  o.x=w/2+(i-1)*Math.min(w*.305,h*.32);o.y=h*.798
  o.size=Math.min(h*.116,w*.22)*[1.15,.93,1.32][i]
  Object.assign(o.btn.style,{left:o.x+'px',top:o.y+'px',width:Math.min(w*.29,o.size*1.15)+'px',height:o.size*1.17+'px'})
 })
}
onresize=resize;resize()
const copies = low?16:28
// Each throw owns one moving strand. Keep the same scatter on restart.
function shapeWaste(){
 randomState=visit.seed
 swarm.forEach((obj,i)=>{
  const strand=i%3
  const {heading:direction,force}=order[strand].drop
  const heading=direction+[-.35,.12,.52][order[strand].i]
  const depth=layoutRandom(), noise=layoutRandom()-.5
  const angle=i*2.399963+heading+strand*2.094
  obj.userData.path={angle,depth,noise,strand,heading,force}
  obj.scale.setScalar(.94+layoutRandom()*1.25)
  placeOnPath(obj,0)
 })
}

function placeOnPath(obj,seconds){
 const {angle,depth,noise,strand,heading,force}=obj.userData.path
 const weight=1+force
 const a=angle+seconds*(reduced?0:.055)*weight*(layout==='belts'&&strand===1?-1:1)
 let r=6+strand*3+depth*(2+force*3), y
 if(layout==='current'){
   // A wave travels through three interwoven streams.
   y=r*((.24+.21*force)*Math.sin(2*a-heading)+.14*Math.sin(3*a)+noise*.18)
   r+=1.4*Math.sin(a+heading)
 }else if(layout==='pile'){
   const height=depth*depth
   r=4+(1-height)*(4+strand*2.3+force*3)+noise*3
   y=-4+height*(9+force*5)+noise*1.8
   const bend=heading*.65+strand*.7
   obj.position.set(Math.sin(a)*r+Math.sin(bend)*height*4,y,-Math.cos(a)*r-2)
   return
 }else{
   y=r*(Math.sin(a+heading)*(.16+force*.34)+noise*.1)+(strand-1)*1.75
 }
 obj.position.set(Math.sin(a)*r,y,-Math.cos(a)*r)
}

const detail = new WeakMap()
function populate(model,index) {
  let original
  model.traverse(node=>{if(node.isMesh)original=node.geometry})
  // Reuse the scanned vertices, UVs and material with fewer distant triangles.
  fetch('./assets/models/'+scans[index].file+'.idx')
    .then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})
    .then(data=>{
      const far=original.clone()
      far.setIndex(new T.BufferAttribute(new Uint16Array(data),1))
      detail.set(original,far)
    }).catch(()=>{}) // The full scan remains available offline.
  for (let copy=0; copy<copies; copy++) {
    const obj = model.clone()
    obj.rotation.set(layoutRandom()*TAU,layoutRandom()*TAU,layoutRandom()*TAU)
    obj.userData.baseYaw = obj.rotation.y
    obj.userData.scanIndex = index
    obj.traverse(node=>{
      if(node.isMesh){obj.surface=node;obj.full=node.geometry}
    })
    deep.add(obj)
    swarm.push(obj)
  }
}
const models = []
Promise.all(scans.map(load)).then(loaded=>{
 models.push(...loaded)
 models.forEach(populate)
 models.slice(0,3).forEach((obj,i)=>{
  obj.userData.scanIndex=i;scene.add(obj)
  const btn=document.createElement('button');btn.className='hit';btn.ariaLabel='Discard '+scans[i].label.toLowerCase();main.append(btn)
  const o={obj,btn,i};items.push(o)
  btn.onpointerdown=e=>{
   if(returning||presence.pending||phase!=='ready'||drag||e.button!==0)return
   btn.setPointerCapture(e.pointerId);drag={o,id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,t:e.timeStamp}
  }
  btn.onpointermove=e=>{
   if(drag?.id!==e.pointerId||drag.o!==o)return
   drag.x=e.clientX;drag.y=e.clientY
  }
  btn.onpointerup=e=>{
   if(drag?.id!==e.pointerId||drag.o!==o)return
   const tap=Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<8
   if(tap||inside(e.clientX,e.clientY))discard(o,tap?o.x:e.clientX,tap?o.y:e.clientY,tap?null:e)
   drag=null
  }
  btn.onpointercancel=()=>drag=null
  btn.onclick=e=>{if(e.detail===0)discard(o,o.x,o.y)}
 })
 resize();reset();document.body.classList.add('loaded')
}).catch(e=>{console.error(e);hint.textContent='Scans unavailable. Reload to retry.'})
const pitCenter=()=>h/2+1.83/unit
function inside(x,y){return Math.hypot((x-w/2)/radius,(y-pitCenter())/(ry+23))<1.08}
function count(){
 $('#count').textContent=order.length+' / 3 discarded'
 document.querySelectorAll('#bars b').forEach((b,i)=>b.classList.toggle('done',i<order.length))
}
function discard(o,x,y,event){
 if(returning||o.drop||phase!=='ready'||presence.pending)return
 const dx=event?x-drag.sx:w/2-o.x, dy=event?drag.sy-y:o.y-pitCenter()
 const heading=Math.atan2(dx,dy)+((x-w/2)/radius)*(event?1.3:0)
 const force=event?clamp(Math.hypot(dx,dy)/h*950/Math.max(1,event.timeStamp-drag.t),.06,1):[.42,.72,.95][o.i]
 $('#invite').hidden=true
 o.drop={x,y,heading,force,t:performance.now()};o.btn.hidden=true;order.push(o);presence.addLayer(o);count()
 soundscape.play(['plastic','metal','shoe'][o.i],clamp(Math.sin(heading),-.8,.8),.65+.35*force)
 if(order.length===3){shapeWaste();phase='wait';hint.textContent=''}
}
function restart(){
 if(returning||items.length<3)return
 returning=true
 document.body.classList.add('returning')
 setTimeout(()=>{
   reset()
   document.body.classList.remove('returning')
   returning=false
 },reduced?0:380)
}
function reset(){
 if(items.length<3)return
 resetMotion()
 if(fresh){
   visit=newVisit();layout=layouts[visit.layoutIndex];randomState=visit.seed
   swarm.forEach(obj=>{obj.rotation.set(rand()*TAU,rand()*TAU,rand()*TAU);obj.userData.baseYaw=obj.rotation.y})
 }
 fresh=true
 waveStart=0;diveProgress=0
 pit.fresh(models);presence.attach(models);presence.reset()
 document.body.classList.remove('tracking','below','portrait');$('#save').hidden=true
 $('#explore').hidden=true
 outside=false; pull=0; view.hidden=true; echoes=0
 cam.far=100; cam.updateProjectionMatrix()
 soundscape.setBelow(false)
 phase='ready';order=[];drag=look=null;pitch=yaw=0;count()
 main.className='';title.style.opacity=1;title.firstElementChild.textContent='AWAY';title.lastElementChild.textContent='The Waste Shadow'
 hint.textContent='Choose how to make your shadow.'
 clearOverflow();scene.fog=null;render.domElement.style.cursor=''
 items.forEach(o=>{o.drop=null;o.btn.hidden=false;scene.add(o.obj)})
}
$('#reset').onclick=restart
const view=$('#view')
let outside=false, pull=0, echoes=0
$('#menu').onclick=()=>$('#links').showModal()
$('#here').onclick=()=>$('#links').close()
$('#help').onclick=()=>$('#story').showModal()
if(!document.fullscreenEnabled)$('#expand').hidden=true
$('#expand').onclick=async()=>{
 if(document.fullscreenElement) await document.exitFullscreen()
 else await document.documentElement.requestFullscreen()
}
function caption(){
 const name='This is what you left behind.'
 title.firstElementChild.textContent=outside?name:'You’re part of it.'
 view.textContent=outside?'Return inside ↘':'Step back · Reveal my shadow ↗'
 hint.textContent=outside?'Drag to turn your sculpture.':'Tap to push. Drag to throw. Drag empty space to look around.'
}
view.onclick=()=>{
 if(phase!=='deep'||look)return
 if(returning)return
 if(outside){restart();return}
 outside=true;pitch=yaw=0;document.body.classList.add('portrait')
 $('#explore').hidden=false
 caption()
 soundscape.play('arrival')
}

$('#explore').onclick=()=>{
 if(!outside||returning||look)return
 outside=false;pitch=yaw=0;document.body.classList.remove('portrait');$('#save').hidden=true;$('#explore').hidden=true;caption();soundscape.play('dive')
}
const overflow = new T.Group()
scene.add(overflow)
let diveProgress = 0
let waveStart = 0
let flyby = null

function clearOverflow() {
  overflow.clear()
  if (flyby) scene.remove(flyby)
  flyby = null
}

function launchWave(now, final) {
  overflow.clear()
  waveStart = now
  const total = final ? 46 : 6
  for (let i = 0; i < total; i++) {
    const source = final ? order[i % 3] : order[1]
    const piece = source.obj.clone()
    piece.visible = true
    const angle = i * 2.39996
    piece.userData = {
      delay: rand() * (final ? .56 : .22),
      origin: Math.cos(angle) * .68,
      lateral: Math.cos(angle) * (.6 + rand()),
      rise: .36 + rand() * .64,
      depth: .8 + rand() * 3.4,
      spin: rand() * 6 - 3,
      size: .55 + rand() * .75
    }
    overflow.add(piece)
  }
  if (final) soundscape.play('overflow')
}

function updateWave(now, final) {
  const elapsed = (now - waveStart) / 1000
  for (const piece of overflow.children) {
    const data = piece.userData
    const age = elapsed - data.delay
    const u = age / (final ? 1.85 : 1.05)
    piece.visible = u > 0 && u < 1
    if (!piece.visible) continue
    const arc = 4 * u * (1 - u)
    const spread = final ? 1.8 : .17
    const lift = final ? 3.45 : 1.65
    piece.position.set(
      radius * unit * (data.origin + data.lateral * u * spread),
      arc * data.rise * lift - (final ? 4 * u * u : 0),
      .1 + arc * data.depth * (final ? 1 : .26)
    )
    piece.rotation.set(age * data.spin, data.origin * 4 + age, data.spin * age * 1.8)
    const size = Math.min(1, cam.aspect) * data.size * (final ? 1.3 : .78)
    piece.scale.setScalar(size * Math.min(1, arc * 2))
  }
}

function beginDive(now) {
  phase = 'dive'
  diveProgress = 0
  start = now
  if (!reduced) soundscape.play('dive')
  order.forEach(item => deep.add(item.obj))
  flyby = order[2].obj.clone()
  scene.add(flyby)
}

// The last scan overtakes the camera as it crosses the rim.
function passCamera(progress, cameraZ) {
  const u = clamp((progress - .26) / .42, 0, 1)
  flyby.visible = u > 0 && u < 1 && !reduced
  if (!flyby.visible) return
  const index = order[2].i
  const distance = 1.35 + 7 * (1 - u) ** 2
  const offset = -.25 + .32 * u + 2.2 * u ** 6
  const fit = Math.min(1, cam.aspect * (index === 2 ? 1 : 1.7))
  flyby.position.set(offset * distance * cam.aspect, .24 - u * .44, cameraZ - distance)
  flyby.scale.setScalar(1.95 * fit * Math.min(1, u * 5))
  flyby.rotation.set(.2, [-.4,-.55,.15][index] + (u - .65) * 1.6, u - .85)
}

const canvas=render.domElement

const up=new T.Vector3(0,1,0)
const ray = new T.Raycaster()
const moving = new Map()
let previousFrame = 0
let sceneEnteredAt = 0
function resetMotion() {
 for (const [obj,state] of moving) {
   obj.position.copy(state.home)
   obj.quaternion.copy(state.rotation)
 }
 moving.clear()
}
function pointerRay(x,y) {
 ray.setFromCamera(new T.Vector2(2*x/w-1,1-2*y/h),cam)
 return ray.ray
}
function pick(x,y) {
 pointerRay(x,y)
 const hit = ray.intersectObjects(deep.children,true)[0]
 if (!hit) {
   // Allow a fingertip to land just outside thin or perforated scans.
   const centre = new T.Vector3()
   let nearest = null
   let distance = 24
   for (const candidate of deep.children) {
     centre.copy(candidate.position).add(deep.position).project(cam)
     if (centre.z < -1 || centre.z > 1) continue
     const error = Math.hypot((centre.x+1)*w/2-x,(1-centre.y)*h/2-y)
     if (error < distance) {
       nearest = candidate
       distance = error
     }
   }
   return nearest
 }
 let obj = hit.object
 while (obj.parent !== deep) obj = obj.parent
 return obj
}
canvas.onpointerdown = event => {
 if (returning || phase !== 'deep' || look) return
 const {pointerId,clientX:x,clientY:y} = event
 canvas.setPointerCapture(pointerId)
 const obj = outside || pull>0 || event.shiftKey ? null : pick(x,y)
 look = {pointerId,x,y,yaw,pitch,obj,lastX:x,lastY:y,time:event.timeStamp,moved:false}
 if (obj) {
   if (!moving.has(obj)) moving.set(obj,{
     home:obj.position.clone(),rotation:obj.quaternion.clone(),
     velocity:new T.Vector3(),spin:0
   })
   moving.get(obj).velocity.set(0,0,0)
   look.distance = obj.position.length()
   look.offset = obj.position.clone().addScaledVector(ray.ray.direction,-look.distance)
 }
 canvas.style.cursor = 'grabbing'
}
canvas.onpointermove = event => {
 if (!look || event.pointerId !== look.pointerId) return
 const {clientX:x,clientY:y} = event
 if (Math.hypot(x-look.x,y-look.y)>5) look.moved = true
 if (!look.obj) {
   yaw = look.yaw + (x-look.x)*.006
   pitch = clamp(look.pitch+(y-look.y)*.005,-1.54,1.54)
   return
 }
 const obj = look.obj
 const state = moving.get(obj)
 const next = pointerRay(x,y).direction.clone().multiplyScalar(look.distance).add(look.offset)
 const dt = Math.max(.016,(event.timeStamp-look.time)/1000)
 state.velocity.subVectors(next,obj.position).divideScalar(dt).clampLength(0,12)
 obj.position.copy(next)
 obj.rotateY((x-look.lastX)*.012)
 obj.rotateX((y-look.lastY)*.012)
 state.spin = clamp((x-look.lastX)*.04,-3,3)
 Object.assign(look,{lastX:x,lastY:y,time:event.timeStamp})
}
function release(event) {
 if (!look || look.pointerId !== event.pointerId) return
 if (look.obj) {
   const state = moving.get(look.obj)
   if (!look.moved && event.type==='pointerup') {
     state.velocity.copy(look.obj.position).normalize().multiplyScalar(10)
     if (layout === 'pile') {
       // Peel objects sideways so the next layer comes into view.
       const sideways = new T.Vector3(1,0,0).applyQuaternion(cam.quaternion)
       state.velocity.addScaledVector(sideways, event.clientX < w/2 ? -9 : 9)
     }
     state.spin = 4
     soundscape.play('push',2*event.clientX/w-1)
   } else if(event.timeStamp-look.time>90 || event.type==='pointercancel') {
     state.velocity.set(0,0,0)
   } else if (state.velocity.length()>2) {
     soundscape.play('throw',2*event.clientX/w-1,state.velocity.length()/12)
   }
 }
 look = null
 canvas.style.cursor = 'grab'
}
canvas.onpointerup = canvas.onpointercancel = release
onkeydown = e => {
 if(phase!=='deep'||document.querySelector('dialog[open]'))return
 yaw+=.14*((e.key==='ArrowLeft')-(e.key==='ArrowRight'))
 pitch=clamp(pitch+.12*((e.key==='ArrowUp')-(e.key==='ArrowDown')),-1.54,1.54)
}
function drift(now) {
 const dt = Math.min(.06,(now-previousFrame)/1000)
 previousFrame = now
 for(const [obj,state] of moving) {
   if (look?.obj===obj) continue
   obj.position.addScaledVector(state.velocity,dt).clampLength(3,24)
   obj.rotateY(state.spin*dt)
   state.spin *= Math.exp(-1.7*dt)
   state.velocity.multiplyScalar(Math.exp(-2*dt))
 }
}
function frame(now, sketch){
 const t=reduced?0:now*.001,diving=phase==='dive',below=phase==='deep'
 if (diving) {
   const delta = Math.max(0, now - start)
   start = now
   const step = reduced ? delta / 500 : Math.min(delta / 3900, .045)
   diveProgress = Math.min(1, diveProgress + step)
 }
 const p = below ? 1 : diving ? diveProgress : 0
 const travel=ease(p),z=10-35*travel
 if(below){
   const step=reduced?1:Math.min(.1,(now-previousFrame)/1450)
   pull=clamp(pull+(outside?step:-step),0,1)
   if(echoes<3 && now-sceneEnteredAt>350+echoes*530){
     const o=order[echoes++]
     soundscape.play(['plastic','metal','shoe'][o.i],Math.sin(o.drop.heading),.24+.32*o.drop.force,false)
   }
 }
 const zoom=ease(pull)
 cam.rotation.set(pitch,yaw,reduced?0:Math.sin(p*Math.PI)*.14,'YXZ')
 cam.position.set(0,0,zoom*49).applyQuaternion(cam.quaternion)
 cam.position.z+=z
 const far=Math.max(100,cam.position.length()+65)
 if(cam.far!==far){cam.far=far;cam.updateProjectionMatrix()}
 portal.visible=z>0;deep.visible=z<.1;scene.background=z<.1?worldColor:null
 const hot=drag&&inside(drag.x,drag.y)
 portal.position.y=-1.83*(1-travel)
 portal.scale.set(radius*unit,ry*unit*(hot?1.25:1)+travel*radius*unit*2,1)
 ring.rotation.z=t*.14+travel*3
 
 const last = order.at(-1)
 const sinceDrop = last ? now - last.drop.t : Infinity
 const pulse = reduced ? 0 : Math.max(0, 1 - Math.abs(sinceDrop - 710) / 420)
 pit.update(t,cam.aspect,radius*unit,ry*unit,pulse,order.length,travel,sketch)
 presence.frame(now,cam.aspect,phase==='ready'||phase==='wait')
 if(below){presence.sculpture(zoom,cam.aspect);deep.visible=zoom<.55;$('#save').hidden=!outside||zoom<.99}
 ring.material.color.setScalar((hot ? 2 : 1) + pulse * 3)
 if (phase === 'overflow' || diving) {
   const surge = Math.min(1, (now - waveStart) / 1200)
   portal.scale.y *= 1 + surge * 1.8
   ring.rotation.z += surge * 1.6
 }
 if (overflow.children.length) updateWave(now, phase === 'overflow' || diving)
 if (diving) passCamera(p,z)
 stars.rotation.z=t*.008
 stars.material.opacity=.64*(1-zoom)
 stars.visible=zoom<1
 if(!diving&&!below){
  for(const o of items){
   const held=drag?.o===o,d=o.drop,k=d?clamp((now-d.t)/(reduced?120:710),0,1):0
   let x=held?drag.x:d?d.x:o.x,y=held?drag.y:d?d.y:o.y+Math.sin(t*1.5+o.i*2)*5
   o.obj.visible=k<1
   o.obj.position.set((x-w/2)*unit*(1-ease(k)),(h/2-y)*unit*(1-ease(k))-1.83*ease(k),.04)
   o.obj.scale.setScalar(unit*o.size*(1-k*k)*(held?1.16:1))
   o.obj.rotation.set([.08,.2,.27][o.i],[-.4,-.55,.15][o.i]+Math.sin(t*.67+o.i)*.26+k*4,[-.36,.28,-.18][o.i]+k*2)
  }

  if (phase === 'ready' && order.length === 2 && sinceDrop >= 710 && !reduced && waveStart < last.drop.t) {
    launchWave(now, false)
  }
  if (phase === 'wait' && presence.done && items.every(item => !item.obj.visible)) {
    document.body.classList.remove('tracking','shaking');document.body.classList.add('below')
    phase = 'overflow'
    title.style.opacity = 0
    if (reduced) beginDive(now)
    else launchWave(now, true)
  }
  if (phase === 'overflow' && now - waveStart >= 1320) beginDive(now)
 }else{
  if(!scene.fog?.color.equals(worldColor))scene.fog=new T.FogExp2(worldColor,.072);scene.fog.density= .072*(1-zoom)+.06*(1-travel)
  for(const [i,o] of order.entries()){
   if (moving.has(o.obj)) continue
   o.obj.visible=i !== 2 || p > .68
   o.obj.position.set((i-1)*Math.min(2.15,cam.aspect*1.56),.42+Math.sin(t+i)*.14,-4.5)
   o.obj.scale.setScalar(Math.min(1.67,cam.aspect*1.5))
   o.obj.rotation.set(.2,Math.sin(t*.43+i)*.67,[-.36,.28,-.18][o.i])
  }
  deep.rotation.y=0
  if(diving&&p===1){
   clearOverflow();sceneEnteredAt=now;phase='deep';soundscape.setBelow(true);soundscape.play('arrival');main.className='deep';view.hidden=false;caption();title.lastElementChild.textContent='';title.style.opacity=1
   canvas.style.cursor='grab'
  }
  const elapsed = below && !reduced ? (now-sceneEnteredAt)/1000 : 0
  const localEye=cam.position.clone().sub(deep.position)
  for (const mesh of swarm) {
    if (!moving.has(mesh) && !mesh.userData.featured) {
      placeOnPath(mesh,elapsed)
      const path=mesh.userData.path
      const bloom=reduced?1:ease(clamp((elapsed-path.strand*.52)/2.3,0,1))
      if(bloom<1){
        mesh.position.multiplyScalar(1+(1-bloom)*.55)
        mesh.position.applyAxisAngle(up,(1-bloom)*path.heading)
      }
      mesh.rotation.y = mesh.userData.baseYaw + elapsed*.08
    }
    // Pull the loose material inward before the frozen figure resolves.
    if(zoom>0&&!moving.has(mesh))mesh.position.multiplyScalar(1-ease(clamp(zoom/.55,0,1)))
    const far=detail.get(mesh.full)
    if(far)mesh.surface.geometry=mesh.position.distanceToSquared(localEye)>121?far:mesh.full
    // Exclude the camera corridor during descent, including the rear arcs.
    mesh.visible = below || mesh.position.z < 0 ||
      Math.hypot(mesh.position.x,mesh.position.y)>4.5 || z < -24
  }
 }
 if (phase === 'deep') drift(now)
 render.render(scene,cam)
}
$('#save').onclick=()=>{
 if(!outside||pull<.99)return
 render.render(scene,cam)
 canvas.toBlob(blob=>{
   if(!blob)return
   const url=URL.createObjectURL(blob),link=document.createElement('a')
   link.download='AWAY-Waste-Shadow.png';link.href=url;link.click()
   setTimeout(()=>URL.revokeObjectURL(url),30000)
 })
}
// p5 instance mode owns the animation clock and the evolving flow field.
// Three.js shares this clock and draws the textured scans on its WebGL canvas.
// p5.js 1.11.3 (Processing Foundation), https://p5js.org/reference/p5/noise/
new p5(sketch => {
  sketch.setup = () => {
    sketch.noCanvas()
    sketch.frameRate(30)
    sketch.noiseSeed(visit.seed)
  }
  sketch.draw = () => frame(performance.now(), sketch)
})

