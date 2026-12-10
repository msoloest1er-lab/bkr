// BKR vision worker v6 (classic worker; also loaded as a plain script for the fallback): runs the face + hand models OFF the main thread, so the face animation stays smooth.
(() => {
const V = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const FACE = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HAND = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
let vis = null, fs = null, face = null, hands = null, lastT = 0;
async function base(){ if (!vis){ vis = await import(V + '/vision_bundle.mjs'); fs = await vis.FilesetResolver.forVisionTasks(V + '/wasm'); } }
async function make(Task, model, extra){
  const o = d => ({ baseOptions:{ modelAssetPath:model, delegate:d }, runningMode:'VIDEO', ...extra });
  try { return await Task.createFromOptions(fs, o('GPU')); } catch(e){ return await Task.createFromOptions(fs, o('CPU')); }
}
function angles(m){ const r00=m[0], r10=m[1], r20=m[2], r21=m[6], r22=m[10], d=180/Math.PI;
  return { yaw:Math.atan2(-r20, Math.hypot(r21, r22))*d, pitch:Math.atan2(r21, r22)*d, roll:Math.atan2(r10, r00)*d }; }
const bs = (cats, n) => { const c = cats.find(c => c.categoryName === n); return c ? c.score : 0; };
function faceOut(r){
  const n = r.faceLandmarks ? r.faceLandmarks.length : 0;
  if (!n) return { found:false, faces:0 };
  let best = 0, bw = 0, box = null;
  r.faceLandmarks.forEach((pts, i) => { let x0=1,x1=0,y0=1,y1=0; for (const p of pts){ if (p.x<x0) x0=p.x; if (p.x>x1) x1=p.x; if (p.y<y0) y0=p.y; if (p.y>y1) y1=p.y; } if (x1-x0 > bw){ bw = x1-x0; best = i; box = [x0,x1,y0,y1]; } });
  const cats = (r.faceBlendshapes && r.faceBlendshapes[best] && r.faceBlendshapes[best].categories) || [];
  const a = (r.facialTransformationMatrixes && r.facialTransformationMatrixes[best]) ? angles(r.facialTransformationMatrixes[best].data) : { yaw:0, pitch:0, roll:0 };
  const bl = bs(cats,'eyeBlinkLeft'), br = bs(cats,'eyeBlinkRight');
  return { found:true, faces:n, x:box[0]+box[1]-1, y:box[2]+box[3]-1, size:box[1]-box[0], yaw:a.yaw, pitch:a.pitch, roll:a.roll,
    blinkL:bl, blinkR:br, blink:Math.min(bl,br), jaw:bs(cats,'jawOpen'), smile:(bs(cats,'mouthSmileLeft')+bs(cats,'mouthSmileRight'))/2,
    brow:(bs(cats,'browInnerUp')+bs(cats,'browOuterUpLeft')+bs(cats,'browOuterUpRight'))/3 };
}
function handOut(r){
  const lm = r.landmarks && r.landmarks[0]; if (!lm) return { found:false, gesture:'None', score:0, x:0, y:0 };
  let sx = 0, sy = 0; lm.forEach(p => { sx += p.x; sy += p.y; });
  const g = (r.gestures && r.gestures[0] && r.gestures[0][0]) || { categoryName:'None', score:0 };
  return { found:true, gesture:g.categoryName, score:g.score, x:sx/lm.length*2-1, y:sy/lm.length*2-1 };
}
self.__bkrFaceOut = faceOut; self.__bkrHandOut = handOut;
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.type === 'init'){ await base(); if (!face) face = await make(vis.FaceLandmarker, FACE, { numFaces:3, outputFaceBlendshapes:true, outputFacialTransformationMatrixes:true, minFaceDetectionConfidence:.5, minTrackingConfidence:.5 }); postMessage({ type:'ready', what:'face' }); }
    else if (m.type === 'initHands'){ await base(); if (!hands) hands = await make(vis.GestureRecognizer, HAND, { numHands:1, minHandDetectionConfidence:.6 }); postMessage({ type:'ready', what:'hands' }); }
    else if (m.type === 'frame'){
      const t = Math.max(m.t, lastT + 1); lastT = t; const out = { type:'result', id:m.id };
      if (m.face && face) out.face = faceOut(face.detectForVideo(m.bmp, t));
      if (m.hands && hands) out.hand = handOut(hands.recognizeForVideo(m.bmp, t));
      m.bmp.close(); postMessage(out);
    }
  } catch(err){ try { m.bmp && m.bmp.close(); } catch(e){} postMessage({ type:'error', what:m.type, msg:String(err && err.message || err), id:m.id }); }
};
})();
