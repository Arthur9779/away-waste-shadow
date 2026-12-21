import * as T from 'three'
import {GLTFLoader} from '../vendor/three/examples/jsm/loaders/GLTFLoader.js'
const loader = new GLTFLoader()
export {load,scans}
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
