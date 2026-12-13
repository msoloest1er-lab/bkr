// BKR vision v6 — the face + hand models now run in a Web Worker (vision-worker.js),
// so the eyes animation on the main thread never waits for them. Same API as before.
// Frames are shrunk to 384 px wide before they are sent, which is plenty for tracking.
window.BKRVision = (() => {
  let worker = null, ready = false, readyP = null, handsReady = false, handsP = null;
  let video = null, timer = null, fps = 12, pending = false, id = 0, sentAt = 0, cost = 0;
  let wantHands = false, handFps = 4, lastHand = 0;
  const subs = new Set(), gsubs = new Set();
  let state = { ready:false, found:false, faces:0, x:0, y:0, size:0, yaw:0, pitch:0, roll:0, blink:0, blinkL:0, blinkR:0, jaw:0, smile:0, brow:0, t:0, error:'' };
  let hand = { found:false, gesture:'None', score:0, x:0, y:0, t:0 };
  const waiters = {};
  function ensureWorker(){
    if (worker) return worker;
    worker = new Worker('vision-worker.js');   // classic worker: MediaPipe's loader needs importScripts
    worker.onmessage = e => {
      const m = e.data;
      if (m.type === 'ready'){ (waiters[m.what] || []).forEach(w => w.res()); waiters[m.what] = []; return; }
      if (m.type === 'error'){ if (m.what === 'init' || m.what === 'initHands'){ const k = m.what === 'init' ? 'face' : 'hands'; (waiters[k] || []).forEach(w => w.rej(new Error(m.msg))); waiters[k] = []; } else { pending = false; state.error = m.msg; } return; }
      if (m.type === 'result'){
        pending = false; const now = performance.now(); cost = cost*0.8 + (now - sentAt)*0.2;
        // v7: the front camera image is mirrored on most phones: flip left/right (Settings > "Flip left/right")
        const S = window.__BKR && window.__BKR.S; if (S && S.flipX !== false){ if (m.face && m.face.found){ m.face.x = -m.face.x; m.face.yaw = -m.face.yaw; m.face.roll = -m.face.roll; } if (m.hand && m.hand.found) m.hand.x = -m.hand.x; }
        if (m.face){ state = { ...state, ready:true, ...m.face, t:now, error:'' }; if (!m.face.found) state.found = false; subs.forEach(f => { try { f(state); } catch(err){ console.warn(err); } }); }
        if (m.hand){ hand = { ...m.hand, t:now }; gsubs.forEach(f => { try { f(hand); } catch(err){ console.warn(err); } }); }
      }
    };
    worker.onerror = e => { state.error = 'worker: ' + (e.message || 'failed'); };
    return worker;
  }
  function init(kind){
    ensureWorker();
    return new Promise((res, rej) => { (waiters[kind] = waiters[kind] || []).push({ res, rej }); worker.postMessage({ type: kind === 'face' ? 'init' : 'initHands' }); });
  }
  // ---- fallback: same models on the main thread (only if the worker can't run them) ----
  let local = null;
  const LV = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  async function localInit(kind){
    if (!local){ const vis = await import(LV + '/vision_bundle.mjs'); const fs = await vis.FilesetResolver.forVisionTasks(LV + '/wasm'); local = { vis, fs, face:null, hands:null }; }
    const mk = async (Task, model, extra) => { const o = d => ({ baseOptions:{ modelAssetPath:model, delegate:d }, runningMode:'VIDEO', ...extra }); try { return await Task.createFromOptions(local.fs, o('GPU')); } catch(e){ return await Task.createFromOptions(local.fs, o('CPU')); } };
    if (kind === 'face' && !local.face) local.face = await mk(local.vis.FaceLandmarker, 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task', { numFaces:3, outputFaceBlendshapes:true, outputFacialTransformationMatrixes:true });
    if (kind === 'hands' && !local.hands) local.hands = await mk(local.vis.GestureRecognizer, 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task', { numHands:1, minHandDetectionConfidence:.6 });
  }
  let useLocal = false;
  function load(){ if (ready) return Promise.resolve(); if (!readyP) readyP = init('face').catch(async e => { console.warn('vision worker failed, using main thread:', e.message); useLocal = true; await localInit('face'); })
      .then(() => { ready = true; state.ready = true; }).catch(e => { readyP = null; state.error = e.message; throw e; }); return readyP; }
  function loadHands(){ if (handsReady) return Promise.resolve(); if (!handsP) handsP = (useLocal ? localInit('hands') : init('hands').catch(async () => { useLocal = true; await localInit('hands'); }))
      .then(() => { handsReady = true; }).catch(e => { handsP = null; throw e; }); return handsP; }

  async function tick(){
    if (!video || pending || video.readyState < 2 || !video.videoWidth || document.hidden) return;
    const now = performance.now();
    const doFace = ready && !!timer, doHands = handsReady && wantHands && now - lastHand > 1000/handFps;
    if (!doFace && !doHands) return;
    pending = true; sentAt = now;
    try {
      const w = 384, h = Math.round(w * video.videoHeight / video.videoWidth);
      const bmp = await createImageBitmap(video, { resizeWidth:w, resizeHeight:h, resizeQuality:'low' });
      if (doHands) lastHand = now;
      if (useLocal){ localFrame(bmp, now, doFace, doHands); return; }
      worker.postMessage({ type:'frame', bmp, t:now, id:++id, face:doFace, hands:doHands }, [bmp]);
    } catch(e){ pending = false; }
    // if the phone is slow, the worker is busy longer: never queue frames, just skip them
    setTimeout(() => { if (pending && performance.now() - sentAt > 1500) pending = false; }, 1600);
  }
  let lastLT = 0;
  function localFrame(bmp, now, doFace, doHands){
    try {
      const t = Math.max(now, lastLT + 1); lastLT = t;
      const m = { type:'result' };
      if (doFace && local.face) m.face = self.__bkrFaceOut(local.face.detectForVideo(bmp, t));
      if (doHands && local.hands) m.hand = self.__bkrHandOut(local.hands.recognizeForVideo(bmp, t));
      bmp.close(); worker.onmessage({ data:m });
    } catch(e){ pending = false; try { bmp.close(); } catch(err){} }
  }
  let loop = null;
  function runLoop(){ clearInterval(loop); const rate = Math.max(fps, wantHands ? handFps : 0); loop = setInterval(tick, 1000/Math.max(1, rate)); }
  async function start(v, rate){ video = v; if (rate) fps = rate; await load(); timer = true; runLoop(); }
  function stop(){ timer = null; if (!wantHands){ clearInterval(loop); loop = null; } state = { ...state, found:false, faces:0 }; }
  function setRate(r){ fps = r; if (loop) runLoop(); }
  async function startHands(v, rate){ if (v) video = v; if (rate) handFps = rate; await loadHands(); wantHands = true; runLoop(); }
  function stopHands(){ wantHands = false; if (!timer){ clearInterval(loop); loop = null; } }
  return { load, start, stop, setRate, on(f){ subs.add(f); return () => subs.delete(f); }, get state(){ return state; }, get running(){ return !!timer; },
    startHands, stopHands, onHand(f){ gsubs.add(f); return () => gsubs.delete(f); }, get hand(){ return hand; }, get handsRunning(){ return wantHands; }, get video(){ return video; }, get cost(){ return cost; } };
})();
