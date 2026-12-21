import {FilesetResolver,ImageSegmenter} from '../vendor/vision/vision_bundle.mjs'
const root=new URL('../vendor/vision/',import.meta.url).href
try {
 const files=await FilesetResolver.forVisionTasks(root+'wasm',true)
 const segmenter=await ImageSegmenter.createFromOptions(files,{
   baseOptions:{modelAssetPath:root+'person.tflite'},runningMode:'VIDEO',
   outputCategoryMask:false,outputConfidenceMasks:true
 })
 self.onmessage=({data:frame})=>{
   try {
     segmenter.segmentForVideo(frame,performance.now(),result=>{
       const mask=result.confidenceMasks[0]
       const pixels=mask.getAsFloat32Array()
       const bytes=new Uint8Array(pixels.length)
       for(let i=0;i<bytes.length;i++)bytes[i]=pixels[i]>.57?1:0
       postMessage({bytes,w:mask.width,h:mask.height},[bytes.buffer])
     })
   }catch(error){postMessage({error:String(error)})}
   finally{frame.close()}
 }
 postMessage({ready:true})
}catch(error){postMessage({error:String(error)})}
