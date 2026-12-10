// BKR vision v4 — one shared "eye" for the whole app.
// MediaPipe Face Landmarker runs on the phone (no server). The first start downloads the model (~4 MB);
// after that the service worker keeps it, so it also works offline.
// Gives: where the face is, how big (how close), head turn (yaw/pitch/roll), blink, mouth open, smile, brows.
window.BKRVision = (() => {
  const V = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
  let lm = null, loading = null, video = null, timer = null, busy = false, fps = 15;
  const subs = new Set();
  let state = { ready:false, found:false, faces:0, x:0, y:0, size:0, yaw:0, pitch:0, roll:0, blink:0, blinkL:0, blinkR:0, jaw:0, smile:0, brow:0, t:0, error:'' };

  async function load(){
    if (lm) return lm;
    if (!loading) loading = (async () => {
      const vis = await import(V + '/vision_bundle.mjs');
      const fs = await vis.FilesetResolver.forVisionTasks(V + '/wasm');
      const opts = d => ({ baseOptions:{ modelAssetPath:MODEL, delegate:d }, runningMode:'VIDEO', numFaces:3,
        outputFaceBlendshapes:true, outputFacialTransformationMatrixes:true, minFaceDetectionConfidence:0.5, minTrackingConfidence:0.5 });
      try { lm = await vis.FaceLandmarker.createFromOptions(fs, opts('GPU')); }
      catch(e){ lm = await vis.FaceLandmarker.createFromOptions(fs, opts('CPU')); }
      state.ready = true; return lm;
    })().catch(e => { loading = null; state.error = e.message || String(e); throw e; });
    return loading;
  }

  // head angles (degrees) from the 4x4 face transform (column-major)
  function angles(m){
    const r00 = m[0], r10 = m[1], r20 = m[2], r21 = m[6], r22 = m[10];
    const yaw = Math.atan2(-r20, Math.hypot(r21, r22));
    const pitch = Math.atan2(r21, r22);
    const roll = Math.atan2(r10, r00);
    const d = 180/Math.PI; return { yaw:yaw*d, pitch:pitch*d, roll:roll*d };
  }
  const bs = (cats, name) => { const c = cats.find(c => c.categoryName === name); return c ? c.score : 0; };

  function step(){
    if (!lm || !video || busy || video.readyState < 2 || !video.videoWidth) return;
    busy = true;
    try {
      const r = lm.detectForVideo(video, performance.now());
      const n = r.faceLandmarks ? r.faceLandmarks.length : 0;
      if (!n){ state = { ...state, found:false, faces:0, t:performance.now() }; }
      else {
        // pick the biggest (closest) face
        let best = 0, bw = 0;
        r.faceLandmarks.forEach((pts, i) => { let x0=1,x1=0; for (const p of pts){ if (p.x<x0) x0=p.x; if (p.x>x1) x1=p.x; } if (x1-x0 > bw){ bw = x1-x0; best = i; } });
        const pts = r.faceLandmarks[best];
        let x0=1,x1=0,y0=1,y1=0; for (const p of pts){ if (p.x<x0) x0=p.x; if (p.x>x1) x1=p.x; if (p.y<y0) y0=p.y; if (p.y>y1) y1=p.y; }
        const cats = (r.faceBlendshapes && r.faceBlendshapes[best] && r.faceBlendshapes[best].categories) || [];
        const a = (r.facialTransformationMatrixes && r.facialTransformationMatrixes[best]) ? angles(r.facialTransformationMatrixes[best].data) : { yaw:0, pitch:0, roll:0 };
        const bl = bs(cats,'eyeBlinkLeft'), br = bs(cats,'eyeBlinkRight');
        state = { ready:true, found:true, faces:n,
          x: (x0+x1) - 1, y: (y0+y1) - 1, size: x1-x0,     // x,y in -1..1 of the raw camera image (not mirrored)
          yaw:a.yaw, pitch:a.pitch, roll:a.roll,
          blinkL:bl, blinkR:br, blink:Math.min(bl,br),
          jaw: bs(cats,'jawOpen'), smile:(bs(cats,'mouthSmileLeft')+bs(cats,'mouthSmileRight'))/2,
          brow:(bs(cats,'browInnerUp') + bs(cats,'browOuterUpLeft') + bs(cats,'browOuterUpRight'))/3,
          t:performance.now(), error:'' };
      }
      subs.forEach(f => { try { f(state); } catch(e){ console.warn(e); } });
    } catch(e){ state.error = e.message; }
    busy = false;
  }

  // ---- hands: gestures (✌️ 👍 ✋ 🤟 ☝️ ✊) + where the hand is ----
  const GMODEL = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
  let gr = null, grLoading = null, gTimer = null, gBusy = false;
  const gsubs = new Set();
  let hand = { found:false, gesture:'None', score:0, x:0, y:0, t:0 };
  async function loadHands(){
    if (gr) return gr;
    if (!grLoading) grLoading = (async () => {
      const vis = await import(V + '/vision_bundle.mjs');
      const fs = await vis.FilesetResolver.forVisionTasks(V + '/wasm');
      const o = d => ({ baseOptions:{ modelAssetPath:GMODEL, delegate:d }, runningMode:'VIDEO', numHands:1, minHandDetectionConfidence:0.6 });
      try { gr = await vis.GestureRecognizer.createFromOptions(fs, o('GPU')); } catch(e){ gr = await vis.GestureRecognizer.createFromOptions(fs, o('CPU')); }
      return gr;
    })().catch(e => { grLoading = null; throw e; });
    return grLoading;
  }
  function gstep(){
    if (!gr || !video || gBusy || video.readyState < 2 || !video.videoWidth) return;
    gBusy = true;
    try {
      const r = gr.recognizeForVideo(video, performance.now() + 0.5);
      const lm = r.landmarks && r.landmarks[0];
      if (!lm){ hand = { found:false, gesture:'None', score:0, x:0, y:0, t:performance.now() }; }
      else {
        let sx = 0, sy = 0; lm.forEach(p => { sx += p.x; sy += p.y; });
        const g = (r.gestures && r.gestures[0] && r.gestures[0][0]) || { categoryName:'None', score:0 };
        hand = { found:true, gesture:g.categoryName, score:g.score, x: sx/lm.length*2-1, y: sy/lm.length*2-1, t:performance.now() };
      }
      gsubs.forEach(f => { try { f(hand); } catch(e){ console.warn(e); } });
    } catch(e){}
    gBusy = false;
  }
  async function startHands(v, rate){ if (v) video = v; await loadHands(); clearInterval(gTimer); gTimer = setInterval(gstep, 1000/(rate||6)); }
  function stopHands(){ clearInterval(gTimer); gTimer = null; }

  async function start(v, rate){
    video = v; if (rate) fps = rate;
    await load();
    clearInterval(timer); timer = setInterval(step, 1000/fps);
  }
  function stop(){ clearInterval(timer); timer = null; state = { ...state, found:false, faces:0 }; }
  function setRate(r){ fps = r; if (timer){ clearInterval(timer); timer = setInterval(step, 1000/fps); } }
  return { load, start, stop, setRate, on(f){ subs.add(f); return () => subs.delete(f); }, get state(){ return state; }, get running(){ return !!timer; },
    startHands, stopHands, onHand(f){ gsubs.add(f); return () => gsubs.delete(f); }, get hand(){ return hand; }, get handsRunning(){ return !!gTimer; }, get video(){ return video; } };
})();
