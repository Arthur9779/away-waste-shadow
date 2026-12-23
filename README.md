# AWAY — The Waste Shadow
Nothing Goes Away / COMM2754 / A2 / 23 December 2026

Trần Anh Thư (s3981121), Group Whatever. Contact s3981121@student.rmit.edu.vn

## Run
Extract the compilation. Open a terminal in code and run `python -m http.server 8000` or use another static HTTP server. Open http://localhost:8000/index.html in a WebGL2 browser. Use fullscreen at 1920 × 1080. The animation targets 30 fps. Actual speed depends on the GPU.

Choose Use sample, a photo with a clear silhouette, or camera on localhost or HTTPS. The segmentation model runs locally. Allow it time to start. Drag or tap three objects, shake, freeze your pose and step back. Drag to rotate, save a PNG, or return inside to restart. Enable audio through a click. Use the upper right sound toggle to mute.

## Credits and terms
The accompanying design document covers iterations, scans, recordings, code assistance and research. Group Whatever supplied About, its scans, material textures and artwork previews. Original program code is GPL-3.0, see LICENSE. Original artwork, photos and audio remain with their creators.

p5.js 1.11.3 powers the animation clock and noise field (vendor/P5-LICENSE.txt, source archive). Three.js and GLTFLoader render GLBs (vendor/three/LICENSE). MediaPipe Tasks Vision 1.5.0 handles the silhouette in a worker (vendor/vision/LICENSE and NOTICE). The selfie segmenter comes from https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite. Group code and font notices are in about/LICENSE and about/fonts. Cybrpnuk is supplied for personal use. See fonts/teko-LICENSE.
