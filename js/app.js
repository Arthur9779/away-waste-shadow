import * as T from 'three'
import {GLTFLoader} from '../vendor/three/examples/jsm/loaders/GLTFLoader.js'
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
   const previous = JSON.parse(sessionStorage.getItem('away.formation-v1') || 'null')
   if (Number.isInteger(previous?.layoutIndex)) {
     layoutIndex = (previous.layoutIndex + 1) % layouts.length
   }
   sessionStorage.setItem('away.formation-v1',JSON.stringify({layoutIndex}))
 } catch { /* The scene also works with browser storage disabled. */ }
 return {seed,layoutIndex}
}

const visit = newVisit()
const layout = layouts[visit.layoutIndex]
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
let w,h,unit,radius,ry,phase='load',order=[],drag,look,start,yaw=0,pitch=0,audio,sound=true
const items=[],swarm=[],loader=new GLTFLoader()
function tone(freq,dur,end,vol=.12){
 if(!sound||!audio)return
 const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime
 osc.frequency.setValueAtTime(freq,now);osc.frequency.exponentialRampToValueAtTime(end,now+dur)
 gain.gain.setValueAtTime(vol,now);gain.gain.exponentialRampToValueAtTime(.0001,now+dur)
 osc.connect(gain).connect(audio.destination);osc.start();osc.stop(now+dur)
}
document.addEventListener('pointerdown',()=>{if(sound&&window.AudioContext){audio??=new AudioContext();audio.resume()}},true)
$('#sound').onclick=e=>{sound=!sound;let b=e.currentTarget;b.setAttribute('aria-pressed',sound);b.lastChild.textContent=sound?'Sound on':'Sound off';if(sound)tone(500,.4,300)}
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
function resize(){
 w=innerWidth;h=innerHeight;unit=11.547/h;radius=Math.min(w*(w<h?.36:.24),h*.385);ry=Math.min(h*.083,radius*.33)
 cam.aspect=w/h;cam.updateProjectionMatrix();render.setPixelRatio(Math.min(devicePixelRatio,1.6));render.setSize(w,h)
 items.forEach((o,i)=>{
  o.x=w/2+(i-1)*Math.min(w*.305,h*.32);o.y=h*.733
  o.size=Math.min(h*.166,w*.25)*[1.15,.93,1.32][i]
  Object.assign(o.btn.style,{left:o.x+'px',top:o.y+'px',width:Math.min(w*.29,o.size*1.15)+'px',height:o.size*1.17+'px'})
 })
}
onresize=resize;resize()
async function load(scan){
 const src=(await loader.loadAsync('./assets/models/'+scan.file+'.glb')).scene
 const box=new T.Box3().setFromObject(src),v=box.getSize(new T.Vector3())


 src.traverse(mesh => {
   if (!mesh.isMesh) return
   mesh.material.side = T.DoubleSide
   if (scan.file === 'milk-tea') printCupLabel(mesh)
   if (scan.file === 'can') restoreCanFinish(mesh)
 })
 src.position.sub(box.getCenter(new T.Vector3()))
 const normalized=new T.Group();normalized.add(src);normalized.scale.setScalar(1/Math.max(v.x,v.y,v.z))
 const object=new T.Group();object.add(normalized);return object
}
const copies = 32
function placeOnPath(obj, seconds) {
  const path = obj.userData.path
  const angle = path.angle + seconds * path.speed
  const radius = path.radius
  let elevation = path.elevation
  if (layout === 'current') {
    elevation += .36 * Math.sin(2 * angle) + .08 * Math.sin(4 * angle)
  }
  obj.position.set(Math.sin(angle)*radius, elevation*radius, -Math.cos(angle)*radius)
}

function arrange(obj, index, copy) {
  const ordinal = copy * scans.length + index
  const angle = ordinal * 2.399963 + layoutRandom()*.055
  if (layout === 'pile') {
    // Stack several layers on one side, leaving a clear view around the edge.
    const depth = 6.5 + layoutRandom()*9
    const height = layoutRandom()
    const side = Math.min(.47,cam.aspect*.27)
    const width = .75 * (1 - height*.72)
    const x = -side + (layoutRandom() + layoutRandom() - 1)*width
    obj.position.set(x*depth, (height*.92-.46)*depth, -depth)
    obj.scale.setScalar(1.05 + layoutRandom()*1.6)
    if (copy >= 26) {
      const radius = 11 + layoutRandom()*8
      obj.position.set(Math.sin(angle)*radius, (layoutRandom()-.5)*12, -Math.cos(angle)*radius)
    }
    return
  }
  if (layout === 'current') {
    obj.userData.path = {
      angle, radius:7+layoutRandom()*10,
      elevation:(layoutRandom()+layoutRandom()-1)*.16,
      speed:.105+layoutRandom()*.035
    }
    obj.scale.setScalar(.95+layoutRandom()*1.47)
  } else {
    const near = copy % 3 === 0
    obj.userData.path = {
      angle, radius:near ? 6.6+layoutRandom()*1.5 : 12+layoutRandom()*2.8,
      elevation:(near ? -.14 : .29)+(layoutRandom()-.5)*.09,
      speed:near ? .05 : -.024
    }
    obj.scale.setScalar(near ? 1+layoutRandom()*1.22 : .86+layoutRandom()*1.13)
  }
  placeOnPath(obj,0)
}

function populate(model,index) {
  for (let copy=0; copy<copies; copy++) {
    const obj = model.clone()
    obj.rotation.set(layoutRandom()*TAU,layoutRandom()*TAU,layoutRandom()*TAU)
    obj.userData.baseYaw = obj.rotation.y
    obj.userData.scanIndex = index
    arrange(obj,index,copy)
    if (copy===0 && (index===7 || index===9)) {
      obj.userData.featured = true
      delete obj.userData.path
      const cup = index===9
      if (cup) obj.position.set(cam.aspect*1.28,1.32,-3.6)
      else obj.position.set(-Math.min(2.8,cam.aspect*2.2),1.4,-5.4)
      obj.rotation.set(.12,-.18,cup ? .16 : -.70)
      obj.scale.setScalar(cup ? 1.5 : 1.65)
    }
    deep.add(obj)
    swarm.push(obj)
  }
}
const scans = [
 {file:'bottle',label:'Drink bottle'},
 {file:'can',label:'Drink can'},
 {file:'shoe-brown',label:'Brown shoe'},
 {file:'noodle',label:'Noodle container'},
 {file:'tin',label:'Metal tin'},
 {file:'shoe-black',label:'Black shoe'},
 {file:'makeup',label:'Makeup remover'},
 {file:'cigarette-pack',label:'Cigarette pack'},
 {file:'toothpaste',label:'Toothpaste tube'},
 {file:'milk-tea',label:'Sundae Studio milk tea cup'}
]
function restoreCanFinish(mesh) {
 mesh.geometry.computeBoundingBox()
 const bounds = mesh.geometry.boundingBox
 const material = mesh.material
 material.onBeforeCompile = shader => {
   shader.uniforms.canMinY = {value:bounds.min.y}
   shader.uniforms.canHeight = {value:bounds.max.y-bounds.min.y}
   shader.vertexShader = 'varying float canY;\nuniform float canMinY, canHeight;\n' +
     shader.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\ncanY = (position.y-canMinY)/canHeight;')
   shader.fragmentShader = 'varying float canY;\n' +
     shader.fragmentShader.replace('#include <map_fragment>', [
       '#include <map_fragment>',
       'float body = smoothstep(.035,.14,canY) * (1.0-smoothstep(.86,.965,canY));',
       'float grain = sin(canY*765.0) * sin(canY*109.0) * .009;',
       'float stripe = smoothstep(.71,.74,canY) * (1.0-smoothstep(.75,.78,canY));',
       'vec3 aluminium = mix(vec3(.465,.49,.485),vec3(.265,.345,.40),stripe*.46) + grain;',
       'diffuseColor.rgb = mix(diffuseColor.rgb,aluminium,body*.94);'
     ].join('\n'))
 }
}
function printCupLabel(mesh) {
 const canvas = document.createElement('canvas')
 canvas.width = 512
 canvas.height = 256
 const ink = canvas.getContext('2d')
 ink.fillStyle = '#f7e3b9'
 ink.beginPath()
 ink.roundRect(8,16,496,224,22)
 ink.fill()
 ink.fillStyle = '#b25038'
 ink.beginPath()
 ink.arc(58,76,21,0,Math.PI*2)
 ink.fill()
 ink.fillStyle = '#183a31'
 ink.textAlign = 'center'
 ink.font = '900 63px Arial'
 ink.fillText('SUNDAE',280,118)
 ink.fillRect(48,136,416,4)
 ink.font = 'bold 51px Arial'
 ink.fillText('STUDIO',256,201)
 const print = new T.CanvasTexture(canvas)
 print.colorSpace = T.SRGBColorSpace

 mesh.geometry.computeBoundingBox()
 const bounds = mesh.geometry.boundingBox
 const centre = bounds.getCenter(new T.Vector3())
 const size = bounds.getSize(new T.Vector3())
 mesh.material.onBeforeCompile = shader => {
   shader.uniforms.cupPrint = {value:print}
   shader.uniforms.cupCentre = {value:centre}
   shader.uniforms.cupSize = {value:size}
   shader.vertexShader = 'varying vec3 cupPoint;\nuniform vec3 cupCentre, cupSize;\n' +
     shader.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\ncupPoint = (position-cupCentre)/cupSize;')
   shader.fragmentShader = 'uniform sampler2D cupPrint;\nvarying vec3 cupPoint;\n' +
     shader.fragmentShader.replace('#include <map_fragment>', [
       '#include <map_fragment>',
       'float angle = atan(cupPoint.x, cupPoint.z);',
       'vec2 printUV = vec2(angle / 1.82 + .5, (cupPoint.y + .03) / .33 + .5);',
       'if (all(greaterThan(printUV, vec2(0.0))) && all(lessThan(printUV, vec2(1.0)))) {',
       ' vec4 label = texture2D(cupPrint, printUV);',
       ' diffuseColor.rgb = mix(diffuseColor.rgb, label.rgb, label.a);',
       '}'
     ].join('\n'))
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
   if(phase!=='ready'||drag||e.button!==0)return
   btn.setPointerCapture(e.pointerId);drag={o,id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY}
  }
  btn.onpointermove=e=>{
   if(drag?.id!==e.pointerId||drag.o!==o)return
   drag.x=e.clientX;drag.y=e.clientY
  }
  btn.onpointerup=e=>{
   if(drag?.id!==e.pointerId||drag.o!==o)return
   const tap=Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<8
   if(tap||inside(e.clientX,e.clientY))discard(o,tap?o.x:e.clientX,tap?o.y:e.clientY)
   drag=null
  }
  btn.onpointercancel=()=>drag=null
  btn.onclick=e=>{if(e.detail===0)discard(o,o.x,o.y)}
 })
 resize();reset()
}).catch(e=>{console.error(e);hint.textContent='Scans unavailable. Reload to retry.'})
function inside(x,y){return Math.hypot((x-w/2)/radius,(y-h/2)/(ry+23))<1.08}
function count(){
 $('#count').textContent=order.length+' / 3 discarded'
 document.querySelectorAll('#bars b').forEach((b,i)=>b.classList.toggle('done',i<order.length))
}
function discard(o,x,y){
 if(o.drop||phase!=='ready')return
 o.drop={x,y,t:performance.now()};o.btn.hidden=true;order.push(o);count()
 tone([375,860,120][o.i],.55,[66,220,32][o.i]);tone(135,.85,26)
 if(order.length===3){phase='wait';hint.textContent=''}
}
function reset(){
 if(items.length<3)return
 resetMotion();
 phase='ready';order=[];drag=look=null;pitch=yaw=0;count()
 main.className='';title.style.opacity=1;title.firstElementChild.textContent='AWAY';title.lastElementChild.textContent='Where does “away” go?'
 hint.innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M7 12V6a1.6 1.6 0 0 1 3.2 0v6-3a1.6 1.6 0 0 1 3.2 0v3-2a1.6 1.6 0 0 1 3.2 0v3-1a1.6 1.6 0 0 1 3.2 0v4a6 6 0 0 1-6 6h-2q-3 0-5-3l-4-6q0-3 4 0Z"/></svg>Drag each object into the void or tap it.'
 clearOverflow();scene.fog=null;render.domElement.style.cursor=''
 items.forEach(o=>{o.drop=null;o.btn.hidden=false;scene.add(o.obj)})
}
$('#reset').onclick=reset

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
  tone(final ? 112 : 160, final ? 2 : .8, 35, .19)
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
  tone(210, 2.5, 32, .24)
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
 if (phase !== 'deep' || look) return
 const {pointerId,clientX:x,clientY:y} = event
 canvas.setPointerCapture(pointerId)
 const obj = event.shiftKey ? null : pick(x,y)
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
     tone(180,.35,55)
   } else if(event.timeStamp-look.time>90 || event.type==='pointercancel') {
     state.velocity.set(0,0,0)
   }
 }
 look = null
 canvas.style.cursor = 'grab'
}
canvas.onpointerup = canvas.onpointercancel = release
onkeydown = e => {
 if(phase!=='deep')return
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
function frame(now){
 const t=reduced?0:now*.001,diving=phase==='dive',below=phase==='deep'
 if (diving) {
   const delta = Math.max(0, now - start)
   start = now
   const step = reduced ? delta / 500 : Math.min(delta / 3900, .045)
   diveProgress = Math.min(1, diveProgress + step)
 }
 const p = below ? 1 : diving ? diveProgress : 0
 const travel=ease(p),z=10-35*travel
 cam.position.z=z;cam.rotation.set(pitch,yaw,reduced?0:Math.sin(p*Math.PI)*.14,'YXZ')
 portal.visible=z>0;deep.visible=z<.1;scene.background=z<.1?worldColor:null
 const hot=drag&&inside(drag.x,drag.y)
 portal.scale.set(radius*unit,ry*unit*(hot?1.25:1)+travel*radius*unit*2,1)
 ring.rotation.z=t*.14+travel*3
 
 const last = order.at(-1)
 const sinceDrop = last ? now - last.drop.t : Infinity
 const pulse = reduced ? 0 : Math.max(0, 1 - Math.abs(sinceDrop - 710) / 420)
 ring.material.color.setScalar((hot ? 2 : 1) + pulse * 3)
 if (phase === 'overflow' || diving) {
   const surge = Math.min(1, (now - waveStart) / 1200)
   portal.scale.y *= 1 + surge * 1.8
   ring.rotation.z += surge * 1.6
 }
 if (overflow.children.length) updateWave(now, phase === 'overflow' || diving)
 if (diving) passCamera(p,z)
 stars.rotation.z=t*.008
 if(!diving&&!below){
  for(const o of items){
   const held=drag?.o===o,d=o.drop,k=d?clamp((now-d.t)/(reduced?120:710),0,1):0
   let x=held?drag.x:d?d.x:o.x,y=held?drag.y:d?d.y:o.y+Math.sin(t*1.5+o.i*2)*5
   o.obj.visible=k<1
   o.obj.position.set((x-w/2)*unit*(1-ease(k)),(h/2-y)*unit*(1-ease(k)),.04)
   o.obj.scale.setScalar(unit*o.size*(1-k*k)*(held?1.16:1))
   o.obj.rotation.set([.08,.2,.27][o.i],[-.4,-.55,.15][o.i]+Math.sin(t*.67+o.i)*.26+k*4,[-.36,.28,-.18][o.i]+k*2)
  }

  if (phase === 'ready' && order.length === 2 && sinceDrop >= 710 && !reduced && waveStart < last.drop.t) {
    launchWave(now, false)
  }
  if (phase === 'wait' && items.every(item => !item.obj.visible)) {
    phase = 'overflow'
    title.style.opacity = 0
    if (reduced) beginDive(now)
    else launchWave(now, true)
  }
  if (phase === 'overflow' && now - waveStart >= 1320) beginDive(now)
 }else{
  scene.fog??=new T.FogExp2(worldColor,.072);scene.fog.density=.072+.06*(1-travel)
  for(const [i,o] of order.entries()){
   if (moving.has(o.obj)) continue
   o.obj.visible=i !== 2 || p > .68
   o.obj.position.set((i-1)*Math.min(2.15,cam.aspect*1.56),.42+Math.sin(t+i)*.14,-4.5)
   o.obj.scale.setScalar(Math.min(1.67,cam.aspect*1.5))
   o.obj.rotation.set(.2,Math.sin(t*.43+i)*.67,[-.36,.28,-.18][o.i])
  }
  deep.rotation.y=0
  if(diving&&p===1){
   clearOverflow();sceneEnteredAt=now;phase='deep';main.className='deep';title.firstElementChild.textContent='You moved it out of sight.';title.lastElementChild.textContent='';title.style.opacity=1
   hint.textContent='Tap to push. Drag to spin and throw. Drag empty space to look around.';canvas.style.cursor='grab'
  }
  const elapsed = below && !reduced ? (now-sceneEnteredAt)/1000 : 0
  for (const mesh of swarm) {
    if (!moving.has(mesh) && !mesh.userData.featured) {
      if (mesh.userData.path) placeOnPath(mesh,elapsed)
      mesh.rotation.y = mesh.userData.baseYaw + elapsed*.08
    }
    // Exclude the camera corridor during descent, including the rear arcs.
    mesh.visible = below || mesh.position.z < 0 ||
      Math.hypot(mesh.position.x,mesh.position.y)>4.5 || z < -24
  }
 }
 if (phase === 'deep') drift(now)
 render.render(scene,cam)
}
render.setAnimationLoop(frame)

