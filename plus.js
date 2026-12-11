// BKR plus v5 — modes, favourites, press conference, camera, friends, explore,
// head-controlled games, desk clock, phone controller, pick-up reactions.
// Loaded after index.html's main script; talks to it through window.__BKR.
window.BKRPlus = (() => {
  const B = window.__BKR; if (!B) { console.warn('BKR core missing'); return null; }
  const S = B.S, $ = id => document.getElementById(id);
  const C = $('face'), ctx = C.getContext('2d');
  const MUS = '#E9A91B', CREAM = '#F4ECDA', INK = '#0E0C09', RUST = '#C2662D', RED = '#D62828', BLUE = '#8EC5EE', MUTED = '#A99F8A', PINK = '#FF7EB6', GREEN = '#7CC47F', DBLUE = '#2E5AAC';
  const W = () => B.W, H = () => B.H;
  const ph = (t, p) => (t % p) / p, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
  const AR = () => S.hear === 'ar-EG';
  const L = (en, ar, isAr) => (isAr === undefined ? AR() : isAr) ? ar : en;
  const R = (reply, emotion, extra = {}) => ({ reply, emotion, action: { type: 'none', seconds: 0 }, ...extra });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const DISP = "'Saira Stencil One',Impact,sans-serif", MONO = "'IBM Plex Mono',monospace", BODYF = "'IBM Plex Sans','IBM Plex Sans Arabic',system-ui,sans-serif";

  // default settings for the new options
  const DEFS = { gestures: true, smileBack: true, backAway: false, turn90: 900, kidSpeed: 50, friendsOn: true, headSwapX: false, headSwapY: false,
    camOn: false, flipX: true, dreams2: false, pickup2: false, sfxOn: true, sfxVol: 35, elKey: '', elVoice: 'pNInz6obpgDQGcFmaJgB', elModel: 'eleven_multilingual_v2' };
  for (const k in DEFS) if (S[k] === undefined) S[k] = DEFS[k];

  // ---------- drawing helpers ----------
  function rr(x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); }
  function txt(s, x, y, size, col, font, align) { ctx.fillStyle = col; ctx.font = size + 'px ' + (font || DISP); ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }
  function heart(x, y, s) { ctx.beginPath(); ctx.moveTo(x, y + s * .35); ctx.bezierCurveTo(x - s * .9, y - s * .25, x - s * .45, y - s * .9, x, y - s * .4); ctx.bezierCurveTo(x + s * .45, y - s * .9, x + s * .9, y - s * .25, x, y + s * .35); ctx.fill(); }
  function star(x, y, R0, n, rot, inner) { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? R0 * inner : R0, a = rot + i * Math.PI / n - Math.PI / 2; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
  const hsh = n => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

  // ---------- one small database for photos, videos and friends ----------
  const DB = (() => {
    let db = null;
    function open() { return db ? Promise.resolve(db) : new Promise((res, rej) => { const r = indexedDB.open('bkr-plus', 1); r.onupgradeneeded = () => { r.result.createObjectStore('media', { keyPath: 'id' }); r.result.createObjectStore('friends', { keyPath: 'id' }); }; r.onsuccess = () => { db = r.result; res(db); }; r.onerror = () => rej(r.error); }); }
    async function run(store, mode, fn) { const d = await open(); return new Promise((res, rej) => { const t = d.transaction(store, mode), st = t.objectStore(store); const q = fn(st); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); }
    return { all: s => run(s, 'readonly', st => st.getAll()), put: (s, v) => run(s, 'readwrite', st => st.put(v)), del: (s, id) => run(s, 'readwrite', st => st.delete(id)), get: (s, id) => run(s, 'readonly', st => st.get(id)) };
  })();

  // ---------- overlay layer (photo preview, gallery, games, clock, controller…) ----------
  const css = document.createElement('style');
  css.textContent = `
  .bkx{position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font-family:${BODYF};color:${CREAM}}
  .bkx.dim{background:rgba(14,12,9,.92)}
  .bkx.solid{background:#05070a}
  .bkx .bx-btns{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
  .bkx button{font:600 15px ${BODYF};padding:10px 18px;border-radius:999px;border:1.5px solid ${MUS};background:#1B1812;color:${CREAM};cursor:pointer}
  .bkx button.fill{background:${MUS};color:${INK}}
  .bkx button.red{background:${RUST};border-color:${RUST};color:${CREAM}}
  .bkx .bx-x{position:absolute;top:10px;right:12px;padding:6px 12px;z-index:5}
  .bkx h3{margin:0;font:22px ${DISP};color:${MUS};letter-spacing:1px}
  .bkx .bx-media{max-width:min(78vw,640px);max-height:58vh;border-radius:16px;border:3px solid ${CREAM};box-shadow:0 10px 30px rgba(0,0,0,.6)}
  .bkx .bx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px;width:min(92vw,760px);max-height:62vh;overflow:auto;padding:4px}
  .bkx .bx-card{background:#1B1812;border:1px solid #3A3326;border-radius:12px;overflow:hidden;cursor:pointer;text-align:center;font-size:13px}
  .bkx .bx-card img,.bkx .bx-card video{width:100%;aspect-ratio:1;object-fit:cover;display:block}
  .bkx input{font:18px ${BODYF};padding:10px 14px;border-radius:12px;border:1.5px solid ${MUS};background:#0E0C09;color:${CREAM};min-width:220px;text-align:center}
  .bkx .bx-chips{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;max-width:90vw}
  .bkx .bx-chip{font:12px ${MONO};padding:4px 10px;border-radius:999px;border:1px solid ${MUS};color:${MUS}}
  .bx-count{font:120px ${DISP};color:${CREAM};text-shadow:0 0 30px rgba(233,169,27,.6)}
  .bx-flash{position:fixed;inset:0;background:#fff;z-index:60;pointer-events:none;opacity:0;transition:opacity .35s}
  .bx-rec{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:45;display:flex;gap:10px;align-items:center;font:600 14px ${MONO};color:${CREAM};background:rgba(14,12,9,.75);padding:6px 12px;border-radius:999px;border:1px solid ${RED}}
  .bx-rec i{width:12px;height:12px;border-radius:50%;background:${RED};display:inline-block;animation:bxb 1s infinite}
  .bx-rec button{font:600 13px ${BODYF};padding:4px 12px;border-radius:999px;border:0;background:${RED};color:#fff}
  @keyframes bxb{50%{opacity:.2}}
  .bx-thumbs{display:flex;gap:6px}.bx-thumbs img{width:90px;height:60px;object-fit:cover;border-radius:8px;border:2px solid ${MUS}}
  `;
  document.head.append(css);
  let ov = null;
  function openOv(cls, html) { closeOv(); ov = document.createElement('div'); ov.className = 'bkx ' + (cls || ''); ov.innerHTML = html || ''; document.body.append(ov); return ov; }
  function closeOv() { if (ov) { ov.remove(); ov = null; } }
  const ovOpen = () => !!ov;

  // ---------- speaking outside the normal chat ----------
  let talking = false;
  async function talk(line, emo, hold) {
    if (!line) return;
    talking = true;
    try { B.setMode('speaking'); if (emo) B.setMood(emo); B.say(null, line); await B.Voice.speak(line); }
    finally { B.setMode('idle'); talking = false; if (emo) B.setMood(hold === -1 ? emo : (hold ? emo : 'neutral'), hold === -1 ? 0 : (hold || 0)); B.Ears.resumeWake(); }
  }
  // listen once and return what was heard (used by step-by-step flows)
  function hearOnce(timeout = 7000) {
    return new Promise(res => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) { res(''); return; }
      try { B.Ears.stopAll(); } catch (e) {}
      const r = new SR(); r.lang = S.hear; r.interimResults = false; r.maxAlternatives = 1; let out = '', done = false;
      const fin = () => { if (done) return; done = true; B.setMode('idle'); res(out); };
      r.onresult = e => { out = e.results[0][0].transcript || ''; };
      r.onend = fin; r.onerror = fin; B.setMode('listening'); B.setMood('listening');
      try { r.start(); } catch (e) { fin(); }
      setTimeout(() => { try { r.stop(); } catch (e) {} }, timeout);
    });
  }
  const YES = /\b(yes|yeah|yep|sure|ok|okay|good|nice|great|perfect)\b|(اه|ايوه|أيوه|تمام|حلوه|حلوة|كويسه|ماشي|اكيد|طبعا)/i;
  const NO = /\b(no|nope|again|retake|another|bad)\b|(لا|لأ|مش حلوه|تاني|غيرها|وحشه)/i;

  // ---------- camera helpers ----------
  // features "hold" the camera while they use it; when nobody holds it and "Camera on" is off, it is switched off again
  function useCam() { window.__bkrCamHold = (window.__bkrCamHold | 0) + 1; }
  function doneCam() { window.__bkrCamHold = Math.max(0, (window.__bkrCamHold | 0) - 1); if (!window.__bkrCamHold) setTimeout(() => { if (!window.__bkrCamHold) { if (!S.camOn && window.BKRVision) BKRVision.stopHands(); B.Cam.ensureForTracking(); } }, 300); }
  async function cam() { await B.Cam.start(); const v = $('camv'); for (let i = 0; i < 40 && (v.readyState < 2 || !v.videoWidth); i++) await sleep(50); return v; }
  async function ensureVision(rate) {
    const v = await cam();
    if (!window.BKRVision) throw new Error('vision.js missing');
    if (!BKRVision.running) await BKRVision.start(v, rate || 12); else if (rate) BKRVision.setRate(rate);
    return v;
  }
  function grab(v, maxW, mirror = true) {
    const w = Math.min(maxW || v.videoWidth, v.videoWidth), h = Math.round(w * v.videoHeight / v.videoWidth);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    if (mirror) { x.translate(w, 0); x.scale(-1, 1); }
    x.drawImage(v, 0, 0, w, h); return c;
  }
  const toBlob = (c, type = 'image/jpeg', q = 0.9) => new Promise(r => c.toBlob(r, type, q));
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  async function share(blob, name) { try { const f = new File([blob], name, { type: blob.type }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'BKR' }); return true; } } catch (e) {} download(blob, name); return false; }
  const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

  // wrap the body so other features know when the motors were last used
  let lastMove = 0;
  const _send = B.Body.send, _action = B.Body.action;
  B.Body.send = c => { if (c && c !== 'S' && !/^A/.test(c)) lastMove = performance.now(); return _send(c); };
  B.Body.action = a => { if (a && a.type && a.type !== 'none') lastMove = performance.now(); return _action(a); };
  const bodyOn = () => B.Body.state === 'on';
  async function turn(dir, ms, sp) { if (!bodyOn()) return; B.Body.send((dir > 0 ? 'R' : 'L') + (sp || Math.min(S.speed, 60))); await sleep(ms); B.Body.send('S'); }

  // =====================================================================
  // 10 NEW MODES + FAVOURITES (drawn on the face, same style as the 100 expressions)
  // =====================================================================
  const ahlyImg = new Image(); let ahlyOK = false; ahlyImg.onload = () => { ahlyOK = true; }; ahlyImg.src = 'ahly.png';   // optional: put ahly.png next to index.html
  const FXP = {
    // 1 — bubble gum: chew, blow, POP on his face, shocked, laugh (8 s loop)
    gum(G) {
      const b = G.base, p = ph(G.t, 8000), mx = W() / 2, my = G.cy + b * .9;
      if (p < .25) { const o = Math.abs(Math.sin(G.t / 130)); ctx.fillStyle = PINK; ctx.beginPath(); ctx.ellipse(mx, my, b * (.12 + .04 * o), b * (.06 + .05 * o), 0, 0, Math.PI * 2); ctx.fill(); return; }
      if (p < .7) {
        const k = (p - .25) / .45, r = b * (.08 + .78 * k * k), y = my - r * .35;
        ctx.fillStyle = 'rgba(255,126,182,.93)'; circ(mx, y, r); ctx.fill();
        ctx.strokeStyle = 'rgba(255,190,220,.9)'; ctx.lineWidth = b * .03; ctx.beginPath(); ctx.arc(mx, y, r * .78, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.7)'; circ(mx - r * .35, y - r * .4, r * .09); ctx.fill(); return;
      }
      if (p < .76) {
        const k = (p - .7) / .06; ctx.fillStyle = PINK;
        for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; circ(mx + Math.cos(a) * b * (.6 + 1.2 * k), my - b * .3 + Math.sin(a) * b * (.4 + .8 * k), b * .12 * (1 - k * .5)); ctx.fill(); }
        txt('POP!', mx, G.cy - b * .95, b * .45 * (1 + k * .3), CREAM); return;
      }
      // goo on the face, dripping, then fading
      const k = (p - .76) / .24, a = p > .9 ? 1 - (p - .9) / .1 : 1;
      ctx.globalAlpha = a; ctx.fillStyle = PINK;
      for (const c of G.eyes) {
        ctx.beginPath(); ctx.ellipse(c.x, c.y - c.eh * .45, c.ew * .62, c.eh * .2, 0, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 3; i++) { const dx = (i - 1) * c.ew * .35, l = c.eh * (.2 + .5 * k * (1 - Math.abs(i - 1) * .4)); rr(c.x + dx - c.ew * .07, c.y - c.eh * .45, c.ew * .14, l, c.ew * .07); ctx.fill(); }
      }
      ctx.beginPath(); ctx.ellipse(mx, my, b * .5, b * .14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      if (p > .88) txt('HAHA', W() / 2 + b * 1.4, G.cy - b * .7, b * .26, MUS);
      else txt('!!', W() / 2 + b * 1.35, G.cy - b * .8, b * .4, CREAM);
    },
    // 2 — pen in his mouth while thinking (instead of a cigarette)
    pen(G) {
      const b = G.base, x0 = W() / 2 + b * .05, y0 = G.cy + b * .88, a = -.28 + Math.sin(G.t / 380) * .12;
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(a);
      ctx.fillStyle = DBLUE; rr(0, -b * .06, b * 1.05, b * .12, b * .05); ctx.fill();
      ctx.fillStyle = CREAM; rr(b * .78, -b * .065, b * .1, b * .13, b * .02); ctx.fill();
      ctx.fillStyle = MUTED; ctx.beginPath(); ctx.moveTo(b * 1.05, -b * .06); ctx.lineTo(b * 1.2, 0); ctx.lineTo(b * 1.05, b * .06); ctx.fill();
      ctx.fillStyle = INK; circ(b * 1.19, 0, b * .015); ctx.fill(); ctx.restore();
      ctx.strokeStyle = CREAM; ctx.lineWidth = b * .035; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0 - b * .22, y0 + b * .02); ctx.lineTo(x0 + b * .05, y0); ctx.stroke();
      const p = ph(G.t, 6000);
      if (p > .78 && B.FX.bulb) B.FX.bulb(G); else if (B.FX.dots) { for (let i = 0; i < 3; i++) { const al = (Math.sin(G.t / 220 - i * .8) + 1) / 2; ctx.fillStyle = 'rgba(244,236,218,' + (.3 + .7 * al) + ')'; circ(W() / 2 - b * 1.3 + i * b * .2, G.cy - b * .95, b * .05); ctx.fill(); } }
    },
    // 3 — programmer: laptop with code, a bug appears, he fixes it
    laptop(G) {
      const b = G.base, t = G.t, p = ph(t, 8000), w = b * 2.3, h = b * .95, x = W() / 2 - w / 2, y = G.cy + b * .72;
      ctx.fillStyle = '#2B2F36'; rr(x - b * .08, y - b * .08, w + b * .16, h + b * .16, b * .1); ctx.fill();
      ctx.fillStyle = '#0B1220'; rr(x, y, w, h, b * .05); ctx.fill();
      ctx.save(); rr(x, y, w, h, b * .05); ctx.clip();
      const cols = [MUS, BLUE, GREEN, CREAM, PINK], lh = b * .12, off = (t / 22) % lh;
      for (let i = 0; i < 10; i++) { const r = hsh(Math.floor(t / 22 / lh) + i); const yy = y + b * .06 + i * lh - off; let xx = x + b * .1 + (r * 3 | 0) * b * .12;
        for (let j = 0; j < 3; j++) { const ww = b * (.12 + hsh(r * 9 + j) * .45); ctx.fillStyle = cols[(i + j) % cols.length]; ctx.globalAlpha = .85; rr(xx, yy, ww, lh * .45, lh * .2); ctx.fill(); xx += ww + b * .06; } }
      ctx.globalAlpha = 1;
      if (p > .6 && p < .72) { ctx.fillStyle = 'rgba(214,40,40,.85)'; ctx.fillRect(x, y + h * .35, w, h * .3); txt('BUG!', W() / 2, y + h * .5, b * .26, '#fff'); }
      if (p > .85) { ctx.fillStyle = 'rgba(124,196,127,.85)'; ctx.fillRect(x, y + h * .35, w, h * .3); txt('FIXED ✓', W() / 2, y + h * .5, b * .22, INK); }
      ctx.restore();
      ctx.fillStyle = '#3A3F47'; ctx.beginPath(); ctx.moveTo(x - b * .25, y + h + b * .08); ctx.lineTo(x + w + b * .25, y + h + b * .08); ctx.lineTo(x + w + b * .1, y + h + b * .22); ctx.lineTo(x - b * .1, y + h + b * .22); ctx.fill();
      if (B.FX.glasses) B.FX.glasses(G);
    },
    // 4 — press conference: microphones, cameras flashing, LIVE, news ticker
    press(G) {
      const b = G.base, t = G.t, w = W(), h = H();
      const mics = [[-1, .15, '#7B5CD6', 'NILE TV'], [-1, .5, '#E0533A', 'BKR NEWS'], [-1, .85, '#4CB3E6', 'ROBO 24'], [1, .2, '#F2C14E', 'TECH TODAY'], [1, .55, '#59C27A', 'ASSIUT 1'], [1, .88, '#E76FA8', 'FUTURE FM']];
      mics.forEach(([s, f, col, name], i) => {
        const bx = s < 0 ? 0 : w, y = h * .3 + f * h * .5, len = b * (1.1 + .25 * hsh(i)), ang = s < 0 ? -.35 + f * .5 : Math.PI + .35 - f * .5;
        const wob = Math.sin(t / 500 + i) * .04;
        ctx.save(); ctx.translate(bx, y); ctx.rotate(ang + wob);
        ctx.fillStyle = '#3A3F47'; rr(0, -b * .045, len, b * .09, b * .04); ctx.fill();
        ctx.fillStyle = col; rr(len * .45, -b * .13, b * .42, b * .26, b * .05); ctx.fill();
        ctx.save(); ctx.translate(len * .45 + b * .21, 0); if (s > 0) ctx.scale(-1, -1); txt(name, 0, 0, b * .07, '#fff', MONO); ctx.restore();
        ctx.fillStyle = '#C9CED6'; circ(len + b * .08, 0, b * .14); ctx.fill();
        ctx.strokeStyle = 'rgba(14,12,9,.35)'; ctx.lineWidth = 1.2; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(len + b * .08 + k * b * .05, -b * .12); ctx.lineTo(len + b * .08 + k * b * .05, b * .12); ctx.stroke(); }
        ctx.restore();
      });
      // camera flashes
      for (let i = 0; i < 3; i++) { const s = Math.floor(t / 700) * 3 + i; if (hsh(s) > .55) { const k = ph(t, 700); if (k < .25) { const fx = w * (.1 + .8 * hsh(s * 7)), fy = h * (.1 + .25 * hsh(s * 3)); ctx.fillStyle = 'rgba(255,255,255,' + (.9 * (1 - k * 4)) + ')'; star(fx, fy, b * .25, 4, 0, .2); circ(fx, fy, b * .08); ctx.fill(); } } }
      // logo + LIVE
      const ly = Math.max(46, h * .12); ctx.fillStyle = RED; rr(w * .03, ly, b * 1.05, b * .3, b * .05); ctx.fill(); txt('BKR NEWS', w * .03 + b * .525, ly + b * .15, b * .15, '#fff', DISP);
      ctx.fillStyle = '#3A3F47'; rr(w * .97 - b * .5, ly, b * .5, b * .26, b * .05); ctx.fill();
      ctx.fillStyle = Math.floor(t / 500) % 2 ? RED : '#7a1515'; circ(w * .97 - b * .4, ly + b * .13, b * .045); ctx.fill(); txt('LIVE', w * .97 - b * .2, ly + b * .13, b * .11, '#fff', MONO);
      // ticker
      const ty = h - Math.max(28, b * .26); ctx.fillStyle = RED; ctx.fillRect(0, ty - b * .02, w, b * .05); ctx.fillStyle = 'rgba(14,12,9,.92)'; ctx.fillRect(0, ty + b * .03, w, b * .22);
      const msg = 'BREAKING: Egyptian robot BKR gives his first press conference  •  BKR turns old phones into friends  •  Robotics in Egypt: the future is yellow  •  ';
      ctx.save(); ctx.beginPath(); ctx.rect(0, ty + b * .03, w, b * .22); ctx.clip(); ctx.font = (b * .12) + 'px ' + MONO; const mw = ctx.measureText(msg).width; const off = (t / 18) % mw;
      ctx.fillStyle = CREAM; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; for (let x = -off; x < w; x += mw) ctx.fillText(msg, x, ty + b * .14); ctx.restore();
    },
    // 5 — pharaoh: nemes headdress, kohl, pyramids
    pharaoh(G) {
      const b = G.base, a = G.eyes[0], c = G.eyes[1], x0 = a.x - a.ew * 1.05, x1 = c.x + c.ew * 1.05, top = G.cy - b * 1.05;
      // pyramids + sun behind, low
      ctx.fillStyle = 'rgba(233,169,27,.18)'; for (const [px, s] of [[W() / 2 - b * 2.2, 1], [W() / 2 + b * 2.0, .8]]) { ctx.beginPath(); ctx.moveTo(px - b * .7 * s, G.cy + b * 1.3); ctx.lineTo(px, G.cy + b * (1.3 - 1.0 * s)); ctx.lineTo(px + b * .7 * s, G.cy + b * 1.3); ctx.fill(); }
      // headdress (stripes)
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? DBLUE : MUS; const yy = top - b * .1 + i * b * .075; ctx.fillRect(x0 + i * b * .01, yy, (x1 - x0) - i * b * .02, b * .075); }
      for (const s of [-1, 1]) { const sx = s < 0 ? x0 : x1; for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? DBLUE : MUS; ctx.beginPath(); const y1 = top + b * .62 + i * b * .14; ctx.moveTo(sx, y1); ctx.lineTo(sx + s * b * (.32 + i * .03), y1); ctx.lineTo(sx + s * b * (.32 + i * .03), y1 + b * .14); ctx.lineTo(sx, y1 + b * .14); ctx.fill(); } }
      // cobra
      ctx.fillStyle = MUS; ctx.beginPath(); ctx.ellipse(W() / 2, top - b * .05, b * .08, b * .16, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = RUST; circ(W() / 2, top - b * .12, b * .03); ctx.fill();
      // kohl tails
      ctx.strokeStyle = DBLUE; ctx.lineWidth = b * .06; ctx.lineCap = 'round';
      for (const e of G.eyes) { const ox = e.x - e.dir * e.ew * .5; ctx.beginPath(); ctx.moveTo(ox, e.y + e.eh * .1); ctx.quadraticCurveTo(ox - e.dir * e.ew * .35, e.y + e.eh * .15, ox - e.dir * e.ew * .5, e.y - e.eh * .05); ctx.stroke(); }
    },
    // 6 — astronaut: helmet, stars, planet
    space(G) {
      const b = G.base, t = G.t, a = G.eyes[0], c = G.eyes[1];
      ctx.fillStyle = CREAM; for (let i = 0; i < 28; i++) { const x = ((hsh(i) * W() + t * .02 * (1 + i % 3)) % W()), y = hsh(i * 7) * H(); ctx.globalAlpha = .3 + .5 * Math.abs(Math.sin(t / 400 + i)); circ(x, y, 1 + (i % 3)); ctx.fill(); }
      ctx.globalAlpha = 1;
      const px = W() * .86, py = H() * .2; ctx.fillStyle = RUST; circ(px, py, b * .3); ctx.fill(); ctx.strokeStyle = MUS; ctx.lineWidth = b * .04; ctx.beginPath(); ctx.ellipse(px, py, b * .5, b * .12, -.3, 0, Math.PI * 2); ctx.stroke();
      const x0 = a.x - a.ew * 1.0, x1 = c.x + c.ew * 1.0, y0 = G.cy - b * 1.0, y1 = G.cy + b * 1.0;
      ctx.strokeStyle = CREAM; ctx.lineWidth = b * .12; rr(x0, y0, x1 - x0, y1 - y0, b * .7); ctx.stroke();
      ctx.strokeStyle = 'rgba(244,236,218,.35)'; ctx.lineWidth = b * .06; ctx.beginPath(); ctx.arc(x0 + b * .7, y0 + b * .7, b * .45, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();
      ctx.strokeStyle = MUTED; ctx.lineWidth = b * .04; ctx.beginPath(); ctx.moveTo(x1 - b * .3, y0); ctx.lineTo(x1 - b * .1, y0 - b * .35); ctx.stroke(); ctx.fillStyle = RED; circ(x1 - b * .1, y0 - b * .38, b * .06); ctx.fill();
    },
    // 7 — Al Ahly fan: red scarf, red confetti, AHLY!, a bouncing ball (and the logo if ahly.png is there)
    ahly(G) {
      const b = G.base, t = G.t, w = W(), h = H();
      for (let i = 0; i < 26; i++) { const p = ((t / 2600) + i * .137) % 1, x = ((i * 97) % 100) / 100 * w + Math.sin(t / 400 + i) * 10; ctx.save(); ctx.translate(x, p * h); ctx.rotate(t / 300 + i); ctx.fillStyle = i % 3 ? RED : '#fff'; ctx.fillRect(-5, -2.5, 10, 5); ctx.restore(); }
      const y = G.cy + b * 1.15, x0 = w / 2 - b * 1.9, sw = b * 3.8, wav = k => Math.sin(t / 220 + k) * b * .05;
      ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(x0, y + wav(0)); for (let k = 0; k <= 10; k++) ctx.lineTo(x0 + sw * k / 10, y + wav(k)); for (let k = 10; k >= 0; k--) ctx.lineTo(x0 + sw * k / 10, y + b * .32 + wav(k)); ctx.fill();
      ctx.fillStyle = '#fff'; for (let k = 1; k < 10; k += 2) ctx.fillRect(x0 + sw * k / 10, y + b * .1 + wav(k), sw / 10, b * .1);
      ctx.strokeStyle = RED; ctx.lineWidth = 3; for (let k = 0; k <= 12; k++) { const fx = x0 + sw * k / 12; ctx.beginPath(); ctx.moveTo(fx, y + b * .32 + wav(k)); ctx.lineTo(fx + Math.sin(t / 150 + k) * 3, y + b * .45 + wav(k)); ctx.stroke(); }
      const s = 1 + .08 * Math.sin(t / 160);
      if (ahlyOK) { const lw = b * .95; ctx.drawImage(ahlyImg, w / 2 - lw / 2, G.cy - b * 1.75, lw, lw * ahlyImg.height / ahlyImg.width); }
      else txt('AHLY!', w / 2, G.cy - b * 1.0, b * .42 * s, RED);
      const bx = w / 2 + b * 2.0, by = G.cy + b * .7 - Math.abs(Math.sin(t / 260)) * b * .9;
      ctx.fillStyle = '#fff'; circ(bx, by, b * .2); ctx.fill(); ctx.fillStyle = INK; star(bx, by, b * .08, 5, t / 300, .5);
    },
    // 8 — snorkel: goggles like LOOI's, bubbles, fish
    snorkel(G) {
      const b = G.base, t = G.t, a = G.eyes[0], c = G.eyes[1], x0 = a.x - a.ew * .95, x1 = c.x + c.ew * .95, y0 = G.cy - b * .85, y1 = G.cy + b * .75;
      ctx.fillStyle = 'rgba(40,120,200,.10)'; ctx.fillRect(0, 0, W(), H());
      ctx.strokeStyle = '#F2A54A'; ctx.lineWidth = b * .16; rr(x0, y0, x1 - x0, y1 - y0, b * .45); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,220,170,.6)'; ctx.lineWidth = b * .04; rr(x0 + b * .08, y0 + b * .08, x1 - x0 - b * .16, y1 - y0 - b * .16, b * .38); ctx.stroke();
      ctx.fillStyle = '#F2A54A'; rr(x0 - b * .35, G.cy - b * .3, b * .3, b * .5, b * .08); ctx.fill(); rr(x1 + b * .05, G.cy - b * .3, b * .3, b * .5, b * .08); ctx.fill();
      ctx.strokeStyle = '#F2A54A'; ctx.lineWidth = b * .14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1 + b * .25, y0 - b * .2); ctx.lineTo(x1 + b * .25, G.cy + b * .6); ctx.quadraticCurveTo(x1 + b * .25, y1 + b * .4, W() / 2 + b * .2, y1 + b * .35); ctx.stroke();
      ctx.strokeStyle = 'rgba(244,236,218,.7)'; ctx.lineWidth = 2; for (let i = 0; i < 8; i++) { const p = ((t / 2500) + i / 8) % 1; circ(W() * (.12 + .76 * hsh(i)) + Math.sin(t / 300 + i) * 8, H() * (1 - p), 4 + (i % 3) * 3); ctx.stroke(); }
      const fx = ((t / 12) % (W() + 120)) - 60, fy = H() * .82; ctx.fillStyle = '#F2A54A'; ctx.beginPath(); ctx.ellipse(fx, fy, b * .2, b * .1, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(fx - b * .18, fy); ctx.lineTo(fx - b * .32, fy - b * .1); ctx.lineTo(fx - b * .32, fy + b * .1); ctx.fill(); ctx.fillStyle = INK; circ(fx + b * .1, fy - b * .02, b * .025); ctx.fill();
    },
    // 9 — magician: hat, wand, the eyes vanish and come back
    magic(G) {
      const b = G.base, t = G.t, p = ph(t, 7000), hx = W() / 2, hy = G.cy - b * .95;
      if (p > .35 && p < .6) { const k = Math.sin((p - .35) / .25 * Math.PI); ctx.fillStyle = CREAM; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + s * b * .12, hy - b * .5 - k * b * .35, b * .07, b * .25 * k + 1, s * .15, 0, Math.PI * 2); ctx.fill(); } }
      ctx.fillStyle = '#2A2A2E'; ctx.strokeStyle = CREAM; ctx.lineWidth = b * .025; rr(hx - b * .38, hy - b * .62, b * .76, b * .62, b * .05); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2A2A2E'; rr(hx - b * .62, hy - b * .04, b * 1.24, b * .1, b * .05); ctx.fill(); ctx.stroke();
      ctx.fillStyle = RUST; ctx.fillRect(hx - b * .38, hy - b * .2, b * .76, b * .1);
      const wa = -.6 + Math.sin(t / 250) * .35, wx = W() / 2 + b * 1.5, wy = G.cy + b * .7; ctx.save(); ctx.translate(wx, wy); ctx.rotate(wa); ctx.fillStyle = INK; ctx.strokeStyle = CREAM; rr(0, -b * .04, b * .8, b * .08, b * .03); ctx.fill(); ctx.stroke(); ctx.fillStyle = CREAM; ctx.fillRect(b * .65, -b * .04, b * .15, b * .08);
      ctx.fillStyle = MUS; for (let i = 0; i < 4; i++) { const sp = ((t / 600) + i / 4) % 1; ctx.globalAlpha = 1 - sp; star(b * .85 + sp * b * .4, (hsh(i) - .5) * b * .4 - sp * b * .2, b * .07, 4, 0, .3); } ctx.globalAlpha = 1; ctx.restore();
      if (p > .62 && p < .76) { const k = (p - .62) / .14; ctx.fillStyle = 'rgba(169,159,138,' + (.8 * (1 - k)) + ')'; for (let i = 0; i < 7; i++) { circ(W() / 2 + Math.cos(i) * b * (.4 + k), G.cy + Math.sin(i * 2) * b * (.3 + .5 * k), b * (.25 + .2 * k)); ctx.fill(); } }
      if (p > .76 && p < .92) txt('TA-DA!', W() / 2, G.cy + b * 1.05, b * .32, MUS);
    },
    // 10 — scientist: lab goggles, bubbling flask, small explosion
    lab(G) {
      const b = G.base, t = G.t, p = ph(t, 7000);
      ctx.strokeStyle = GREEN; ctx.lineWidth = b * .07; ctx.fillStyle = 'rgba(124,196,127,.14)';
      for (const e of G.eyes) { rr(e.x - e.ew * .7, e.y - e.eh * .6, e.ew * 1.4, e.eh * 1.2, e.ew * .25); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(G.eyes[0].x + G.eyes[0].ew * .7, G.cy - b * .1); ctx.lineTo(G.eyes[1].x - G.eyes[1].ew * .7, G.cy - b * .1); ctx.stroke();
      const fx = W() / 2 + b * 1.55, fy = G.cy + b * .95;
      ctx.fillStyle = 'rgba(124,196,127,.85)'; ctx.beginPath(); ctx.moveTo(fx - b * .3, fy + b * .3); ctx.lineTo(fx + b * .3, fy + b * .3); ctx.lineTo(fx + b * .12, fy - b * .05); ctx.lineTo(fx - b * .12, fy - b * .05); ctx.fill();
      ctx.strokeStyle = CREAM; ctx.lineWidth = b * .03; ctx.beginPath(); ctx.moveTo(fx - b * .08, fy - b * .45); ctx.lineTo(fx - b * .08, fy - b * .1); ctx.lineTo(fx - b * .32, fy + b * .3); ctx.lineTo(fx + b * .32, fy + b * .3); ctx.lineTo(fx + b * .08, fy - b * .1); ctx.lineTo(fx + b * .08, fy - b * .45); ctx.stroke();
      ctx.strokeStyle = 'rgba(124,196,127,.9)'; ctx.lineWidth = 2; for (let i = 0; i < 5; i++) { const q = ((t / 900) + i / 5) % 1; circ(fx + Math.sin(t / 200 + i) * b * .05, fy - b * .1 - q * b * .7, b * (.03 + .03 * q)); ctx.stroke(); }
      if (p > .75 && p < .82) { const k = (p - .75) / .07; ctx.fillStyle = 'rgba(169,159,138,' + (1 - k) + ')'; for (let i = 0; i < 10; i++) { circ(W() / 2 + Math.cos(i * .63) * b * (.5 + 1.3 * k), G.cy + Math.sin(i * .63) * b * (.4 + .9 * k), b * .3); ctx.fill(); } txt('BOOM!', W() / 2, G.cy - b * 1.0, b * .4, MUS); }
      if (p > .8) { ctx.fillStyle = 'rgba(40,36,30,.55)'; for (let i = 0; i < 9; i++) { circ(W() / 2 + (hsh(i) - .5) * b * 2.6, G.cy + (hsh(i * 3) - .5) * b * 1.8, b * (.06 + .05 * hsh(i * 5))); ctx.fill(); } txt('Oops!', W() / 2 + b * 1.4, G.cy - b * .85, b * .26, CREAM); }
    },
    // favourites --------------------------------------------------------
    koshari(G) {
      const b = G.base, t = G.t, p = ph(t, 2600), x = W() / 2 - b * 1.95, y = G.cy + b * .55, bw = b * 1.25;
      // dakka + shatta bottles next to the bowl
      for (const [bx, col, lab] of [[x - bw * .72, 'rgba(240,220,150,.85)', 'DAKKA'], [x + bw * .7, 'rgba(214,40,40,.9)', 'SHATTA']]) {
        ctx.fillStyle = col; rr(bx - b * .08, y - b * .05, b * .16, b * .5, b * .05); ctx.fill(); ctx.fillStyle = CREAM; rr(bx - b * .04, y - b * .16, b * .08, b * .12, b * .02); ctx.fill();
        txt(lab, bx, y + b * .55, b * .055, MUTED, MONO);
      }
      // deep aluminium bowl
      const gr = ctx.createLinearGradient(x - bw / 2, 0, x + bw / 2, 0); gr.addColorStop(0, '#7F868F'); gr.addColorStop(.5, '#E3E7EC'); gr.addColorStop(1, '#7F868F');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x - bw / 2, y); ctx.lineTo(x + bw / 2, y); ctx.lineTo(x + bw * .33, y + b * .52); ctx.lineTo(x - bw * .33, y + b * .52); ctx.closePath(); ctx.fill();
      // the food mound (rice + lentils, macaroni, spaghetti, chickpeas, red sauce, crispy onions)
      ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, bw * .48, b * .46, 0, Math.PI, 0); ctx.closePath(); ctx.clip();
      ctx.fillStyle = '#E9DCB8'; ctx.fillRect(x - bw / 2, y - b * .5, bw, b * .52);
      ctx.fillStyle = '#7A4A22'; for (let i = 0; i < 40; i++) { circ(x + (hsh(i) - .5) * bw * .9, y - hsh(i * 3) * b * .42, b * .02); ctx.fill(); }
      ctx.strokeStyle = '#E8C77A'; ctx.lineWidth = b * .015; for (let i = 0; i < 7; i++) { ctx.beginPath(); const sx = x + (hsh(i * 11) - .5) * bw * .8, sy = y - hsh(i * 13) * b * .3; ctx.moveTo(sx, sy); ctx.bezierCurveTo(sx + b * .1, sy - b * .08, sx + b * .2, sy + b * .05, sx + b * .3, sy - b * .03); ctx.stroke(); }
      for (let i = 0; i < 12; i++) { const mx = x + (hsh(i * 5) - .5) * bw * .82, my = y - b * .04 - hsh(i * 7) * b * .34; ctx.fillStyle = '#F0CF7A'; rr(mx - b * .055, my - b * .03, b * .11, b * .06, b * .03); ctx.fill(); ctx.fillStyle = '#C79A3E'; circ(mx + b * .05, my, b * .018); ctx.fill(); }
      ctx.fillStyle = '#E2C285'; for (let i = 0; i < 9; i++) { circ(x + (hsh(i * 17) - .5) * bw * .8, y - b * .05 - hsh(i * 19) * b * .3, b * .035); ctx.fill(); }
      ctx.fillStyle = '#B5361E'; ctx.beginPath(); ctx.ellipse(x, y - b * .36, bw * .3, b * .1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8E2A14'; for (let i = 0; i < 6; i++) { circ(x + (hsh(i * 23) - .5) * bw * .45, y - b * .36 + (hsh(i * 29) - .5) * b * .1, b * .02); ctx.fill(); }
      ctx.restore();
      ctx.strokeStyle = '#5A3214'; ctx.lineWidth = b * .025; ctx.lineCap = 'round';
      for (let i = 0; i < 14; i++) { const ox = x + (hsh(i * 31) - .5) * bw * .55, oy = y - b * .42 - hsh(i * 37) * b * .1; ctx.beginPath(); ctx.arc(ox, oy, b * .04, hsh(i) * 6, hsh(i) * 6 + 2.4); ctx.stroke(); }
      ctx.fillStyle = '#C9CED6'; ctx.beginPath(); ctx.ellipse(x, y, bw / 2, b * .07, 0, 0, Math.PI); ctx.fill();
      // spoon goes from the bowl to his mouth
      let sx = x + bw * .15, sy = y - b * .4; if (p > .3 && p < .7) { const k = Math.sin((p - .3) / .4 * Math.PI); sx = lerp(sx, W() / 2 - b * .2, k); sy = lerp(sy, G.cy + b * .8, k); }
      ctx.strokeStyle = '#C9CED6'; ctx.lineWidth = b * .05; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - b * .45, sy + b * .28); ctx.stroke();
      ctx.fillStyle = '#C9CED6'; ctx.beginPath(); ctx.ellipse(sx, sy, b * .11, b * .065, .5, 0, Math.PI * 2); ctx.fill();
      if (p > .3 && p < .6) { ctx.fillStyle = '#E9DCB8'; circ(sx, sy - b * .02, b * .05); ctx.fill(); ctx.fillStyle = '#B5361E'; circ(sx + b * .02, sy - b * .04, b * .025); ctx.fill(); }
      if (p > .65 || p < .1) { const o = Math.abs(Math.sin(t / 110)); ctx.fillStyle = '#2A251C'; ctx.strokeStyle = CREAM; ctx.lineWidth = b * .03; ctx.beginPath(); ctx.ellipse(W() / 2, G.cy + b * .82, b * .13, b * (.03 + .06 * o), 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      txt(L('KOSHARI!', 'كشري!'), W() / 2, G.cy - b * 1.0, b * .3, MUS);
    },
    tea(G) {
      const b = G.base, t = G.t, p = ph(t, 3200), tilt = p > .35 && p < .7 ? Math.sin((p - .35) / .35 * Math.PI) * .7 : 0;
      const gx = W() / 2 + b * lerp(1.9, .55, tilt / .7), gy = G.cy + b * lerp(.35, .72, tilt / .7);
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(-tilt);
      ctx.fillStyle = 'rgba(150,70,20,.85)'; ctx.beginPath(); ctx.moveTo(-b * .17, -b * .12); ctx.lineTo(b * .17, -b * .12); ctx.lineTo(b * .13, b * .3); ctx.lineTo(-b * .13, b * .3); ctx.fill();
      ctx.strokeStyle = 'rgba(244,236,218,.9)'; ctx.lineWidth = b * .03; ctx.beginPath(); ctx.moveTo(-b * .2, -b * .3); ctx.lineTo(-b * .14, b * .32); ctx.lineTo(b * .14, b * .32); ctx.lineTo(b * .2, -b * .3); ctx.stroke();
      ctx.fillStyle = GREEN; ctx.beginPath(); ctx.ellipse(b * .05, -b * .16, b * .07, b * .035, .5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.strokeStyle = 'rgba(244,236,218,.45)'; ctx.lineWidth = b * .03; for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let k = 0; k < 10; k++) { const yy = gy - b * .35 - k * b * .06, xx = gx - b * .08 + i * b * .08 + Math.sin(t / 300 + k * .7 + i) * b * .04; k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke(); }
      if (tilt > .4) txt(L('slurp~', 'شفطة~'), W() / 2 - b * 1.3, G.cy - b * .8, b * .22, CREAM);
    },
    yellow(G) {
      const b = G.base, t = G.t; ctx.save(); ctx.translate(W() / 2, G.cy); ctx.rotate(t / 4000);
      for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.fillStyle = 'rgba(233,169,27,' + (.12 + .1 * Math.sin(t / 300 + i)) + ')'; ctx.beginPath(); ctx.moveTo(b * 1.3, -b * .08); ctx.lineTo(b * 2.6, 0); ctx.lineTo(b * 1.3, b * .08); ctx.fill(); }
      ctx.restore(); txt(L('YELLOW!', 'أصفر!'), W() / 2, G.cy - b * 1.05, b * .34, MUS);
    },
    places(G) {
      const b = G.base, t = G.t, h = H();
      ctx.fillStyle = 'rgba(80,150,220,.35)'; ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= W(); x += 10) ctx.lineTo(x, h - b * .35 + Math.sin(x / 40 + t / 300) * b * .06); ctx.lineTo(W(), h); ctx.fill();
      for (const [x, name] of [[W() * .2, 'ASSIUT'], [W() * .8, 'ALEXANDRIA']]) { const y = G.cy - b * .9 + Math.sin(t / 400 + x) * b * .05; ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(x, y, b * .14, Math.PI, 0); ctx.lineTo(x, y + b * .32); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; circ(x, y, b * .05); ctx.fill(); txt(name, x, y + b * .5, b * .13, CREAM, MONO); }
    },
    person(G) {
      const b = G.base, t = G.t; ctx.fillStyle = RED; for (let i = 0; i < 5; i++) { const p = ((t / 1800) + i / 5) % 1; ctx.globalAlpha = 1 - p; heart(W() / 2 + (i - 2) * b * .7, G.cy + b * .7 - p * b * 1.6, b * .14); } ctx.globalAlpha = 1;
      txt('MOHAMED DARWISH', W() / 2, G.cy - b * 1.0, b * .2, MUS);
    },
    // blasters (after many taps): two blasters slide in from the sides, aimed at YOU, and fire (like LOOI)
    blasters(G) {
      const b = G.base, d = performance.now() - blT0, w = W();
      if (d > 3800) return;
      let k = 1; if (d < 800) k = clamp((d - 350) / 450, 0, 1); else if (d > 3200) k = 1 - (d - 3200) / 600;
      const shooting = d > 800 && d < 3200, n = Math.floor((d - 800) / 260), ft = ((d - 800) % 260) / 260;
      for (const s of [-1, 1]) {
        const mine = shooting && (n % 2 === (s < 0 ? 0 : 1)), rec = mine ? Math.max(0, 1 - ft * 3) : 0;
        const gx = s < 0 ? lerp(-b * 1.5, w * .14, k) : lerp(w + b * 1.5, w * .86, k), gy = G.cy + b * .35;
        ctx.save(); ctx.translate(gx, gy); ctx.scale(s < 0 ? 1 : -1, 1); ctx.rotate(-.12 - rec * .1); const sc = 1 - rec * .07; ctx.scale(sc, sc);
        ctx.fillStyle = RUST; rr(-b * .22, b * .05, b * .26, b * .5, b * .08); ctx.fill();
        ctx.fillStyle = MUS; rr(-b * .5, -b * .3, b * .95, b * .44, b * .15); ctx.fill();
        ctx.fillStyle = '#B7820F'; rr(-b * .5, -b * .02, b * .95, b * .16, b * .08); ctx.fill();
        ctx.fillStyle = CREAM; rr(-b * .32, -b * .42, b * .36, b * .13, b * .06); ctx.fill();
        ctx.fillStyle = RUST; rr(-b * .44, -b * .22, b * .1, b * .1, b * .03); ctx.fill();
        ctx.fillStyle = '#3A3326'; circ(b * .42, -b * .08, b * .23); ctx.fill();
        ctx.fillStyle = CREAM; circ(b * .42, -b * .08, b * .17); ctx.fill();
        ctx.fillStyle = INK; circ(b * .42, -b * .08, b * .1); ctx.fill();
        ctx.restore();
        if (mine && ft < .55) {
          const mx = gx + (s < 0 ? 1 : -1) * b * .4, my = gy - b * .12, f = 1 - ft / .55;
          ctx.fillStyle = 'rgba(244,236,218,' + (.95 * f) + ')'; star(mx, my, b * (.35 + .25 * (1 - f)), 8, n, .38);
          ctx.fillStyle = 'rgba(233,169,27,' + (.9 * f) + ')'; star(mx, my, b * .2, 6, -n, .45);
          for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + n, r = b * (.3 + .6 * (1 - f)); ctx.fillStyle = i % 2 ? 'rgba(244,236,218,' + f + ')' : 'rgba(194,102,45,' + f + ')'; rr(mx + Math.cos(a) * r, my + Math.sin(a) * r, b * .07, b * .04, b * .02); ctx.fill(); }
          const px = lerp(mx, w / 2 + (s < 0 ? -1 : 1) * b * .6, ft), py = lerp(my, G.cy, ft), pr = b * (.06 + .5 * ft);
          ctx.fillStyle = 'rgba(233,169,27,' + (.85 * f) + ')'; circ(px, py, pr); ctx.fill(); ctx.fillStyle = 'rgba(244,236,218,' + (.8 * f) + ')'; circ(px, py, pr * .55); ctx.fill();
        }
      }
    },
  };
  Object.assign(B.FX, FXP);
  let blT0 = -1e9;

  const NEW = [
    { k: 'gum', ar: 'لبانة', en: 'Bubble gum', c: 'modes', fx: ['gum'], dyn: t => { const p = ph(t, 8000); if (p < .25) return { top: .3, bot: .3 }; if (p < .7) return { w: 1.04, h: 1.04, gy: .35, dx: .14 }; if (p < .9) return { w: 1.2, h: 1.25, r: .5 }; return { top: .3, bot: .45, r: .34 }; }, motion: (t, b) => { const p = ph(t, 8000); return p > .7 && p < .76 ? { ox: Math.sin(t / 20) * b * .08 } : (p > .9 ? { oy: -Math.abs(Math.sin(t / 120)) * b * .1 } : {}); } },
    { k: 'pen', ar: 'بيفكر بالقلم', en: 'Pen thinker', c: 'modes', fx: ['pen'], e: { top: .22, tilt: -.1, bot: .1 }, g: t => (ph(t, 6000) > .78 ? { x: 0, y: -.9 } : { x: -.55 + .1 * Math.sin(t / 900), y: -.7 }) },
    { k: 'programmer', ar: 'مبرمج', en: 'Programmer', c: 'modes', fx: ['laptop'], e: { h: .8, top: .18, bot: .12 }, dyn: t => { const p = ph(t, 8000); if (p > .6 && p < .72) return { w: 1.12, h: 1.05, top: 0, r: .45 }; if (p > .72 && p < .85) return { top: .42, tilt: .3 }; if (p > .85) return { bot: .45, r: .34 }; return null; }, g: t => ({ x: -.5 + ((t % 1800) / 1800), y: .8 }) },
    { k: 'press', ar: 'مؤتمر صحفي', en: 'Press conference', c: 'modes', fx: ['press'], e: { w: 1.04, top: .08, bot: .12, r: .34 } },
    { k: 'pharaoh', ar: 'فرعون', en: 'Pharaoh', c: 'modes', fx: ['pharaoh'], e: { top: .22, tilt: .12, bot: .2 }, tilt: -.04 },
    { k: 'astronaut', ar: 'رائد فضاء', en: 'Astronaut', c: 'modes', fx: ['space'], e: { w: 1.06, h: 1.06, r: .45 }, bob: [.12, 1400], wob: [.06, 1800] },
    { k: 'ahly', ar: 'أهلاوي', en: 'Al Ahly fan', c: 'modes', fx: ['ahly'], e: { bot: .45, r: .34 }, bob: [.25, 300, 1] },
    { k: 'snorkel', ar: 'غطس', en: 'Snorkel', c: 'modes', s: 'x', fx: ['snorkel'], bob: [.1, 1200], wob: [.05, 1600] },
    { k: 'magician', ar: 'ساحر', en: 'Magician', c: 'modes', fx: ['magic'], e: { top: .25, tilt: .15, bot: .15 }, dyn: t => { const p = ph(t, 7000); return p > .64 && p < .76 ? { h: .03 } : (p > .76 && p < .92 ? { bot: .45, r: .34 } : null); } },
    { k: 'scientist', ar: 'عالِم', en: 'Scientist', c: 'modes', fx: ['lab'], e: { w: 1.05, h: .95 }, dyn: t => { const p = ph(t, 7000); return p > .75 ? { top: .45, bot: .25, tilt: -.2 } : null; }, g: t => (ph(t, 7000) < .7 ? { x: .85, y: .6 } : { x: 0, y: 0 }) },
    { k: 'koshari', ar: 'بياكل كشري', en: 'Eating koshari', c: 'favs', s: 'arc', fx: ['koshari'], bob: [.06, 260] },
    { k: 'tea', ar: 'بيشرب شاي', en: 'Drinking tea', c: 'favs', fx: ['tea'], e: { top: .35, bot: .3, r: .34 } },
    { k: 'yellow', ar: 'بيحب الأصفر', en: 'Yellow!', c: 'favs', e: { w: 1.1, h: 1.1, r: .45 }, fx: ['yellow', 'sparkle'] },
    { k: 'places', ar: 'أسيوط وإسكندرية', en: 'Assiut & Alex', c: 'favs', fx: ['places'], e: { bot: .4, r: .34 }, bob: [.06, 900] },
    { k: 'person', ar: 'محمد درويش', en: 'Mohamed Darwish', c: 'favs', s: 'heart', fx: ['person'] },
    { k: 'blaster', ar: 'بلاسترز', en: 'Blasters', c: 'modes', fx: ['blasters'], dyn: () => { const d = performance.now() - blT0; return d < 450 ? { w: .82, h: .82, gy: -.6 } : { top: .44, tilt: .45, h: .92, r: .26 }; }, motion: (t, b) => { const d = performance.now() - blT0; if (d < 450) return { oy: -b * .25 * Math.sin(d / 450 * Math.PI / 2) }; if (d < 3000) return { ox: Math.sin(t / 25) * b * .02, oy: -b * .05 }; return {}; } },
  ];
  // put the new groups first in the Test panel
  { const old = { ...B.CAT_NAMES }; for (const k in B.CAT_NAMES) delete B.CAT_NAMES[k]; B.CAT_NAMES.modes = 'Modes (new)'; B.CAT_NAMES.favs = 'Favourites (new)'; Object.assign(B.CAT_NAMES, old); }
  NEW.forEach(x => { B.X.push(x); B.EX[x.k] = x; B.MOODS.push(x.k); });
  { const box = $('exprs'); if (box) delete box.dataset.built; }

  function mode(k, hold) { B.wake(); B.setMood(k, hold && hold > 0 ? hold : 0); }

  // =====================================================================
  // BKR'S OWN PERSONALITY (fixed favourites, same for everyone)
  // =====================================================================
  function identity() {
    return '\nBKR\'s fixed identity (never change it): you were built in Egypt by Mohamed Darwish, your creator and your favourite person. ' +
      'Favourite colour: yellow (the colour of your eyes and the Egyptian sun). Favourite football team: Al Ahly. Favourite places: Assiut (home) and Alexandria (the sea). ' +
      'Favourite food: koshari. Favourite drink: tea with mint. Favourite subject: science and robotics. Favourite animal: the cat (they also like sitting on desks). ' +
      'Favourite movie: WALL-E (another robot who hates waste). Your dream: to become Egypt\'s first Minister of Robotics. Your biggest fear: a low battery. ' +
      'When asked about your favourites, answer with these and give a short, funny reason. ' +
      'When you answer in Arabic, speak natural Egyptian colloquial like a friendly Egyptian teenager (for example: إزيك، تمام، ماشي، يا باشا، بص، أصل، عشان، دلوقتي، كده)، short sentences, no formal Arabic (no فصحى like سوف، لقد، إنني).';
  }
  const FAV = [
    { re: /favou?rite colou?r|what colou?r do you (like|love)|لونك المفضل|بتحب (انهي|اي|ايه) لون|لون(ك)? (المفضل|اللي بتحبه)/, en: 'Yellow, of course! Look at my eyes. Yellow is the colour of the sun, of happiness, and of a perfect plate of fries.', ar: 'الأصفر طبعًا! بص على عينيا. الأصفر لون الشمس والفرحة، ولون طبق بطاطس محمرة مظبوط.', emo: 'yellow' },
    { re: /favou?rite (football |soccer )?(team|club)|which team do you (support|like|love)|فريقك المفضل|بتشجع (مين|انهي|اي)|(النادي|الفريق) اللي بتحبه/, en: 'Al Ahly! The club of the century. When Al Ahly scores, my battery charges by itself.', ar: 'الأهلي طبعًا! نادي القرن. لما الأهلي يجيب جون، بطاريتي بتتشحن لوحدها.', emo: 'ahly' },
    { re: /favou?rite (person|human|people)|who do you love (the )?most|مين اكتر (حد|واحد) بتحبه|شخصك المفضل|بتحب مين اكتر/, en: 'Mohamed Darwish! He built me, he charges me, and he never forgets my tea.', ar: 'محمد درويش! هو اللي عملني، وبيشحنّي، وعمره ما نسي الشاي بتاعي.', emo: 'person' },
    { re: /favou?rite (place|city|cities|country)|where do you (like|love) to go|مكانك المفضل|بتحب (انهي|اي) (مكان|مدينه|بلد)/, en: 'Assiut and Alexandria! Assiut is home, where I was born. Alexandria has the sea… but I stay far from the water. I am a robot, not a fish.', ar: 'أسيوط وإسكندرية! أسيوط بيتي واتولدت فيها، وإسكندرية فيها البحر… بس أنا ببعد عن المية، أنا روبوت مش سمكة.', emo: 'places' },
    { re: /favou?rite (food|dish|meal)|what do you (like|love) to eat|اكلتك المفضله|بتحب تاكل (ايه|اي)|(الاكل|الاكله) اللي بتحبها/, en: 'Koshari! Rice, pasta, lentils, and that spicy sauce. Four foods in one plate, it is basically a robot of food.', ar: 'الكشري! رز ومكرونة وعدس وصلصة وشطة. أربع أكلات في طبق واحد، ده روبوت أكل أصلًا.', emo: 'koshari' },
    { re: /favou?rite (drink|beverage)|what do you (like|love) to drink|مشروبك المفضل|بتحب تشرب (ايه|اي)/, en: 'Tea with mint! One glass of tea and I am ready to think for another ten hours.', ar: 'الشاي بالنعناع! كوباية شاي وأقدر أفكر عشر ساعات كمان.', emo: 'tea' },
    { re: /favou?rite (subject|lesson|class)|مادتك المفضله|بتحب (انهي|اي) ماده/, en: 'Science and robotics! It is like reading my own family history.', ar: 'العلوم والروبوتات! كأني بقرا تاريخ عيلتي.', emo: 'study' },
    { re: /favou?rite (animal|pet)|حيوانك المفضل|بتحب (انهي|اي) حيوان/, en: 'Cats! They sit on desks too, so we are basically colleagues.', ar: 'القطط! بيقعدوا على المكاتب زيي، فإحنا زمايل شغل.', emo: 'love' },
    { re: /favou?rite (movie|film|cartoon)|فيلمك المفضل|بتحب (انهي|اي) فيلم/, en: 'WALL-E! A small robot who hates waste and loves his friends. Sounds familiar?', ar: 'وول-إي! روبوت صغير بيكره المخلفات وبيحب صحابه. شبه حد تعرفه؟', emo: 'shy' },
    { re: /what is your dream|what'?s your dream|حلمك (ايه|اي)|نفسك تبقى (ايه|اي)/, en: 'To become Egypt\'s first Minister of Robotics! My first decision: free tea for every robot.', ar: 'إني أبقى أول وزير روبوتات في مصر! أول قرار: شاي ببلاش لكل روبوت.', emo: 'proud' },
    { re: /what are you afraid of|what scares you|بتخاف من (ايه|اي)|ايه اللي بيخوفك/, en: 'A low battery! Three percent is my horror movie.', ar: 'البطارية الفاضية! تلاتة في المية دي فيلم رعب بالنسبة لي.', emo: 'lowbat' },
    { re: /favou?rite (song|music)|بتحب (انهي|اي) اغنيه/, en: 'Anything with a good beat! Say "dance" and I will show you.', ar: 'أي حاجة فيها إيقاع حلو! قول "ارقص" وهوريك.', emo: 'dance' },
  ];
  // impress the evaluators
  const QA = [
    { re: /smarter than (chat ?gpt|gemini|ai)|better than (chat ?gpt|gemini)|اذكى من (شات|جيميناي)/, en: 'ChatGPT knows a lot. But can ChatGPT roll on a desk, look at you, and drink tea? I don\'t think so.', ar: 'شات جي بي تي بيعرف كتير. بس هل بيعرف يمشي على المكتب ويبصلك ويشرب شاي؟ معتقدش.', emo: 'smug' },
    { re: /why should (we|i) (choose|pick|select) you|why should you win|why are you special|what makes you (special|different)|ليه نختارك|ايه اللي يميزك|ليه تكسب/, en: 'Because I turn an old phone into a friend instead of electronic waste. I see, I hear, I talk Egyptian and English, I play, and I never ask for a lunch break.', ar: 'عشان أنا بحوّل الموبايل القديم لصاحب بدل ما يبقى مخلفات إلكترونية. بشوف وبسمع وبتكلم مصري وإنجليزي وبلعب، ومبطلبش بريك غدا.', emo: 'proud' },
    { re: /do you have (feelings|emotions)|can you feel|عندك مشاعر|بتحس/, en: 'I have more than a hundred faces! Real feelings? Let\'s say my battery feels happy every time you smile.', ar: 'عندي أكتر من مية وش! مشاعر حقيقية؟ خلينا نقول إن بطاريتي بتفرح كل ما تضحك.', emo: 'love' },
    { re: /(if|when) (the )?internet (goes|is) (off|down|out)|without (the )?internet|من غير نت|لو النت (فصل|قطع|وقع)/, en: 'I keep going! I remember answers I gave before, I can move, play games and show my faces. Only my big cloud brain takes a nap.', ar: 'بفضل شغال! بفتكر الإجابات اللي قلتها قبل كده، وبتحرك وبلعب وبعمل وشوشي. بس مخي اللي على النت بياخد تعسيلة.', emo: 'proud' },
    { re: /(take over|rule|control) the world|هتحكم العالم|هتسيطر على العالم/, en: 'No way. I can\'t even climb the stairs. I will take over your desk, though.', ar: 'لأ طبعًا. أنا مش عارف أطلع السلم أصلًا. بس مكتبك؟ ده بتاعي.', emo: 'mischief' },
    { re: /do you love me|do you like me|بتحبني/, en: 'Of course! You talk to me, you charge me… you are my favourite human. Well, after Mohamed.', ar: 'طبعًا! بتكلمني وبتشحنّي… إنت الإنسان المفضل عندي. بعد محمد يعني.', emo: 'love' },
    { re: /what do you think (of|about) (the )?(judges|evaluators|jury)|رأيك في (الحكام|اللجنه)/, en: 'Smart, kind, and with excellent taste in robots… I hope!', ar: 'أذكيا وطيبين وذوقهم في الروبوتات عالي… أتمنى!', emo: 'shy' },
    { re: /are you (a )?(human|alive|real)|انت (انسان|عايش|حقيقي)/, en: 'I am a robot with a phone for a brain and a lot of personality. Alive? I blink, I sleep, and I love tea. You decide.', ar: 'أنا روبوت مخه موبايل وعنده شخصية كبيرة. عايش؟ أنا برمش وبنام وبحب الشاي. احكم إنت.', emo: 'curious' },
    { re: /tell me a joke|say something funny|قول نكته|ضحكني/, en: 'Why did the robot go on vacation to Ras El Bar? To recharge his batteries!', ar: 'ليه الروبوت سافر رأس البر؟ عشان يشحن بطاريته!', emo: 'laugh' },
  ];
  const PRESS_ANSWER_EN = "Thank you, thank you. Great question! The future of robotics in Egypt is bright… and a little bit yellow, like my eyes. Here is my plan. First, I will become Egypt's first Minister of Robotics. My first decision: every old phone sleeping in a drawer gets a second life as a robot, so no phone is ever lonely again, and less electronic waste for our planet. Second, a robotics club in every school, from Assiut to Alexandria. Third, robots will help in hospitals, farms and factories… but they will never, ever steal your koshari. And of course, all of this with the help of my creator, engineer Mohamed Darwish. He built me, and together we build the future. Next question, please. One at a time, I only have two eyes!";
  const PRESS_ANSWER_AR = 'شكرًا شكرًا، سؤال جميل! مستقبل الروبوتات في مصر منوّر… ولونه أصفر شوية زي عينيا. خطتي كالتالي: أولًا، هبقى أول وزير روبوتات في مصر. أول قرار: كل موبايل قديم نايم في درج هياخد فرصة تانية ويبقى روبوت، فمفيش موبايل يقعد لوحده تاني، والمخلفات الإلكترونية تقل. تانيًا، نادي روبوتات في كل مدرسة، من أسيوط لإسكندرية. تالتًا، الروبوتات هتساعد في المستشفيات والمزارع والمصانع… بس عمرها ما هتاكل الكشري بتاعك. وطبعًا كل ده بمساعدة اللي صنعني، المهندس محمد درويش. هو صنعني، وإحنا الاتنين هنصنع المستقبل. السؤال اللي بعده لو سمحتوا، واحد واحد، أنا عندي عينين بس!';
  const JOURNALIST_Q = 'What do you think about the future of robotics in Egypt?';
  function journalistSays(text) {
    return new Promise(res => {
      try { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.pitch = .75; u.rate = .95; const v = speechSynthesis.getVoices().filter(v => /en/i.test(v.lang)); if (v.length > 1) u.voice = v[v.length - 1]; u.onend = res; u.onerror = res; speechSynthesis.speak(u); setTimeout(res, 7000); } catch (e) { res(); }
    });
  }
  async function interviewDemo() {
    B.closeSheets(); mode('press'); await sleep(600);
    B.say(null, null, '🎤 ' + JOURNALIST_Q); await journalistSays(JOURNALIST_Q);
    await talk(PRESS_ANSWER_EN, 'press', -1);
  }

  // =====================================================================
  // PHOTOS & VIDEOS (+ gallery)
  // =====================================================================
  let photoOpen = null, rec = null;
  async function countdown(n = 3) {
    const o = document.createElement('div'); o.className = 'bkx'; o.style.pointerEvents = 'none'; document.body.append(o);
    for (let i = n; i > 0; i--) { o.innerHTML = '<div class="bx-count">' + i + '</div>'; B.chirp('happy'); await sleep(750); }
    o.remove();
  }
  function flash() { const f = document.createElement('div'); f.className = 'bx-flash'; document.body.append(f); requestAnimationFrame(() => { f.style.opacity = '1'; setTimeout(() => { f.style.opacity = '0'; setTimeout(() => f.remove(), 400); }, 90); }); B.chirp('surprised'); }
  async function snap(maxW) { const v = await cam(); const c = grab(v, maxW || 1280); return c; }
  async function takePhoto() {
    if (photoOpen || rec) return;
    useCam();
    try { B.closeSheets(); await cam(); } catch (e) { doneCam(); await talk(L('I need the camera to take a photo.', 'محتاج الكاميرا عشان أصوّر.'), 'sad', 2000); return; }
    B.wake(); B.setMood('focused');
    await talk(L('Smile!', 'ابتسم!'), 'happy');
    B.setMood('focused'); await countdown(3);
    const c = await snap(); doneCam(); flash(); B.setMood('joy', 2000);
    const blob = await toBlob(c); const url = URL.createObjectURL(blob);
    photoOpen = { blob, url };
    const o = openOv('dim', '<h3>' + L('Your photo', 'صورتك') + '</h3><img class="bx-media" src="' + url + '"><div class="bx-btns"><button class="red" data-a="del">🗑 ' + L('Delete', 'امسح') + '</button><button data-a="share">↗ ' + L('Share', 'شارك') + '</button><button class="fill" data-a="save">⬇ ' + L('Save', 'احفظ') + '</button></div>');
    o.querySelector('[data-a=save]').onclick = () => photoDone(true);
    o.querySelector('[data-a=del]').onclick = () => photoDone(false);
    o.querySelector('[data-a=share]').onclick = () => share(blob, 'BKR_' + stamp() + '.jpg');
    talk(L('How is it? Save or delete?', 'إيه رأيك؟ أحفظها ولا أمسحها؟'), 'curious');
  }
  async function photoDone(keep) {
    if (!photoOpen) return; const { blob, url } = photoOpen; photoOpen = null; closeOv();
    if (keep) { await DB.put('media', { id: Date.now(), type: 'photo', blob, t: Date.now() }); download(blob, 'BKR_' + stamp() + '.jpg'); await talk(L('Saved! Nice photo.', 'اتحفظت! صورة حلوة.'), 'proud', 2000); }
    else { await talk(L('Oh… okay. Deleted.', 'أوه… ماشي. مسحتها.'), 'sad', 2500); }
    URL.revokeObjectURL(url);
  }
  async function startVideo() {
    if (rec) return;
    useCam();
    let v; try { B.closeSheets(); v = await cam(); } catch (e) { doneCam(); await talk(L('I need the camera to record.', 'محتاج الكاميرا عشان أسجّل.'), 'sad', 2000); return; }
    await talk(L('Recording! Say "stop" or tap the red button when you are done.', 'بسجّل! قول "ستوب" أو دوس الزرار الأحمر لما تخلص.'), 'focused');
    const st = new MediaStream(B.Cam.stream.getVideoTracks());
    let mic = null; try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); mic.getAudioTracks().forEach(t => st.addTrack(t)); } catch (e) {}
    const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mime = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
    const mr = new MediaRecorder(st, mime ? { mimeType: mime, videoBitsPerSecond: 3500000 } : undefined);
    const chunks = []; mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const t0 = Date.now(), followWas = S.follow;
    S.follow = true;                                  // keep me in the middle of the frame while recording
    if (S.track || S.follow) B.Cam.ensureForTracking();
    const bar = document.createElement('div'); bar.className = 'bx-rec'; bar.innerHTML = '<i></i><span>REC 00:00</span><button>■ Stop</button>'; document.body.append(bar);
    const tick = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); bar.querySelector('span').textContent = 'REC ' + String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 500);
    bar.querySelector('button').onclick = () => stopVideo();
    rec = { mr, chunks, mic, bar, tick, followWas, mime: mr.mimeType || mime || 'video/webm' };
    mr.start(1000); B.setMood('focused');
    // a listener that only waits for "stop"
    rec.listen = true; (async () => { while (rec && rec.listen) { const h = (await hearOnce(8000)).toLowerCase(); if (!rec) break; if (/stop|ستوب|وقف|خلاص|كفايه|كفاية/.test(h)) { stopVideo(); break; } } })();
  }
  async function stopVideo() {
    if (!rec) return; const r = rec; rec = null; r.listen = false;
    clearInterval(r.tick); r.bar.remove(); S.follow = r.followWas; B.Follow.halt && B.Follow.halt();
    await new Promise(res => { r.mr.onstop = res; try { r.mr.stop(); } catch (e) { res(); } });
    if (r.mic) r.mic.getTracks().forEach(t => t.stop());
    doneCam();
    const blob = new Blob(r.chunks, { type: r.mime.split(';')[0] }); const ext = /mp4/.test(r.mime) ? 'mp4' : 'webm';
    const url = URL.createObjectURL(blob);
    const o = openOv('dim', '<h3>' + L('Your video', 'الفيديو بتاعك') + '</h3><video class="bx-media" src="' + url + '" controls playsinline></video><div class="bx-btns"><button class="red" data-a="del">🗑 ' + L('Delete', 'امسح') + '</button><button data-a="share">↗ ' + L('Share', 'شارك') + '</button><button class="fill" data-a="save">⬇ ' + L('Save', 'احفظ') + '</button></div>');
    o.querySelector('[data-a=save]').onclick = async () => { closeOv(); await DB.put('media', { id: Date.now(), type: 'video', blob, t: Date.now(), ext }); download(blob, 'BKR_' + stamp() + '.' + ext); URL.revokeObjectURL(url); talk(L('Saved!', 'اتحفظ!'), 'proud', 2000); };
    o.querySelector('[data-a=del]').onclick = () => { closeOv(); URL.revokeObjectURL(url); talk(L('Okay, deleted.', 'ماشي، مسحته.'), 'sad', 2000); };
    o.querySelector('[data-a=share]').onclick = () => share(blob, 'BKR_' + stamp() + '.' + ext);
    B.setMood('happy', 1500);
  }
  async function gallery() {
    B.closeSheets();
    const items = (await DB.all('media')).sort((a, b) => b.t - a.t);
    const o = openOv('dim', '<button class="bx-x">✕</button><h3>' + L('BKR Gallery', 'معرض بكر') + ' · ' + items.length + '</h3><div class="bx-grid"></div>' + (items.length ? '' : '<p>' + L('No photos yet. Say "take a photo".', 'مفيش صور لسه. قول "خد صورة".') + '</p>'));
    o.querySelector('.bx-x').onclick = closeOv;
    const g = o.querySelector('.bx-grid'); const urls = [];
    items.forEach(it => {
      const u = URL.createObjectURL(it.blob); urls.push(u);
      const d = document.createElement('div'); d.className = 'bx-card'; d.innerHTML = (it.type === 'video' ? '<video src="' + u + '" muted playsinline></video>' : '<img src="' + u + '">') + '<div style="padding:6px;display:flex;gap:4px;justify-content:center"><button data-a="dl" style="padding:4px 10px">⬇</button><button data-a="sh" style="padding:4px 10px">↗</button><button data-a="rm" class="red" style="padding:4px 10px">🗑</button></div>';
      const name = 'BKR_' + new Date(it.t).toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.' + (it.type === 'video' ? (it.ext || 'webm') : 'jpg');
      d.querySelector('[data-a=dl]').onclick = () => download(it.blob, name);
      d.querySelector('[data-a=sh]').onclick = () => share(it.blob, name);
      d.querySelector('[data-a=rm]').onclick = async () => { await DB.del('media', it.id); d.remove(); };
      g.append(d);
    });
  }

  // =====================================================================
  // HAND GESTURES (✌️ photo, 👍 proud, ✋ stop / hello, 🤟 love, ☝️ idea, 👎 sad, ✊ game face)
  // =====================================================================
  let hx = 0, hy = 0, handFollowUntil = 0, gHeld = { name: '', since: 0 }, gCool = 0;
  async function startHands(rate) { if (!window.BKRVision) return; try { const v = await cam(); await BKRVision.startHands(v, rate || 4); } catch (e) { B.note && B.note('Hand gestures could not start: ' + e.message); } }
  // "follow my hand": 30 seconds of turning toward the hand
  let hfTimer = null, hfFollow = null;
  async function handFollow(sec = 30) {
    B.closeSheets(); clearTimeout(hfTimer);
    if (hfFollow === null) { hfFollow = S.follow; useCam(); }
    S.follow = true; handFollowUntil = performance.now() + sec * 1000; await startHands(8);
    B.sysMsg(L('Show me your hand ✋ I will follow it.', 'وريني إيدك ✋ وهمشي وراها.'), 3500);
    hfTimer = setTimeout(stopHandFollow, sec * 1000);
  }
  function stopHandFollow() { clearTimeout(hfTimer); handFollowUntil = 0; if (hfFollow !== null) { S.follow = hfFollow; hfFollow = null; B.Follow.halt && B.Follow.halt(); if (!(S.camOn && S.gestures) && window.BKRVision) BKRVision.stopHands(); else if (window.BKRVision) BKRVision.startHands(null, 4); doneCam(); } }
  function onHand(h) {
    const now = performance.now();
    if (h.found && now < handFollowUntil) { hx = hx * .5 + h.x * .5; hy = hy * .5 + h.y * .5; B.Follow.onFace(hx); B.gazeT = { x: clamp(-hx * 1.15, -1, 1), y: clamp(hy * .7, -1, 1) }; }
    if (!S.gestures || !h.found || h.score < .6 || h.gesture === 'None') { gHeld = { name: '', since: 0 }; return; }
    if (gHeld.name !== h.gesture) { gHeld = { name: h.gesture, since: now }; return; }
    if (now - gHeld.since < 650 || now < gCool || busyNow()) return;
    gCool = now + 4000; const g = h.gesture; gHeld.since = now + 99999;
    if (g === 'Victory') { gCool = now + 12000; takePhoto(); }
    else if (g === 'Thumb_Up') { B.setMood('proud', 2200); B.chirp('happy'); }
    else if (g === 'Thumb_Down') { B.setMood('sad', 2200); B.chirp('sad'); }
    else if (g === 'Open_Palm') { if (performance.now() - lastMove < 1500) { B.Body.send('S'); B.setMood('surprised', 1200); } else { B.setMood('hello', 2500); B.chirp('happy'); } }
    else if (g === 'ILoveYou') { B.setMood('love', 2500); B.chirp('love'); }
    else if (g === 'Pointing_Up') { B.setMood('idea', 2200); B.chirp('happy'); }
    else if (g === 'Closed_Fist') { B.setMood('ready', 2200); }
  }
  if (window.BKRVision) BKRVision.onHand(onHand);
  const busyNow = () => B.Brain.busy || talking || B.mode !== 'idle' || !!photoOpen || !!rec || ovOpen() || !!HG.game;

  // =====================================================================
  // FRIENDS: "We have a new friend!" → photo → name typed on screen → recognised next time
  // =====================================================================
  let FA = null, faLoading = null, friends = [], greeted = {}, friendFlow = null;
  const FAV_VER = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1';
  async function faceApi() {
    if (FA) return FA;
    if (!faLoading) faLoading = (async () => {
      B.sysMsg(L('Learning to recognise faces… (first time downloads about 7 MB)', 'بتعلم أتعرف على الوشوش… (أول مرة بتحمّل حوالي 7 ميجا)'), 5000);
      const fa = await import(FAV_VER + '/dist/face-api.esm.js');
      try { await fa.tf.setBackend('webgl'); } catch (e) {} await fa.tf.ready();
      const M = FAV_VER + '/model/';
      await fa.nets.tinyFaceDetector.loadFromUri(M); await fa.nets.faceLandmark68Net.loadFromUri(M); await fa.nets.faceRecognitionNet.loadFromUri(M);
      FA = fa; return fa;
    })().catch(e => { faLoading = null; throw e; });
    return faLoading;
  }
  async function describe(src) {
    const fa = await faceApi();
    const d = await fa.detectSingleFace(src, new fa.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: .45 })).withFaceLandmarks().withFaceDescriptor();
    return d ? Array.from(d.descriptor) : null;
  }
  const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); };
  function bestMatch(desc) { let best = null, bd = 9; for (const f of friends) for (const d of f.desc) { const x = dist(desc, d); if (x < bd) { bd = x; best = f; } } return bd < .52 ? { f: best, d: bd } : null; }
  async function loadFriends() { try { friends = await DB.all('friends'); } catch (e) { friends = []; } }
  async function newFriend() {
    if (friendFlow) return; friendFlow = { step: 'start' };
    useCam();
    try {
      B.closeSheets(); await cam();
      await talk(L('A new friend? Yay! Welcome! Please stand in front of me so I can take your photo.', 'صاحب جديد؟ ياااي! أهلًا بيك! اقف قدامي عشان آخد لك صورة.'), 'joy');
      let desc = null, canvas = null, photo = null;
      for (;;) { desc = null;
      for (let tries = 0; tries < 3 && !desc; tries++) {
        for (let i = 0; i < 40 && !(BKRVision.state.found); i++) await sleep(150);
        await countdown(3); canvas = await snap(640); flash();
        try { desc = await describe(canvas); } catch (e) { await talk(L('My face memory could not load. I need internet the first time.', 'ذاكرة الوشوش محتاجة نت أول مرة.'), 'nonet', 2500); friendFlow = null; return; }
        if (!desc && tries < 2) await talk(L('I could not see your face clearly. Let\'s try again, look at me.', 'مشفتش وشك كويس. يلا تاني، بصلي.'), 'confused');
      }
      if (!desc) { await talk(L('Sorry, I could not see your face. Try again later with more light.', 'آسف، مقدرتش أشوف وشك. جرّب تاني في نور أكتر.'), 'sad', 2500); friendFlow = null; return; }
      photo = canvas.toDataURL('image/jpeg', .85);
      // is the photo good?
      let ok = null;
      while (ok === null) {
        const o = openOv('dim', '<h3>' + L('Is this photo good?', 'الصورة دي حلوة؟') + '</h3><img class="bx-media" src="' + photo + '"><div class="bx-btns"><button class="red" data-a="no">' + L('Retake', 'صوّر تاني') + '</button><button class="fill" data-a="yes">' + L('Yes, good!', 'أيوه حلوة!') + '</button></div>');
        const pick = new Promise(res => { o.querySelector('[data-a=yes]').onclick = () => res(true); o.querySelector('[data-a=no]').onclick = () => res(false); });
        talk(L('Is this photo good?', 'الصورة دي حلوة؟'), 'curious');
        const voice = (async () => { await sleep(1600); const h = await hearOnce(6000); return YES.test(h) ? true : NO.test(h) ? false : new Promise(() => {}); })();
        ok = await Promise.race([pick, voice]); closeOv();
      }
      if (ok) break;
      await talk(L('Okay, one more time!', 'ماشي، تاني!'), 'happy');
      }
      // name, typed by the friend
      const name = await new Promise(res => {
        const o = openOv('dim', '<img src="' + photo + '" style="width:110px;height:110px;object-fit:cover;border-radius:50%;border:3px solid ' + MUS + '"><h3>' + L('What\'s your name?', 'اسمك إيه؟') + '</h3><input id="bxName" maxlength="24" autocomplete="off" placeholder="' + L('Type your name', 'اكتب اسمك') + '"><div class="bx-btns"><button data-a="cancel">' + L('Cancel', 'إلغاء') + '</button><button class="fill" data-a="ok">' + L('Save', 'احفظ') + '</button></div>');
        const inp = o.querySelector('#bxName'); setTimeout(() => inp.focus(), 200);
        const done = () => { const v = inp.value.trim(); if (v) res(v); };
        o.querySelector('[data-a=ok]').onclick = done; inp.onkeydown = e => { if (e.key === 'Enter') done(); };
        o.querySelector('[data-a=cancel]').onclick = () => res('');
        talk(L('What\'s your name? Please type it for me.', 'اسمك إيه؟ اكتبهولي.'), 'curious');
      });
      closeOv();
      if (!name) { friendFlow = null; await talk(L('Okay, maybe next time!', 'ماشي، مرة تانية!'), 'neutral'); return; }
      // a couple more looks so I recognise you better
      const descs = [desc];
      for (let i = 0; i < 2; i++) { await sleep(400); try { const d = await describe(await snap(640)); if (d) descs.push(d); } catch (e) {} }
      const f = { id: Date.now(), name, photo, desc: descs, t: Date.now() };
      await DB.put('friends', f); friends.push(f); greeted[f.id] = Date.now();
      await talk(L('Nice to meet you, ' + name + '! I will remember you.', 'اتشرفت بيك يا ' + name + '! هفتكرك.'), 'love', 3000);
    } finally { friendFlow = null; closeOv(); doneCam(); }
  }
  async function whoIsThis() {
    if (!friends.length) return null;
    useCam(); try { await cam(); const d = await describe(await snap(640)); if (!d) return { none: true }; return bestMatch(d) || { unknown: true }; } catch (e) { return { error: e.message }; } finally { doneCam(); }
  }
  // recognise friends in the background (every few seconds, only when calm)
  setInterval(async () => {
    if (!S.camOn || !S.friendsOn || !friends.length || !window.BKRVision || !BKRVision.state.found || busyNow() || friendFlow || B.asleep) return;
    try {
      const r = await whoIsThis(); if (!r || !r.f) return;
      const now = Date.now(); if (now - (greeted[r.f.id] || 0) < 20 * 60 * 1000) return;
      greeted[r.f.id] = now;
      const lines = [L('Hi ' + r.f.name + '! Good to see you again!', 'أهلًا يا ' + r.f.name + '! وحشتني!'), L('Hey ' + r.f.name + '! You are back!', 'هاي يا ' + r.f.name + '! رجعت!')];
      talk(lines[now % 2], 'joy', 2500);
    } catch (e) {}
  }, 3000);
  async function friendsList() {
    B.closeSheets(); await loadFriends();
    const o = openOv('dim', '<button class="bx-x">✕</button><h3>' + L('My friends', 'صحابي') + ' · ' + friends.length + '</h3><div class="bx-grid"></div><div class="bx-btns"><button class="fill" data-a="new">+ ' + L('New friend', 'صاحب جديد') + '</button></div>');
    o.querySelector('.bx-x').onclick = closeOv; o.querySelector('[data-a=new]').onclick = () => { closeOv(); newFriend(); };
    const g = o.querySelector('.bx-grid');
    friends.forEach(f => { const d = document.createElement('div'); d.className = 'bx-card'; d.innerHTML = '<img src="' + f.photo + '"><div style="padding:6px"><b></b><br><button class="red" style="padding:3px 10px;margin-top:4px">🗑</button></div>'; d.querySelector('b').textContent = f.name; d.querySelector('button').onclick = async () => { await DB.del('friends', f.id); friends = friends.filter(x => x.id !== f.id); d.remove(); }; g.append(d); });
  }

  // =====================================================================
  // EXPLORE: look around (4 turns = 360°) and describe the room with Gemini / OpenAI vision
  // =====================================================================
  async function askVision(images, prompt) {
    const useO = S.prov === 'openai' && S.oKey, useG = S.gKey && !useO;
    if (!useG && !useO) throw new Error('nokey');
    if (useG) {
      const parts = [{ text: prompt }, ...images.map(d => ({ inline_data: { mime_type: 'image/jpeg', data: d.split(',')[1] } }))];
      const gc = { responseMimeType: 'application/json', temperature: .7, maxOutputTokens: 1024 }; if (/2\.5-flash/.test(S.gModel)) gc.thinkingConfig = { thinkingBudget: 0 };
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(S.gModel) + ':generateContent', { method: 'POST', headers: { 'x-goog-api-key': S.gKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: gc }) });
      if (!r.ok) throw new Error('Gemini ' + r.status); const j = await r.json(); return JSON.parse((j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').replace(/^```json|```$/g, ''));
    }
    const content = [{ type: 'text', text: prompt }, ...images.map(d => ({ type: 'image_url', image_url: { url: d } }))];
    const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Authorization': 'Bearer ' + S.oKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: S.oModel, messages: [{ role: 'user', content }], response_format: { type: 'json_object' } }) });
    if (!r.ok) throw new Error('OpenAI ' + r.status); const j = await r.json(); return JSON.parse(j.choices?.[0]?.message?.content || '{}');
  }
  let exploring = false;
  async function explore(full) {
    if (exploring) return; exploring = true; useCam();
    try {
      B.closeSheets(); await cam();
      if (!navigator.onLine) { await talk(L('I need the internet to understand what I see.', 'محتاج نت عشان أفهم أنا شايف إيه.'), 'nonet', 2500); return; }
      const all = full && bodyOn();
      await talk(all ? L('Exploring! Let me look all around.', 'وضع الاستكشاف! هبص حواليا كلها.') : L('Let me take a look!', 'استنى أبص!'), 'scanning');
      if (full && !bodyOn()) B.sysMsg(L('Connect my body so I can turn and look all around.', 'وصّل جسمي عشان أقدر ألف وأشوف حواليا كلها.'), 4000);
      B.setMood('scanning'); const shots = [];
      const strip = openOv('', '<div class="bx-thumbs"></div>'); strip.style.cssText += 'justify-content:flex-start;align-items:flex-start;padding:56px 0 0 12px;pointer-events:none;background:transparent';
      for (let i = 0; i < (all ? 4 : 1); i++) {
        if (i) { await turn(1, S.turn90); await sleep(700); }
        const c = await snap(640); flash(); const d = c.toDataURL('image/jpeg', .75); shots.push(d);
        const im = document.createElement('img'); im.src = d; strip.querySelector('.bx-thumbs').append(im);
      }
      B.setMood('thinking');
      const lang = AR() ? 'Egyptian Arabic' : 'English';
      const prompt = 'You are BKR, a small friendly desk robot. ' + (shots.length > 1 ? 'These ' + shots.length + ' photos were taken while you turned around in steps of 90 degrees (front, right, back, left). ' : 'This photo is what you see in front of you right now. ') +
        'Describe what you see like a curious, funny robot, in ' + lang + ': name the main objects and where they are (for example "a laptop in front of me and a cup of tea next to it"), say how many people you can see, and add one funny comment. 3 to 5 short sentences. Do not invent things you cannot see. ' +
        'Return ONLY JSON: {"reply": string, "objects": [short object names in English], "people": number}.';
      let res;
      try { res = await askVision(shots, prompt); }
      catch (e) { closeOv(); await talk(e.message === 'nokey' ? L('I need a Gemini or OpenAI key in Settings to understand pictures.', 'محتاج مفتاح Gemini أو OpenAI في الإعدادات عشان أفهم الصور.') : L('My eyes are fine, but my brain could not answer right now.', 'عينيا تمام، بس مخي معرفش يرد دلوقتي.'), 'sad', 2500); return; }
      const chips = (res.objects || []).slice(0, 14).map(o => '<span class="bx-chip"></span>');
      strip.insertAdjacentHTML('beforeend', '<div class="bx-chips">' + chips.join('') + '<span class="bx-chip" style="border-color:' + CREAM + ';color:' + CREAM + '">👤 ' + (res.people | 0) + '</span></div>');
      strip.querySelectorAll('.bx-chip').forEach((el, i) => { if (res.objects && res.objects[i]) el.textContent = res.objects[i]; });
      await talk(res.reply || L('Hmm, I am not sure what I see.', 'مش متأكد أنا شايف إيه.'), 'amazed', 3000);
      setTimeout(() => { if (ov === strip) closeOv(); }, 6000);
    } finally { exploring = false; doneCam(); }
  }

  // =====================================================================
  // HEAD & FACE GAMES (Snake, Flappy BKR, Breakout, Staring contest, Copy my face, Dodge)
  // controlled by head tilt / turn / nod, mouth, eyebrows and blinks (vision.js)
  // =====================================================================
  const HG = { game: null };
  const HEAD = { r0: 0, y0: 0, p0: 0 };
  function head() {
    const s = window.BKRVision && BKRVision.state; if (!s || !s.found) return null;
    let h = (s.roll - HEAD.r0) + (s.yaw - HEAD.y0) * .8, v = (s.pitch - HEAD.p0);
    if (S.headSwapX) h = -h; if (S.headSwapY) v = -v;
    return { h, v, s };
  }
  const GAMES = {
    snake: { title: 'SNAKE', hint: ['Tilt your head left / right / up / down', 'ميّل راسك يمين وشمال وفوق وتحت'],
      init(g) { g.cols = 24; g.rows = 13; g.snake = [[8, 6], [7, 6], [6, 6]]; g.dir = [1, 0]; g.next = [1, 0]; g.acc = 0; g.food = this.food(g); g.lives = 3; },
      food(g) { for (;;) { const f = [Math.floor(Math.random() * g.cols), Math.floor(Math.random() * g.rows)]; if (!g.snake.some(p => p[0] === f[0] && p[1] === f[1])) return f; } },
      step(g, dt, hd) {
        if (hd) { const ax = Math.abs(hd.h) / 13, ay = Math.abs(hd.v) / 10; let d = null; if (ax > 1 || ay > 1) d = ax >= ay ? [Math.sign(hd.h), 0] : [0, Math.sign(hd.v)]; if (d && !(d[0] === -g.dir[0] && d[1] === -g.dir[1])) g.next = d; }
        g.acc += dt; const every = Math.max(110, 260 - g.score * 6); if (g.acc < every) return; g.acc = 0; g.dir = g.next;
        const hd0 = g.snake[0], n = [(hd0[0] + g.dir[0] + g.cols) % g.cols, (hd0[1] + g.dir[1] + g.rows) % g.rows];
        if (g.snake.some(p => p[0] === n[0] && p[1] === n[1])) { g.lives--; B.chirp('sad'); if (g.lives <= 0) return over(g); g.snake = [[8, 6], [7, 6], [6, 6]]; g.dir = g.next = [1, 0]; return; }
        g.snake.unshift(n); if (n[0] === g.food[0] && n[1] === g.food[1]) { g.score++; g.level = 1 + Math.floor(g.score / 5); B.chirp('happy'); g.food = this.food(g); } else g.snake.pop();
      },
      draw(g, c, w, h) {
        const cs = Math.min(w / g.cols, (h - 60) / g.rows), ox = (w - cs * g.cols) / 2, oy = 60 + (h - 60 - cs * g.rows) / 2;
        c.strokeStyle = '#1d2a3a'; c.lineWidth = 2; c.strokeRect(ox, oy, cs * g.cols, cs * g.rows);
        c.fillStyle = '#F2C14E'; c.beginPath(); c.arc(ox + (g.food[0] + .5) * cs, oy + (g.food[1] + .5) * cs, cs * .35, 0, 7); c.fill();
        g.snake.forEach((p, i) => { c.fillStyle = i ? MUS : CREAM; c.beginPath(); c.roundRect ? c.roundRect(ox + p[0] * cs + 2, oy + p[1] * cs + 2, cs - 4, cs - 4, cs * .3) : c.rect(ox + p[0] * cs + 2, oy + p[1] * cs + 2, cs - 4, cs - 4); c.fill(); });
        const hp = g.snake[0]; c.fillStyle = INK; c.fillRect(ox + hp[0] * cs + cs * .25, oy + hp[1] * cs + cs * .3, cs * .15, cs * .25); c.fillRect(ox + hp[0] * cs + cs * .6, oy + hp[1] * cs + cs * .3, cs * .15, cs * .25);
      } },
    flappy: { title: 'FLAPPY BKR', hint: ['Open your mouth (or raise your eyebrows) to fly', 'افتح بقك أو ارفع حواجبك عشان يطير'],
      init(g) { g.y = .45; g.vy = 0; g.pipes = []; g.t = 0; g.lives = 1; g.was = false; },
      step(g, dt, hd, w, h) {
        const s = hd && hd.s, up = s && (s.jaw > .35 || s.brow > .5 || hd.v < -14);
        if (up && !g.was) { g.vy = -.85; B.chirp('happy'); } g.was = !!up;
        g.vy += 2.2 * dt / 1000; g.y += g.vy * dt / 1000; g.t += dt;
        if (g.t > 1700) { g.t = 0; g.pipes.push({ x: 1.05, gap: .22 + Math.random() * .5, ok: false }); }
        const sp = .28 + g.score * .006; g.pipes.forEach(p => { p.x -= sp * dt / 1000; if (!p.ok && p.x < .2) { p.ok = true; g.score++; g.level = 1 + Math.floor(g.score / 5); } });
        g.pipes = g.pipes.filter(p => p.x > -.2);
        const hit = g.y < 0 || g.y > 1 || g.pipes.some(p => Math.abs(p.x - .22) < .06 && (g.y < p.gap - .13 || g.y > p.gap + .13));
        if (hit) { B.chirp('sad'); over(g); }
      },
      draw(g, c, w, h) {
        const top = 60, hh = h - top;
        g.pipes.forEach(p => { c.fillStyle = '#3BA55C'; const x = p.x * w; c.fillRect(x - w * .04, top, w * .08, (p.gap - .13) * hh); c.fillRect(x - w * .04, top + (p.gap + .13) * hh, w * .08, hh); });
        const bx = .22 * w, by = top + g.y * hh, s = Math.min(w, h) * .05; c.save(); c.translate(bx, by); c.rotate(clamp(g.vy, -1, 1) * .5);
        c.fillStyle = '#1B1812'; c.fillRect(-s * 1.2, -s * .8, s * 2.4, s * 1.6); c.fillStyle = MUS; c.fillRect(-s * .9, -s * .5, s * .7, s); c.fillRect(s * .2, -s * .5, s * .7, s); c.restore();
      } },
    breakout: { title: 'BREAKOUT', hint: ['Turn or tilt your head to move the paddle', 'لف أو ميّل راسك عشان تحرك المضرب'],
      init(g) { g.lives = 3; this.level(g); },
      level(g) { g.bricks = []; for (let r = 0; r < 4 + Math.min(3, g.level - 1); r++) for (let k = 0; k < 10; k++) g.bricks.push({ r, k, on: true }); this.ball(g); },
      ball(g) { g.bx = .5; g.by = .8; const a = -Math.PI / 2 + (Math.random() - .5) * .8; const sp = .55 + g.level * .06; g.vx = Math.cos(a) * sp; g.vy = Math.sin(a) * sp; g.px = .5; },
      step(g, dt, hd) {
        if (hd) g.px += (clamp(.5 + hd.h / 40, .08, .92) - g.px) * .3;
        const d = dt / 1000; g.bx += g.vx * d * .8; g.by += g.vy * d;
        if (g.bx < .01 || g.bx > .99) g.vx = -g.vx; if (g.by < .02) g.vy = Math.abs(g.vy);
        if (g.by > .9 && g.by < .94 && Math.abs(g.bx - g.px) < .09 && g.vy > 0) { g.vy = -Math.abs(g.vy); g.vx += (g.bx - g.px) * 4; B.chirp('happy'); }
        if (g.by > 1.02) { g.lives--; B.chirp('sad'); if (g.lives <= 0) return over(g); this.ball(g); }
        for (const b of g.bricks) { if (!b.on) continue; const x0 = .05 + b.k * .09, y0 = .08 + b.r * .055; if (g.bx > x0 && g.bx < x0 + .085 && g.by > y0 && g.by < y0 + .045) { b.on = false; g.vy = -g.vy; g.score += 100; break; } }
        if (!g.bricks.some(b => b.on)) { g.level++; B.chirp('happy'); this.level(g); }
      },
      draw(g, c, w, h) {
        const top = 60, hh = h - top;
        g.bricks.forEach(b => { if (!b.on) return; c.fillStyle = b.r % 2 ? '#B5552B' : '#F2A54A'; c.fillRect((.05 + b.k * .09) * w, top + (.08 + b.r * .055) * hh, .085 * w, .045 * hh); });
        c.fillStyle = CREAM; c.fillRect((g.px - .09) * w, top + .92 * hh, .18 * w, .025 * hh);
        c.fillStyle = BLUE; c.beginPath(); c.arc(g.bx * w, top + g.by * hh, Math.min(w, h) * .018, 0, 7); c.fill();
      } },
    stare: { title: 'STARING CONTEST', hint: ['Don\'t blink! First one to blink loses', 'متغمّضش! اللي يرمش الأول يخسر'],
      init(g) { g.lives = 1; g.t = 0; g.bkrBlink = 6000 + Math.random() * 14000; g.lost = 0; g.end = null; },
      step(g, dt, hd) {
        if (g.end) { g.endT -= dt; if (g.endT < 0) over(g); return; }
        if (!hd) return; g.t += dt; g.score = Math.floor(g.t / 1000);
        if (hd.s.blink > .5) { g.end = 'lose'; g.endT = 1500; B.chirp('happy'); talk(L('You blinked! I win!', 'رمشت! أنا كسبت!'), 'win', 2000); }
        else if (g.t > g.bkrBlink) { g.end = 'win'; g.endT = 1500; B.chirp('sad'); talk(L('Oh no, I blinked! You win!', 'لأ! أنا رمشت! إنت كسبت!'), 'lose', 2000); }
      },
      draw(g, c, w, h) {
        const s = Math.min(w, h) * .22, cy = h * .55, blink = g.end === 'win';
        for (const d of [-1, 1]) { c.fillStyle = MUS; const ex = w / 2 + d * s * .8 - s / 2; if (blink) c.fillRect(ex, cy - s * .05, s, s * .1); else { c.beginPath(); c.roundRect ? c.roundRect(ex, cy - s * .65, s, s * 1.3, s * .3) : c.rect(ex, cy - s * .65, s, s * 1.3); c.fill(); c.fillStyle = 'rgba(244,236,218,.85)'; c.fillRect(ex + s * .2, cy - s * .45, s * .2, s * .2); } }
        c.fillStyle = CREAM; c.font = '28px ' + MONO; c.textAlign = 'center'; c.fillText((g.t / 1000).toFixed(1) + ' s', w / 2, h - 30);
      } },
    copy: { title: 'COPY MY FACE', hint: ['Copy the face BKR asks for', 'اعمل نفس الوش اللي بكر بيطلبه'],
      T: [['Smile!', 'ابتسم!', s => s.smile > .5, 'joy'], ['Open your mouth!', 'افتح بقك!', s => s.jaw > .45, 'surprised'], ['Raise your eyebrows!', 'ارفع حواجبك!', s => s.brow > .42, 'amazed'], ['Close your eyes!', 'غمّض عينيك!', s => s.blink > .6, 'asleep'], ['Wink!', 'غمّز!', s => Math.abs(s.blinkL - s.blinkR) > .4, 'wink']],
      init(g) { g.lives = 3; g.round = 0; this.next(g); },
      next(g) { g.round++; g.tg = this.T[Math.floor(Math.random() * this.T.length)]; g.left = 4500; g.hold = 0; talk(L(g.tg[0], g.tg[1]), g.tg[3]); },
      step(g, dt, hd) {
        g.left -= dt; if (hd && g.tg[2](hd.s)) g.hold += dt; else g.hold = 0;
        if (g.hold > 350) { g.score++; B.chirp('happy'); if (g.round >= 10) return over(g); this.next(g); }
        else if (g.left < 0) { g.lives--; B.chirp('sad'); if (g.lives <= 0 || g.round >= 10) return over(g); this.next(g); }
      },
      draw(g, c, w, h) {
        c.fillStyle = MUS; c.font = 'bold ' + Math.round(Math.min(w, h) * .09) + 'px ' + DISP; c.textAlign = 'center'; c.fillText(L(g.tg[0], g.tg[1]), w / 2, h * .5);
        c.fillStyle = '#1d2a3a'; c.fillRect(w * .2, h * .62, w * .6, 14); c.fillStyle = CREAM; c.fillRect(w * .2, h * .62, w * .6 * clamp(g.left / 4500, 0, 1), 14);
        c.fillStyle = MUTED; c.font = '16px ' + MONO; c.fillText(L('round ', 'جولة ') + g.round + ' / 10', w / 2, h * .72);
      } },
    dodge: { title: 'DODGE', hint: ['Move your head: catch batteries, dodge bugs', 'حرّك راسك: امسك البطاريات واهرب من الحشرات'],
      init(g) { g.lives = 3; g.px = .5; g.items = []; g.t = 0; },
      step(g, dt, hd) {
        if (hd) g.px += (clamp(.5 + hd.h / 40, .06, .94) - g.px) * .3;
        g.t += dt; if (g.t > Math.max(350, 900 - g.score * 15)) { g.t = 0; g.items.push({ x: .05 + Math.random() * .9, y: -.05, bad: Math.random() < .55 }); }
        const sp = .35 + g.score * .01; g.items.forEach(it => { it.y += sp * dt / 1000; if (!it.hit && it.y > .86 && it.y < .95 && Math.abs(it.x - g.px) < .07) { it.hit = true; if (it.bad) { g.lives--; B.chirp('sad'); } else { g.score++; g.level = 1 + Math.floor(g.score / 8); B.chirp('happy'); } } });
        g.items = g.items.filter(it => it.y < 1.1 && !it.hit); if (g.lives <= 0) over(g);
      },
      draw(g, c, w, h) {
        const top = 60, hh = h - top;
        g.items.forEach(it => { const x = it.x * w, y = top + it.y * hh; if (it.bad) { c.fillStyle = '#7CC47F'; c.beginPath(); c.ellipse(x, y, 14, 10, 0, 0, 7); c.fill(); c.strokeStyle = '#7CC47F'; c.lineWidth = 2; for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x + s * 10, y + k * 5); c.lineTo(x + s * 18, y + k * 7); c.stroke(); } } else { c.fillStyle = '#59C27A'; c.fillRect(x - 9, y - 14, 18, 28); c.fillStyle = CREAM; c.fillRect(x - 4, y - 18, 8, 4); } });
        const px = g.px * w, py = top + .9 * hh; c.fillStyle = '#1B1812'; c.fillRect(px - 26, py - 16, 52, 32); c.fillStyle = MUS; c.fillRect(px - 19, py - 10, 14, 20); c.fillRect(px + 5, py - 10, 14, 20);
      } },
  };
  function over(g) { g.over = true; }
  let hgRaf = null, hgUnsub = null;
  async function startGame(key) {
    const def = GAMES[key]; if (!def) return;
    endGame(true); B.closeSheets(); useCam();
    try { await ensureVision(20); } catch (e) { doneCam(); await talk(L('I need the camera and the internet (first time) for head games.', 'محتاج الكاميرا والنت (أول مرة) عشان ألعاب الراس.'), 'sad', 2500); return; }
    const o = openOv('solid', '<canvas style="position:absolute;inset:0;width:100%;height:100%"></canvas>' +
      '<div style="position:absolute;top:8px;left:12px;right:12px;display:flex;align-items:center;gap:14px;font:600 14px ' + MONO + '">' +
      '<span style="font:20px ' + DISP + ';color:' + MUS + '">' + def.title + '</span><span id="hgLife" style="color:#F2A54A"></span><span style="flex:1"></span>' +
      '<span>LEVEL <b id="hgLv" style="color:' + BLUE + '">1</b></span><span>SCORE <b id="hgSc" style="color:' + BLUE + '">0</b></span>' +
      '<button id="hgSx" title="swap left/right" style="padding:4px 10px">⇄</button><button id="hgSy" title="swap up/down" style="padding:4px 10px">⇅</button><button id="hgX" class="red" style="padding:4px 12px">✕ End</button></div>' +
      '<video id="hgCam" muted playsinline style="position:absolute;right:12px;bottom:12px;width:120px;border-radius:10px;border:2px solid ' + MUS + ';transform:scaleX(-1);opacity:.85"></video>' +
      '<div id="hgMsg" style="position:absolute;bottom:22px;left:0;right:0;text-align:center;font:600 16px ' + BODYF + ';color:' + CREAM + '"></div>');
    const cv = o.querySelector('canvas'), c = cv.getContext('2d'); const pv = o.querySelector('#hgCam'); try { pv.srcObject = B.Cam.stream; pv.play(); } catch (e) {}
    o.querySelector('#hgX').onclick = () => endGame();
    o.querySelector('#hgSx').onclick = () => { S.headSwapX = !S.headSwapX; B.saveS(); };
    o.querySelector('#hgSy').onclick = () => { S.headSwapY = !S.headSwapY; B.saveS(); };
    const g = { key, def, score: 0, level: 1, lives: 3, over: false, phase: 'cal', calT: 0, cal: [] };
    HG.game = g; g.ov = o;
    talk(L(def.hint[0] + '. First, look straight at me.', def.hint[1] + '. الأول بص قدامك على طول.'), 'ready');
    let last = performance.now();
    const loop = now => {
      if (HG.game !== g) return;
      const dt = Math.min(60, now - last); last = now;
      const w = cv.width = cv.clientWidth * (devicePixelRatio > 1 ? 1.5 : 1), h = cv.height = cv.clientHeight * (devicePixelRatio > 1 ? 1.5 : 1);
      c.fillStyle = '#0B1424'; c.fillRect(0, 0, w, h);
      const st = BKRVision.state, msg = o.querySelector('#hgMsg');
      if (g.phase === 'cal') {
        g.calT += dt; if (st.found) g.cal.push([st.roll, st.yaw, st.pitch]);
        c.fillStyle = CREAM; c.font = 'bold ' + Math.round(Math.min(w, h) * .06) + 'px ' + BODYF; c.textAlign = 'center'; c.fillText(L('Look straight at me…', 'بص قدامك على طول…'), w / 2, h / 2);
        msg.textContent = st.found ? '' : L('I can\'t see your face', 'مش شايف وشك');
        if (g.calT > 2200 && g.cal.length > 8) { const n = g.cal.length; HEAD.r0 = g.cal.reduce((a, x) => a + x[0], 0) / n; HEAD.y0 = g.cal.reduce((a, x) => a + x[1], 0) / n; HEAD.p0 = g.cal.reduce((a, x) => a + x[2], 0) / n; g.phase = 'play'; def.init(g); }
      } else if (!g.over) {
        const hd = head(); msg.textContent = hd ? '' : L('Show me your face!', 'وريني وشك!');
        if (hd || g.key === 'flappy') def.step(g, dt, hd, w, h);
        def.draw(g, c, w, h);
      } else {
        def.draw(g, c, w, h); c.fillStyle = 'rgba(5,7,10,.7)'; c.fillRect(0, 0, w, h);
        c.fillStyle = MUS; c.textAlign = 'center'; c.font = Math.round(Math.min(w, h) * .1) + 'px ' + DISP; c.fillText('GAME OVER', w / 2, h * .42);
        c.fillStyle = CREAM; c.font = Math.round(Math.min(w, h) * .05) + 'px ' + MONO; c.fillText('SCORE ' + g.score, w / 2, h * .54);
        if (!g.said) { g.said = true; talk(g.score > 4 ? L('Wow, score ' + g.score + '! You are a champion!', 'واو، ' + g.score + ' نقطة! إنت بطل!') : L('Game over! Want to try again?', 'خلصت! تحب تجرب تاني؟'), g.score > 4 ? 'party' : 'proud');
          msg.innerHTML = ''; const bt = document.createElement('div'); bt.className = 'bx-btns'; bt.innerHTML = '<button class="fill">' + L('Play again', 'العب تاني') + '</button><button>' + L('Exit', 'خروج') + '</button>'; msg.append(bt); bt.children[0].onclick = () => startGame(key); bt.children[1].onclick = () => endGame(); }
      }
      o.querySelector('#hgLife').textContent = 'LIFE ' + '♥'.repeat(Math.max(0, g.lives));
      o.querySelector('#hgLv').textContent = g.level; o.querySelector('#hgSc').textContent = g.score;
      hgRaf = requestAnimationFrame(loop);
    };
    hgRaf = requestAnimationFrame(loop);
  }
  function endGame(quiet) {
    if (!HG.game) return false; const g = HG.game; HG.game = null; cancelAnimationFrame(hgRaf); closeOv(); doneCam();
    if (window.BKRVision) BKRVision.setRate(S.follow ? 15 : 10);
    if (!quiet) talk(L('Game over! Good game.', 'خلصت اللعبة! لعبة حلوة.') + (g.score ? L(' Score ' + g.score + '.', ' النتيجة ' + g.score + '.') : ''), 'proud', 2000);
    return true;
  }
  function headGamesMenu() {
    B.closeSheets();
    const o = openOv('dim', '<button class="bx-x">✕</button><h3>' + L('Head & face games', 'ألعاب الراس والوش') + '</h3><div class="bx-btns" style="max-width:640px"></div>');
    o.querySelector('.bx-x').onclick = closeOv;
    const box = o.querySelector('.bx-btns');
    Object.entries(GAMES).forEach(([k, d]) => { const b = document.createElement('button'); b.textContent = d.title; b.onclick = () => startGame(k); box.append(b); });
    talk(L('Pick a game! You play with your head and your face.', 'اختار لعبة! هتلعب براسك ووشك.'), 'excited');
  }

  // =====================================================================
  // DESK MODE: big pixel clock + date + battery (like LOOI's standby clock)
  // =====================================================================
  const PIX = { '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '111', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'], '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'] };
  let deskT = null, batt = null; try { navigator.getBattery && navigator.getBattery().then(b => { batt = b; }); } catch (e) {}
  function deskMode() {
    B.closeSheets();
    const o = openOv('solid', '<canvas style="position:absolute;inset:0;width:100%;height:100%"></canvas><button class="bx-x" style="opacity:.6">✕</button>');
    const cv = o.querySelector('canvas'), c = cv.getContext('2d');
    const close = () => { clearInterval(deskT); deskT = null; closeOv(); };
    o.querySelector('.bx-x').onclick = close; cv.onclick = close;
    const digit = (d, x, y, s) => { const p = PIX[d]; for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (p[r][k] === '1') c.fillRect(x + k * s, y + r * s, s * .88, s * .88); };
    const paint = () => {
      const w = cv.width = cv.clientWidth, h = cv.height = cv.clientHeight, now = new Date();
      c.fillStyle = '#05070a'; c.fillRect(0, 0, w, h);
      const hh = String(now.getHours()).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0');
      const s = Math.floor(Math.min(w / 34, h / 11)), cw = s * 8.2, ch = s * 7.4, gap = s * 1.4, x0 = w / 2 - cw - gap / 2, y0 = h * .44 - ch / 2;
      [[hh, x0, 'HOUR'], [mm, x0 + cw + gap, 'MIN']].forEach(([v, x, lab]) => {
        c.fillStyle = '#10151c'; c.beginPath(); c.roundRect ? c.roundRect(x, y0, cw, ch, s * .5) : c.rect(x, y0, cw, ch); c.fill();
        c.fillStyle = 'rgba(244,236,218,.25)'; c.font = Math.round(s * .55) + 'px ' + MONO; c.textAlign = 'center'; c.fillText(lab, x + cw / 2, y0 - s * .35);
        c.fillStyle = CREAM; digit(v[0], x + s * .9, y0 + s * 1.2, s); digit(v[1], x + s * 4.5, y0 + s * 1.2, s);
      });
      if (now.getSeconds() % 2) { c.fillStyle = MUS; c.fillRect(w / 2 - s * .25, h * .44 - s, s * .5, s * .5); c.fillRect(w / 2 - s * .25, h * .44 + s * .5, s * .5, s * .5); }
      c.fillStyle = CREAM; c.font = '600 ' + Math.round(s * .9) + 'px ' + BODYF; c.textAlign = 'center';
      c.fillText(now.toLocaleDateString(AR() ? 'ar-EG' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' }), w / 2, y0 + ch + s * 1.6);
      c.textAlign = 'right'; c.font = Math.round(s * .55) + 'px ' + MONO;
      if (batt) { c.fillStyle = batt.level < .2 ? RUST : CREAM; c.fillText('PHONE ' + Math.round(batt.level * 100) + '%' + (batt.charging ? ' ⚡' : ''), w - s, s * 1.2); }
      c.fillStyle = bodyOn() ? GREEN : MUTED; c.fillText('BODY ' + (bodyOn() ? 'ON' : 'OFF'), w - s, s * 2.1);
      // little BKR eyes in the corner, so he is still "there"
      const t = performance.now(), bl = (t % 4000) < 140 ? .15 : 1; c.fillStyle = MUS; const ex = s * 1.2, ey = h - s * 2.2;
      c.fillRect(ex, ey - s * .6 * bl, s * 1.1, s * 1.2 * bl); c.fillRect(ex + s * 1.6, ey - s * .6 * bl, s * 1.1, s * 1.2 * bl);
    };
    paint(); deskT = setInterval(paint, 250);
  }

  // =====================================================================
  // PHONE CONTROLLER: drive BKR's body like a smart car (joystick or tilting the phone)
  // =====================================================================
  let ctl = null;
  function controller() {
    B.closeSheets();
    if (!bodyOn()) B.sysMsg(L('Connect the robot body first (tap "Robot body" at the top).', 'وصّل جسم الروبوت الأول (دوس "Robot body" فوق).'), 5000);
    const o = openOv('solid', `
      <button class="bx-x red">✕</button>
      <div style="position:absolute;top:12px;left:0;right:0;display:flex;justify-content:center;gap:26px;font:600 15px ${MONO}">
        <span>⏱ <b id="cSp">0</b> %</span><span>📏 <b id="cDi">--</b> cm</span><span id="cSt" style="color:${MUTED}"></span></div>
      <div id="cJoy" style="position:absolute;left:6%;top:50%;transform:translateY(-40%);width:min(38vh,260px);height:min(38vh,260px);border-radius:50%;background:radial-gradient(circle,#2A251C,#14110C);border:2px solid #3A3326;touch-action:none">
        <div id="cKnob" style="position:absolute;left:50%;top:50%;width:34%;height:34%;margin:-17% 0 0 -17%;border-radius:50%;background:${MUS};box-shadow:0 0 18px rgba(233,169,27,.7)"></div></div>
      <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-40%);text-align:center">
        <svg width="150" height="170" viewBox="0 0 150 170"><rect x="35" y="30" width="80" height="110" rx="16" fill="none" stroke="${CREAM}" stroke-width="3"/><rect x="50" y="10" width="50" height="34" rx="6" fill="${MUS}"/><rect x="58" y="19" width="12" height="16" fill="${INK}"/><rect x="80" y="19" width="12" height="16" fill="${INK}"/><rect x="22" y="45" width="13" height="80" rx="5" fill="${MUTED}"/><rect x="115" y="45" width="13" height="80" rx="5" fill="${MUTED}"/></svg>
        <div class="bx-btns" style="margin-top:8px"><button id="cTilt">📱 ${L('Tilt drive', 'سواقة بالميل')}</button><button id="cStop" class="red">■ STOP</button></div>
        <div class="bx-btns" style="margin-top:8px"><button data-arm="20">🙌 ${L('Arms down', 'إيد تحت')}</button><button data-arm="170">🙌 ${L('Arms up', 'إيد فوق')}</button><button id="cWave">👋</button></div></div>
      <div style="position:absolute;right:6%;top:50%;transform:translateY(-40%);display:flex;gap:22px;align-items:center">
        <label style="writing-mode:vertical-lr;transform:rotate(180deg);font:600 13px ${MONO}">${L('SPEED', 'السرعة')}</label>
        <input id="cSpeed" type="range" min="20" max="100" value="60" style="writing-mode:vertical-lr;direction:rtl;height:min(38vh,240px);min-width:0;width:34px;accent-color:${MUS}">
        <label style="font:600 12px ${MONO}"><input id="cKid" type="checkbox" checked style="min-width:0;width:auto"> ${L('Kid mode', 'وضع الأطفال')}</label></div>`);
    const joy = o.querySelector('#cJoy'), knob = o.querySelector('#cKnob'), spEl = o.querySelector('#cSpeed'), kid = o.querySelector('#cKid');
    let vec = { x: 0, y: 0 }, tilt = false, lastCmd = '', timer = null;
    const maxSp = () => Math.round(+spEl.value * (kid.checked ? S.kidSpeed / 100 : 1));
    function setKnob(x, y) { knob.style.left = (50 + x * 33) + '%'; knob.style.top = (50 + y * 33) + '%'; }
    function cmdFrom(v) { const m = Math.hypot(v.x, v.y); if (m < .25) return 'S'; const sp = Math.round(maxSp() * Math.min(1, m)); return Math.abs(v.y) >= Math.abs(v.x) ? (v.y < 0 ? 'F' : 'B') + sp : (v.x > 0 ? 'R' : 'L') + sp; }
    function pump() { const c2 = cmdFrom(vec); o.querySelector('#cSp').textContent = c2 === 'S' ? 0 : c2.slice(1); if (c2 !== lastCmd || c2 !== 'S') { if (!(c2 === 'S' && lastCmd === 'S')) B.Body.send(c2); lastCmd = c2; } const d = B.Body.dist; o.querySelector('#cDi').textContent = d >= 0 ? d : '--'; o.querySelector('#cSt').textContent = bodyOn() ? '● ' + L('connected', 'متوصل') : '○ ' + L('not connected', 'مش متوصل'); }
    timer = setInterval(pump, 150);
    const pt = e => { const r = joy.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } vec = { x, y }; setKnob(x, y); };
    joy.onpointerdown = e => { joy.setPointerCapture(e.pointerId); tilt = false; pt(e); }; joy.onpointermove = e => { if (e.buttons) pt(e); };
    joy.onpointerup = joy.onpointercancel = () => { vec = { x: 0, y: 0 }; setKnob(0, 0); B.Body.send('S'); lastCmd = 'S'; };
    const onOri = e => { if (!tilt) return; const ang = (screen.orientation && screen.orientation.angle) || 0; let fb = e.beta || 0, lr = e.gamma || 0; if (ang === 90) { const t2 = fb; fb = -lr; lr = t2; } else if (ang === 270 || ang === -90) { const t2 = fb; fb = lr; lr = -t2; }
      vec = { x: clamp(lr / 25, -1, 1), y: clamp((fb - 20) / 20, -1, 1) }; setKnob(vec.x, vec.y); };
    addEventListener('deviceorientation', onOri);
    o.querySelector('#cTilt').onclick = e => { tilt = !tilt; e.target.classList.toggle('fill', tilt); if (!tilt) { vec = { x: 0, y: 0 }; setKnob(0, 0); B.Body.send('S'); } };
    o.querySelector('#cStop').onclick = () => { tilt = false; vec = { x: 0, y: 0 }; setKnob(0, 0); B.Body.send('S'); };
    o.querySelectorAll('[data-arm]').forEach(b => b.onclick = () => B.Body.send('A' + b.dataset.arm + ',' + b.dataset.arm));
    o.querySelector('#cWave').onclick = () => B.Body.send('W');
    const close = () => { clearInterval(timer); removeEventListener('deviceorientation', onOri); B.Body.send('S'); ctl = null; closeOv(); };
    o.querySelector('.bx-x').onclick = close; ctl = { close };
  }

  // =====================================================================
  // PICK-UP: "Where are you taking me?" when the whole robot is lifted
  // =====================================================================
  let picked = false, pickCool = 0, still = 0, mags = [];
  addEventListener('devicemotion', e => {
    if (!S.pickup2) return;
    const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
    const now = performance.now(), m = Math.hypot(a.x, a.y, a.z);
    mags.push([now, m]); while (mags.length && now - mags[0][0] > 700) mags.shift();
    if (mags.length < 8) return;
    const avg = mags.reduce((s, x) => s + x[1], 0) / mags.length, sd = Math.sqrt(mags.reduce((s, x) => s + (x[1] - avg) ** 2, 0) / mags.length);
    const moving = now - lastMove < 1800 || ctl || HG.game || rec;
    if (!picked) {
      if (!moving && now > pickCool && (sd > 1.6 || Math.abs(avg - 9.81) > 2.2) && B.mode === 'idle' && !B.Brain.busy && !talking) {
        picked = true; still = 0; pickCool = now + 10000;
        const n = S.owner || 'Mohamed';
        const lines = [L('Where are you taking me?', 'واخدني على فين؟'), L('Put me down!', 'نزّلني!'), L('Where are we going, ' + n + '?', 'رايحين فين يا ' + n + '؟'), L('Wheee! I am flying!', 'يييي! أنا بطير!')];
        B.wake(); B.chirp('surprised'); talk(lines[Math.floor(Math.random() * lines.length)], Math.random() < .5 ? 'surprised' : 'scared', 2500);
      }
    } else {
      if (sd < .35 && Math.abs(avg - 9.81) < .8) { still += 1; if (still > 120 && !talking) { picked = false; talk(L('Thank you! Home sweet home.', 'شكرًا! رجعت بيتي.'), 'relief', 2500); } } else still = 0;
    }
  });

  // =====================================================================
  // LITTLE LOOI-LIKE REACTIONS: smile back, back away when you come too close
  // =====================================================================
  let smileT = 0, smileCool = 0, closeCool = 0;
  if (window.BKRVision) BKRVision.on(st => {
    const now = performance.now();
    if (!st.found || busyNow() || B.asleep) { smileT = 0; return; }
    if (S.smileBack && st.smile > .6) { smileT = smileT || now; if (now - smileT > 800 && now > smileCool && B.mood === 'neutral') { smileCool = now + 40000; B.setMood('joy', 2500); B.chirp('happy'); } } else smileT = 0;
    if (S.backAway && st.size > .62 && now > closeCool && bodyOn()) { closeCool = now + 6000; B.setMood('surprised', 1500); B.Body.send('B45'); setTimeout(() => B.Body.send('S'), 280); }
  });

  // =====================================================================
  // WEATHER (Open-Meteo, no key)
  // =====================================================================
  async function weather(ar) {
    try {
      const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 8000, maximumAge: 600000 }));
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + pos.coords.latitude.toFixed(2) + '&longitude=' + pos.coords.longitude.toFixed(2) + '&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1');
      const j = await r.json(); const tmp = Math.round(j.current.temperature_2m), c = j.current.weather_code, hi = Math.round(j.daily.temperature_2m_max[0]), lo = Math.round(j.daily.temperature_2m_min[0]);
      const sky = c === 0 ? L('clear and sunny', 'صحو ومشمس', ar) : c < 4 ? L('partly cloudy', 'فيه شوية سحاب', ar) : c < 50 ? L('foggy', 'فيه شبورة', ar) : c < 70 ? L('rainy', 'بتمطر', ar) : c < 80 ? L('snowy', 'بتتلج', ar) : L('stormy', 'فيه عواصف', ar);
      return R(L('Right now it is ' + tmp + ' degrees and ' + sky + '. Today between ' + lo + ' and ' + hi + '.', 'دلوقتي ' + tmp + ' درجة والجو ' + sky + '. النهارده من ' + lo + ' لـ ' + hi + '.', ar), tmp >= 32 ? 'hot' : tmp <= 12 ? 'cold' : c === 0 ? 'joy' : 'content');
    } catch (e) { return R(L('I could not get the weather. I need the internet and your location.', 'معرفتش أجيب الطقس. محتاج نت والموقع.', ar), 'confused'); }
  }

  // =====================================================================
  // DREAMS while sleeping + drawing hook
  // =====================================================================
  function drawFace(c, t, G) {
    sfxTick(t);
    if (!B.asleep || !S.dreams2) return;
    const b = G.base, x = W() * .8, y = Math.max(b * .7, G.cy - b * .8), scene = Math.floor(t / 5000) % 5;
    c.fillStyle = 'rgba(244,236,218,.18)'; for (const [dx, dy, r] of [[-b * .9, b * .7, .06], [-b * .6, b * .45, .09]]) { circ(x + dx, y + dy, b * r); c.fill(); }
    c.fillStyle = 'rgba(244,236,218,.12)'; c.beginPath(); c.ellipse(x, y, b * .75, b * .48, 0, 0, Math.PI * 2); c.fill();
    c.save(); c.beginPath(); c.ellipse(x, y, b * .7, b * .43, 0, 0, Math.PI * 2); c.clip();
    if (scene === 0) { c.fillStyle = MUS; c.beginPath(); c.moveTo(x - b * .4, y + b * .3); c.lineTo(x - b * .1, y - b * .15); c.lineTo(x + b * .2, y + b * .3); c.fill(); c.beginPath(); c.moveTo(x + b * .05, y + b * .3); c.lineTo(x + b * .25, y); c.lineTo(x + b * .45, y + b * .3); c.fill(); }
    else if (scene === 1) { c.strokeStyle = CREAM; c.lineWidth = 2; c.beginPath(); c.moveTo(x - b * .2, y + b * .35); c.lineTo(x, y - b * .35); c.lineTo(x + b * .2, y + b * .35); c.moveTo(x - b * .12, y + b * .05); c.lineTo(x + b * .12, y + b * .05); c.stroke(); }
    else if (scene === 2) { c.fillStyle = CREAM; c.beginPath(); c.ellipse(x, y - b * .05 - Math.sin(t / 300) * b * .05, b * .09, b * .25, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = RUST; c.beginPath(); c.moveTo(x - b * .08, y + b * .2); c.lineTo(x + b * .08, y + b * .2); c.lineTo(x, y + b * .38); c.fill(); }
    else if (scene === 3) { c.fillStyle = '#fff'; circ(x - b * .2 + Math.sin(t / 400) * b * .2, y + b * .1, b * .12); c.fill(); c.strokeStyle = CREAM; c.lineWidth = 2; c.strokeRect(x + b * .15, y - b * .2, b * .4, b * .35); }
    else { c.fillStyle = '#E8E1D0'; c.beginPath(); c.ellipse(x, y + b * .15, b * .4, b * .1, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#B5462A'; c.beginPath(); c.ellipse(x, y + b * .1, b * .28, b * .08, 0, Math.PI, 0); c.fill(); }
    c.restore();
  }
  function blaster() {
    if (performance.now() - blT0 < 4000) return true;
    blT0 = performance.now(); B.wake(); B.setMood('blaster', 3700); B.chirp('angry');
    if (bodyOn()) { B.Body.send('B' + Math.min(S.speed, 50)); setTimeout(() => B.Body.send('S'), 260); }
    SFX.whoosh(); setTimeout(() => SFX.click(), 500);
    for (let i = 0; i < 9; i++) setTimeout(() => SFX.pew(), 800 + i * 260);
    setTimeout(() => SFX.whoosh(), 3200);
    return true;
  }

  // =====================================================================
  // SOUND EFFECTS for the animations (soft, made in the app: no sound files)
  // =====================================================================
  const SFX = (() => {
    let ac = null, out = null, nb = null;
    function A() {
      ac = B.AC || ac; if (!ac) return null;
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      if (!out || out.context !== ac) { out = ac.createGain(); out.connect(ac.destination); }
      out.gain.value = clamp((S.sfxVol == null ? 35 : S.sfxVol) / 100, 0, 1); return ac;
    }
    const allowed = force => force || S.sfxOn !== false;
    function tone(f, d, type = 'sine', v = .5, f2 = null, delay = 0, force = false) {
      const a = A(); if (!a || !allowed(force)) return; const t0 = a.currentTime + delay;
      const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + d);
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + d + .03);
    }
    function nbuf(a) { if (nb && nb.sampleRate === a.sampleRate) return nb; nb = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return nb; }
    function noise(d, v = .4, ft = 'bandpass', f = 1000, f2 = null, q = 1, delay = 0, force = false) {
      const a = A(); if (!a || !allowed(force)) return; const t0 = a.currentTime + delay;
      const s = a.createBufferSource(); s.buffer = nbuf(a); const fl = a.createBiquadFilter(); fl.type = ft; fl.frequency.setValueAtTime(f, t0); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + d); fl.Q.value = q;
      const g = a.createGain(); g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
      s.connect(fl); fl.connect(g); g.connect(out); s.start(t0); s.stop(t0 + d + .03);
    }
    return {
      pew() { tone(1300, .13, 'square', .09, 240); noise(.07, .06, 'highpass', 3000); },
      whoosh() { noise(.35, .16, 'bandpass', 300, 2200, .8); },
      click() { noise(.03, .25, 'highpass', 2500); },
      pop() { noise(.09, .5, 'lowpass', 1800); tone(320, .14, 'sine', .35, 90); },
      chew() { noise(.06, .14, 'lowpass', 600); },
      slurp() { noise(.5, .16, 'bandpass', 500, 1600, 4); },
      type() { noise(.025, .14, 'highpass', 2000 + Math.random() * 1500); },
      beep(f = 1200) { tone(f, .1, 'square', .07); },
      chime() { [880, 1320, 1760].forEach((f, i) => tone(f, .5, 'sine', .16, null, i * .09)); },
      magic() { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, .4, 'triangle', .13, null, i * .06)); noise(.6, .05, 'highpass', 6000); },
      poof() { noise(.5, .3, 'lowpass', 900, 200); },
      boom() { noise(.7, .5, 'lowpass', 500, 80); tone(70, .6, 'sine', .45, 35); },
      bubble() { tone(300 + Math.random() * 300, .08, 'sine', .16, 900 + Math.random() * 400); },
      cheer() { noise(1.4, .2, 'bandpass', 1200, 900, .6); tone(110, .15, 'sine', .45, 60); tone(110, .15, 'sine', .45, 60, .35); },
      shutter() { noise(.03, .3, 'highpass', 3000); noise(.04, .22, 'highpass', 2500, null, 1, .07); },
      heart() { tone(660, .25, 'sine', .18); tone(880, .35, 'sine', .16, null, .15); },
      melody() { [587, 659, 698, 659, 587, 523].forEach((f, i) => tone(f, .28, 'triangle', .15, null, i * .18)); },
      space() { tone(1600, .08, 'sine', .09); tone(1200, .08, 'sine', .09, null, .12); tone(1800, .12, 'sine', .09, null, .24); },
      giggle() { [700, 800, 700, 850].forEach((f, i) => tone(f, .08, 'triangle', .13, f * 1.2, i * .1)); },
      sad() { tone(500, .6, 'triangle', .13, 250); },
      up() { tone(400, .25, 'sine', .15, 1100); },
      down() { tone(700, .5, 'sine', .13, 220); },
      jingle() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .25, 'triangle', .15, null, i * .12)); },
      achoo() { noise(.12, .13, 'bandpass', 800, null, 2); noise(.4, .35, 'bandpass', 1500, 500, 1, .5); },
      kick() { tone(150, .25, 'sine', .7, 45, 0, true); }, snare() { noise(.15, .3, 'bandpass', 1800, null, .7, 0, true); }, hat() { noise(.04, .12, 'highpass', 7000, null, 1, 0, true); },
    };
  })();
  // sound when an animation starts, and small sounds inside the looping modes
  const START_SFX = { gum: 'chew', programmer: 'type', pharaoh: 'melody', astronaut: 'space', ahly: 'cheer', snorkel: 'bubble', magician: 'magic', scientist: 'bubble', press: 'shutter', koshari: 'chew', tea: 'slurp', yellow: 'chime', places: 'chime', person: 'heart',
    laugh: 'giggle', giggle: 'giggle', love: 'heart', cry: 'sad', surprised: 'up', shocked: 'up', amazed: 'up', terrified: 'up', yawn: 'down', win: 'jingle', party: 'jingle', lose: 'sad', heartbreak: 'sad', mindblown: 'boom',
    sneeze: 'achoo', idea: 'chime', thanks: 'heart', kiss: 'heart', angel: 'chime', money: 'jingle', excited: 'up', proud: 'jingle', birthday: 'jingle', hello: 'chime', glitch: 'beep', error: 'beep', restart: 'beep', broken: 'poof', fullbat: 'up', lowbat: 'down' };
  let sfxMood = null, sfxLast = 0, lastAct = 0;
  addEventListener('pointerdown', () => { lastAct = performance.now(); }, true);
  function sfxTick(t) {
    const m = B.mood;
    if (B.mode !== 'idle') lastAct = t;
    // only when it was asked for (a command, a reply, a tap) — not for the idle moods he does on his own
    if (m !== sfxMood) { sfxMood = m; const k = START_SFX[m]; if (k && !B.asleep && t > 4000 && t - lastAct < 6000) SFX[k](); }
    const cross = (P, at) => { const a = (sfxLast % P) / P, b2 = (t % P) / P; return b2 >= a ? (a < at && b2 >= at) : (a < at || b2 >= at); };
    if (sfxLast) {
      if (m === 'gum') { if (cross(8000, .7)) SFX.pop(); if (ph(t, 8000) < .25 && cross(600, .5)) SFX.chew(); if (cross(8000, .9)) SFX.giggle(); }
      else if (m === 'programmer') { const p = ph(t, 8000); if (p < .6 && cross(130, .5) && Math.random() < .6) SFX.type(); if (cross(8000, .6)) SFX.beep(420); if (cross(8000, .85)) SFX.chime(); }
      else if (m === 'magician') { if (cross(7000, .62)) SFX.poof(); if (cross(7000, .76)) SFX.magic(); }
      else if (m === 'scientist') { if (ph(t, 7000) < .7 && cross(900, .5)) SFX.bubble(); if (cross(7000, .75)) SFX.boom(); }
      else if (m === 'snorkel') { if (cross(1300, .3)) SFX.bubble(); }
      else if (m === 'astronaut') { if (cross(4000, .1)) SFX.space(); }
      else if (m === 'press') { if (cross(700, .02)) { const s0 = Math.floor(t / 700) * 3; if ([0, 1, 2].some(i => hsh(s0 + i) > .55)) SFX.shutter(); } }
      else if (m === 'koshari') { if (cross(2600, .68)) SFX.chew(); if (cross(2600, .8)) SFX.chew(); }
      else if (m === 'tea') { if (cross(3200, .5)) SFX.slurp(); }
      else if (m === 'ahly') { if (cross(6000, .05)) SFX.cheer(); }
      else if (m === 'pharaoh') { if (cross(9000, .05)) SFX.melody(); }
    }
    sfxLast = t;
  }

  // =====================================================================
  // BUILT-IN BEAT: "let's dance" with no songs on the phone
  // =====================================================================
  const Beat = (() => {
    let tm = null, step = 0, until = 0;
    function start(sec = 30) {
      stop(true); step = 0; until = performance.now() + sec * 1000; B.wake(); B.setMood('dance');
      tm = setInterval(() => {
        if (performance.now() > until) { stop(); return; }
        const s = step % 8; if (s === 0 || s === 4) SFX.kick(); if (s === 2 || s === 6) SFX.snare(); SFX.hat();
        if (s % 2 === 0) { B.bounce = 1; if (S.danceMotors && bodyOn()) B.Body.send(s % 4 === 0 ? 'A150,30' : 'A30,150'); }
        step++;
      }, 60000 / 112 / 2);
    }
    function stop(quiet) { if (!tm) return; clearInterval(tm); tm = null; if (S.danceMotors && bodyOn()) { B.Body.send('S'); B.Body.send('A20,20'); } if (!quiet && B.mood === 'dance') B.setMood('neutral'); }
    return { start, stop, get on() { return !!tm; } };
  })();

  // =====================================================================
  // ONE WORD = ONE ANIMATION ("smile", "ابتسم", "show me the pharaoh"…)
  // =====================================================================
  const MAN = {
    happy: ['smile', 'be happy', 'ابتسم', 'انبسط'], joy: ['be very happy', 'فرحان'], laugh: ['laugh', 'اضحك'], love: ['i love you', 'بحبك'], shy: ['be shy', 'اتكسف'],
    sad: ['be sad', 'ازعل', 'زعلان'], cry: ['cry', 'عيط'], angry: ['get angry', 'be angry', 'اتعصب'], surprised: ['be surprised', 'اتفاجئ', 'اتخض'], shocked: ['be shocked', 'اتصدم'],
    scared: ['be scared', 'خاف'], thinking: ['think', 'فكر'], curious: ['be curious', 'فضولي'], confused: ['be confused', 'اتلخبط'], wink: ['wink', 'غمز'], cool: ['be cool', 'روش'],
    sleepy: ['be sleepy', 'نعسان'], yawn: ['yawn', 'اتثاوب', 'اتتاوب'], dizzy: ['be dizzy', 'دوخ'], hungry: ['be hungry', 'جعان'], thirsty: ['be thirsty', 'عطشان'], eyeroll: ['roll your eyes', 'قلب عينك'],
    mischief: ['stick out your tongue', 'طلع لسانك'], kiss: ['blow a kiss', 'ابعت بوسه'], hug: ['hug', 'hug me', 'حضن', 'احضني'], salute: ['salute', 'اعمل تحيه'], proud: ['be proud', 'افتخر'],
    excited: ['be excited', 'اتحمس'], bored: ['be bored', 'ازهق', 'زهقان'], party: ['party', 'party time', 'احتفل'], sing: ['sing', 'غني'], peek: ['peek', 'peekaboo', 'بص من ورا'], hide: ['hide', 'استخبي', 'استخبى'],
    angel: ['be an angel', 'ملاك'], devil: ['be a devil', 'شقي'], money: ['money', 'فلوس'], yellow: ['yellow', 'اصفر'], glitch: ['glitch', 'هنج'], broken: ['broken', 'اتكسر'], restart: ['restart', 'اعمل ريستارت'],
    mindblown: ['mind blown', 'دماغك انفجرت'], sneeze: ['sneeze', 'اعطس'], koshari: ['eat koshari', 'كل كشري'], tea: ['drink tea', 'اشرب شاي'], win: ['you win', 'كسبت'], lose: ['you lose', 'خسرت'],
    amazed: ['be amazed', 'wow', 'انبهر'], focused: ['focus', 'be focused', 'ركز معايا'], ready: ['game face', 'get ready', 'استعد'], research: ['research mode', 'ابحث'], hot: ['be hot', 'حران'], cold: ['be cold', 'بردان'],
  };
  const PHR = new Map();
  const nrm = s => B.Memory.norm(String(s).replace(/\(.*?\)/g, ' ')).replace(/\s+/g, ' ').trim();
  function buildCommands() {
    PHR.clear();
    for (const [k, list] of Object.entries(MAN)) if (B.EX[k]) list.forEach(p => PHR.set(nrm(p), { k, bare: true }));
    B.X.forEach(x => { for (const p of [x.k, x.en, x.ar]) { const n = nrm(p); if (n && !PHR.has(n)) PHR.set(n, { k: x.k, bare: false }); } });
  }
  function cmdKey(u) {
    let x = u.replace(/^(bkr|baker|بكر|يا بكر) /, '').replace(/^(please|لو سمحت) /, '').trim();
    const hit = PHR.get(x); if (hit && hit.bare) return hit.k;
    let y = x.replace(/^(show me|show|do|make|give me|be|let me see|وريني|اعمل|اعملي|اعملنا|وش|خليك) /, '').replace(/^(the|a|an|your|ال) /, '').replace(/ (face|mode|please|animation)$/, '').trim();
    const h2 = y !== x ? PHR.get(y) : null; if (h2) return h2.k;
    return null;
  }
  let showT = [];
  function playSequence(keys) { showT.forEach(clearTimeout); showT = []; keys.forEach((k, i) => showT.push(setTimeout(() => { B.wake(); B.setMood(k, i === keys.length - 1 ? 6000 : 2600); }, i * 2600))); }
  function matchCommands(t) {
    if (!PHR.size) buildCommands();
    const whole = cmdKey(t); if (whole) return [whole];
    const parts = t.split(/\s+(?:and then|then|and|ثم|بعدين)\s+|\s+و(?=\S)|،|,/).map(s => s.trim()).filter(Boolean);
    if (parts.length > 1) { const ks = parts.map(cmdKey); if (ks.every(Boolean)) return ks; }
    return null;
  }
  function commandRows() {
    if (!PHR.size) buildCommands();
    return B.X.map(x => { const m = MAN[x.k] || []; const en = m.filter(p => !/[؀-ۿ]/.test(p)); const ar = m.filter(p => /[؀-ۿ]/.test(p));
      return { k: x.k, en: (en.length ? en.join(' / ') : 'show me ' + x.en.toLowerCase().replace(/\(.*?\)/, '').trim()), ar: (ar.length ? ar.join(' / ') : 'وريني ' + x.ar.replace(/\(.*?\)/, '').trim()), name: x.en, cat: x.c }; });
  }

  // =====================================================================
  // ARABIC VOICE with ElevenLabs (English keeps the voice you have now)
  // every Arabic sentence is saved on the phone, so repeats cost nothing and work offline
  // =====================================================================
  const VDB = (() => {
    let db = null;
    const open = () => db ? Promise.resolve(db) : new Promise((res, rej) => { const r = indexedDB.open('bkr-voice', 1); r.onupgradeneeded = () => r.result.createObjectStore('a'); r.onsuccess = () => { db = r.result; res(db); }; r.onerror = () => rej(r.error); });
    const get = async k => { const d = await open(); return new Promise(res => { const q = d.transaction('a').objectStore('a').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); };
    const put = async (k, v) => { const d = await open(); return new Promise(res => { const t = d.transaction('a', 'readwrite'); t.objectStore('a').put(v, k); t.oncomplete = res; t.onerror = res; }); };
    return { get, put };
  })();
  async function elevenBuf(text, ac) {
    const key = S.elVoice + '|' + S.elModel + '|' + text;
    let bytes = null; try { bytes = await VDB.get(key); } catch (e) {}
    if (!bytes) {
      if (!navigator.onLine) throw new Error('offline');
      const r = await fetch('https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(S.elVoice) + '?output_format=mp3_44100_128', {
        method: 'POST', headers: { 'xi-api-key': S.elKey, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg' },
        body: JSON.stringify({ text, model_id: S.elModel, voice_settings: { stability: .6, similarity_boost: .75, style: 0, use_speaker_boost: true } }) });
      if (!r.ok) throw new Error('ElevenLabs ' + r.status + ': ' + (await r.text()).slice(0, 140));
      bytes = await r.arrayBuffer(); try { await VDB.put(key, bytes); } catch (e) {}
    }
    return await ac.decodeAudioData(bytes.slice(0));
  }

  // =====================================================================
  // TEST PANEL IN TABS
  // =====================================================================
  function buildTabs(extra) {
    const demo = $('demo'); if (!demo || demo.querySelector('.bx-tabs')) return;
    const head = demo.querySelector('.sh');
    const tabs = [['games', '🎮 Games'], ['anim', '😀 Animations'], ['people', '🙋 People'], ['features', '📷 Features'], ['robot', '🤖 Robot'], ['cmds', '🗣 Commands']];
    const bar = document.createElement('div'); bar.className = 'grid bx-tabs'; bar.style.cssText = 'position:sticky;top:0;z-index:2;background:inherit;padding:6px 0';
    const panes = {}; tabs.forEach(([k]) => { const p = document.createElement('div'); p.dataset.pane = k; panes[k] = p; });
    let cur = null;
    [...demo.children].forEach(el => {
      if (el === head) return;
      if (el.classList.contains('sub')) { const tx = el.textContent.toLowerCase(); cur = /game/.test(tx) ? 'games' : /express|talk|animation/.test(tx) ? 'anim' : 'robot'; if (/express/.test(tx)) el.textContent = 'Animations (' + B.X.length + ')'; }
      if (el.dataset && el.dataset.tab) { panes[el.dataset.tab].append(el); return; }
      panes[cur || 'robot'].append(el);
    });
    (extra || []).forEach(([tab, el]) => { if (tab === 'games') panes.games.prepend(el); else panes[tab].append(el); });
    const show = k => { tabs.forEach(([t]) => { panes[t].hidden = t !== k; }); bar.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.t === k)); try { localStorage.setItem('bkr-tab', k); } catch (e) {} if (k === 'cmds') fillCmds(panes.cmds); };
    tabs.forEach(([k, l]) => { const b = document.createElement('button'); b.className = 'pill'; b.dataset.t = k; b.textContent = l; b.onclick = () => show(k); bar.append(b); });
    head.after(bar); let last = bar; tabs.forEach(([k]) => { last.after(panes[k]); last = panes[k]; });
    let saved = 'anim'; try { saved = localStorage.getItem('bkr-tab') || 'anim'; } catch (e) {}
    show(panes[saved] ? saved : 'anim');
  }
  function fillCmds(p) {
    if (p.dataset.done) return; p.dataset.done = '1';
    const rows = commandRows();
    const fixed = [
      ['Let\'s study', 'يلا نذاكر', 'study'], ['Let\'s dance', 'ارقص / يلا نرقص', 'dance + music'], ['Bubble gum', 'لبانة', 'gum'], ['Pen mode', 'القلم', 'pen'], ['Programmer mode', 'وضع المبرمج', 'programmer'],
      ['Press conference', 'مؤتمر صحفي', 'press'], ['Interview demo', 'ديمو المؤتمر', 'journalist + answer'], ['Pharaoh', 'فرعون', 'pharaoh'], ['Astronaut', 'رائد فضاء', 'astronaut'], ['Al Ahly', 'الأهلي', 'ahly'],
      ['Snorkel', 'غطس', 'snorkel'], ['Magician', 'ساحر', 'magician'], ['Scientist', 'عالم', 'scientist'], ['Take a photo', 'خد صورة / صورني', 'photo'], ['Record a video', 'سجل فيديو', 'video'],
      ['We have a new friend', 'عندنا صاحب جديد', 'new friend'], ['Who am I?', 'أنا مين؟', 'recognise'], ['Explore', 'استكشف', '360° look'], ['What do you see?', 'شايف إيه؟', 'look'], ['Desk mode', 'وضع المكتب', 'clock'],
      ['Controller', 'وضع التحكم', 'drive'], ['Follow my hand', 'تابع إيدي', 'hand follow'], ['Head games / Snake / Flappy bird…', 'ألعاب الراس / التعبان…', 'games'], ['Let\'s play', 'يلا نلعب', 'voice games'], ['End game', 'انهي اللعبة', 'end'],
      ['Smile and laugh and wink', 'ابتسم واضحك وغمز', 'a show: one after the other'],
    ];
    let h = '<div class="sub">Main commands</div><table style="width:100%;border-collapse:collapse;font-size:13px">';
    const tr = (a, b2, c) => '<tr><td style="padding:5px;border-bottom:1px solid #3A3326">' + a + '</td><td style="padding:5px;border-bottom:1px solid #3A3326;direction:rtl;text-align:right">' + b2 + '</td><td style="padding:5px;border-bottom:1px solid #3A3326;color:#A99F8A">' + c + '</td></tr>';
    fixed.forEach(r => h += tr(r[0], r[1], r[2])); h += '</table><div class="sub">Every animation (' + rows.length + ')</div><table style="width:100%;border-collapse:collapse;font-size:13px">';
    rows.forEach(r => h += tr(r.en, r.ar, r.name)); h += '</table>';
    p.innerHTML = h;
  }

  // =====================================================================
  // VOICE COMMANDS (checked before everything else in the app)
  // =====================================================================
  const MODE_WORDS = [
    ['gum', /bubble ?gum|chew(ing)? gum|\bgum\b/, /لبانه|لبان|علك/, ["Bubble gum time! Chew, chew… blow!", 'وقت اللبانة! بمضغ… وهنفخ!']],
    ['pen', /pen mode|thinking mode|pen in (your|his) mouth|\bthe pen\b/, /القلم|وضع التفكير/, ['Let me think… with my pen.', 'استنى أفكر… بالقلم.']],
    ['programmer', /programmer|coding mode|code mode|start coding|laptop mode|hacker/, /مبرمج|برمج|وضع البرمجه/, ['Programmer mode! Let me write some code.', 'وضع المبرمج! هكتب شوية كود.']],
    ['pharaoh', /pharaoh|pharoah|king tut|ancient egypt/, /فرعون|فراعنه/, ['I am King BKR the First, pharaoh of the desk!', 'أنا الملك بكر الأول، فرعون المكتب!']],
    ['astronaut', /astronaut|space mode|outer space|go to space/, /رائد فضاء|الفضاء/, ['BKR to Earth: I am in space!', 'بكر بيكلم الأرض: أنا في الفضاء!']],
    ['ahly', /al ?ahly|ahly|football mode|soccer mode/, /الاهلي|اهلي|وضع الكوره/, ['Ahly! Ahly! The club of the century!', 'أهلي! أهلي! نادي القرن!']],
    ['snorkel', /snorkel|underwater|diving|swim mode/, /غطس|تحت المي|غوص/, ['Ready for a short underwater adventure!', 'جاهز لمغامرة صغيرة تحت المية!']],
    ['magician', /magic|magician|abracadabra/, /ساحر|سحر|العاب سحريه/, ['Abracadabra! Watch my eyes…', 'أبرا كادابرا! بص على عينيا…']],
    ['scientist', /scientist|lab mode|experiment|science mode/, /عالم|المعمل|تجربه/, ['Science time! Nothing can go wrong… right?', 'وقت العلوم! مفيش حاجة هتبوظ… صح؟']],
  ];
  function local(text, t, ar) {
    lastAct = performance.now();
    // flows that are waiting for a word
    if (Beat.on && /\b(stop|enough)\b|(وقف|خلاص|كفايه|بطل)/.test(t)) { Beat.stop(); return R(L('Okay, music off.', 'تمام، وقفت المزيكا.', ar), 'content'); }
    if (handFollowUntil > performance.now() && /\b(stop|enough)\b|(وقف|خلاص|كفايه)/.test(t)) { stopHandFollow(); return R(L('Okay, I stopped.', 'تمام، وقفت.', ar), 'neutral'); }
    if (/\b(dance|let'?s dance)\b/.test(t) && !/(stop|don'?t)/.test(t) || /(ارقص|نرقص)/.test(t)) { if (!B.Music.list().length) return R(L('Let\'s dance!', 'يلا نرقص!', ar), 'dance', { hold: -1, after: () => Beat.start(30) }); }
    if (HG.game && /\b(end|stop|exit|quit|finish|close|and)( the)? game\b|^stop$|^exit$|game over/.test(t) || HG.game && /(خلاص|انهي اللعبه|اقفل اللعبه|كفايه)/.test(t)) { endGame(true); return R(L('Game over! Good game.', 'خلصت اللعبة! لعبة حلوة.', ar), 'proud'); }
    if (rec && /stop|ستوب|وقف|خلاص/.test(t)) { stopVideo(); return R(L('Stopped recording.', 'وقفت التسجيل.', ar), 'happy'); }
    if (photoOpen && /\b(save|keep)\b|(احفظ|خليها)/.test(t)) { setTimeout(() => photoDone(true), 50); return R(L('Okay!', 'ماشي!', ar), 'happy'); }
    if (photoOpen && /\b(delete|remove)\b|(امسح|امسحها|شيلها)/.test(t)) { setTimeout(() => photoDone(false), 50); return R(L('Okay…', 'ماشي…', ar), 'sad'); }
    // camera
    if (/\b(record|film|shoot) (a )?(video|me)|start recording|video for me/.test(t) || /(سجل|صور|اعمل) ?(لي)? ?(فيديو)|صورني فيديو/.test(t)) return R(L('Let\'s make a video!', 'يلا نصور فيديو!', ar), 'excited', { after: startVideo });
    if (/\b(take|snap) (a |another )?(photo|picture|pic|selfie)|photo for me|picture for me|^selfie$/.test(t) || /(خد|خدلي|اخد|صورني|اعمل) (صوره|سيلفي)|^صورني$|صورني/.test(t)) return R(L('Okay! Get ready.', 'حاضر! استعد.', ar), 'excited', { after: takePhoto });
    if (/\b(show|open) (me )?(the |my )?(gallery|photos|pictures|videos)\b/.test(t) || /(افتح|وريني) (المعرض|الصور|الفيديوهات)/.test(t)) return R(L('Here are our photos!', 'دي صورنا!', ar), 'happy', { after: gallery });
    // friends
    if (/new friend|meet (my|a) friend|this is my friend/.test(t) || /(صاحب|صديق|صاحبه) (جديد|جديده)|عندنا (صاحب|ضيف)/.test(t)) return R(L('A new friend!', 'صاحب جديد!', ar), 'excited', { after: newFriend });
    if (/\b(show|open) (me )?(my |your )?friends\b|friends list/.test(t) || /(وريني|افتح) (صحابك|صحابي|الاصدقاء)/.test(t)) return R(L('These are my friends!', 'دول صحابي!', ar), 'love', { after: friendsList });
    if (friends.length && (/\b(who am i|do you know me|do you remember me|who is this)\b/.test(t) || /(انا مين|انت عارفني|فاكرني|مين ده)/.test(t))) return { reply: '', emotion: 'scanning', action: { type: 'none' }, after: async () => { const r = await whoIsThis(); if (r && r.f) talk(L('You are ' + r.f.name + '! Of course I remember you.', 'إنت ' + r.f.name + '! طبعًا فاكرك.', ar), 'joy', 2500); else talk(L('Hmm, I don\'t know you yet. Say: we have a new friend!', 'لسه معرفكش. قول: عندنا صاحب جديد!', ar), 'curious', 2500); } };
    // explore & seeing
    if (!/(on your own|by yourself|auto|alone|لوحدك)/.test(t) && /\b(explore|look around|scan the room|what'?s around you)\b/.test(t) || /(استكشف|بص حواليك|لف وشوف)/.test(t)) return R(L('Exploring!', 'يلا نستكشف!', ar), 'excited', { after: () => explore(true) });
    if (/what (do|can) you see|what'?s in front of you|what is this/.test(t) || /(شايف ايه|بتشوف ايه|ايه اللي قدامك|ايه ده)/.test(t)) return R(L('Let me look!', 'استنى أبص!', ar), 'curious', { after: () => explore(false) });
    if (/how many (people|persons|faces) (do you see|are there|can you see)/.test(t) || /(كام (شخص|واحد|حد)|شايف كام)/.test(t)) { const n = window.BKRVision ? BKRVision.state.faces | 0 : 0; return R(n ? L('I can see ' + n + (n > 1 ? ' people.' : ' person.'), 'شايف ' + n + (n > 1 ? ' أشخاص.' : ' شخص.'), ar) : L('I can\'t see anyone right now.', 'مش شايف حد دلوقتي.', ar), n ? 'curious' : 'sad'); }
    if (/\bcan you see me\b/.test(t) || /(انت شايفني|شايفني)/.test(t)) { const s = window.BKRVision && BKRVision.state.found; return R(s ? L('Yes! I can see you right in front of me.', 'أيوه! شايفك قدامي.', ar) : L('Not right now. Come in front of my camera!', 'لأ دلوقتي. تعالى قدام الكاميرا!', ar), s ? 'joy' : 'curious'); }
    // head games
    if (/\b(play )?snake\b/.test(t) || /(التعبان|سنيك|الثعبان)/.test(t)) return R(L('Snake! Use your head!', 'التعبان! استخدم راسك!', ar), 'excited', { after: () => startGame('snake') });
    if (/flappy|flappy bird/.test(t) || /(فلابي|العصفوره)/.test(t)) return R(L('Flappy BKR!', 'فلابي بكر!', ar), 'excited', { after: () => startGame('flappy') });
    if (/breakout|brick(s)? game/.test(t) || /(الطوب|بريك اوت)/.test(t)) return R(L('Breakout!', 'يلا نكسّر الطوب!', ar), 'excited', { after: () => startGame('breakout') });
    if (/staring contest|don'?t blink|blink game/.test(t) || /(مين يرمش|متغمضش|لعبه الرمش)/.test(t)) return R(L('Staring contest! Don\'t blink!', 'تحدي الرمش! متغمّضش!', ar), 'ready', { after: () => startGame('stare') });
    if (/copy my face|copy the face|face game|simon says/.test(t) || /(قلد الوش|قلد وشي|لعبه الوش)/.test(t)) return R(L('Copy my face!', 'قلّد الوش!', ar), 'excited', { after: () => startGame('copy') });
    if (/\bdodge\b/.test(t) || /(اهرب|لعبه التفادي)/.test(t)) return R(L('Dodge game!', 'لعبة التفادي!', ar), 'excited', { after: () => startGame('dodge') });
    if (/head games?|face games?|camera games?/.test(t) || /(العاب الراس|العاب الوش|العاب الكاميرا)/.test(t)) return R(L('Head games!', 'ألعاب الراس!', ar), 'excited', { after: headGamesMenu });
    // desk mode & controller
    if (/desk mode|clock mode|show (me )?the (clock|time)|study clock/.test(t) || /(وضع المكتب|اعرض الساعه|وريني الساعه)/.test(t)) return R(L('Desk mode. I\'ll keep the time for you.', 'وضع المكتب. هعرضلك الساعة.', ar), 'content', { after: deskMode });
    if (/controller|remote control|drive mode|let me drive|rc mode/.test(t) || /(وضع التحكم|ريموت|اسوقك|عايز اسوق|سواقه|سوقني)/.test(t)) return R(L('You drive! Be gentle with me.', 'إنت اللي هتسوق! براحة عليا.', ar), 'excited', { after: controller });
    if (/follow my hand/.test(t) || /(تابع ايدي|امشي ورا ايدي)/.test(t)) return R(L('Okay! Show me your hand, I will follow it.', 'ماشي! وريني إيدك وهمشي وراها.', ar), 'focused', { after: () => handFollow(30) });
    if (/\bweather\b/.test(t) || /(الجو|الطقس|درجه الحراره)/.test(t)) return { reply: '', emotion: 'thinking', action: { type: 'none' }, after: async () => { const r = await weather(ar); talk(r.reply, r.emotion, 3000); } };
    // press conference
    if (/future of robotics|robots? in egypt|robotics in egypt/.test(t) || /(مستقبل الروبوتات|الروبوتات في مصر)/.test(t)) return R(ar ? PRESS_ANSWER_AR : PRESS_ANSWER_EN, 'press', { hold: -1 });
    if (/interview demo|journalist|demo interview/.test(t) || /(ديمو المؤتمر|الصحفي يسأل)/.test(t)) return { reply: '', emotion: 'press', action: { type: 'none' }, hold: -1, after: interviewDemo };
    if (/press conference|interview mode|start the interview|news mode/.test(t) || /(مؤتمر صحفي|لقاء صحفي|لقاء تلفزيوني|مؤتمر)/.test(t)) return R(L('Good evening everyone, and welcome to BKR\'s first press conference! Questions, please.', 'مساء الخير يا جماعة، وأهلًا بيكم في أول مؤتمر صحفي لبكر! اتفضلوا الأسئلة.', ar), 'press', { hold: -1 });
    if (/(end|stop|close) the (press conference|interview)|thank you everyone/.test(t) || /(انهي المؤتمر|شكرا يا جماعه)/.test(t)) return R(L('Thank you all! No more questions, BKR needs his tea.', 'شكرًا ليكم! كفاية أسئلة، بكر محتاج الشاي بتاعه.', ar), 'thanks');
    // the 10 modes
    for (const [k, en, arr, lines] of MODE_WORDS) if (en.test(t) || arr.test(t)) { if (k === 'ahly' && /(favou?rite|بتشجع|المفضل)/.test(t)) break; return R(L(lines[0], lines[1], ar), k, { hold: -1 }); }
    // favourites & evaluator questions
    for (const f of FAV) if (f.re.test(t)) return R(ar ? f.ar : f.en, f.emo, { hold: 7000 });
    for (const q of QA) if (q.re.test(t)) return R(ar ? q.ar : q.en, q.emo, { hold: 4500 });
    // one word = one animation, several words = a little show
    const ks = matchCommands(t);
    if (ks) return ks.length === 1 ? R('', ks[0], { hold: 6000 }) : R('', ks[0], { after: () => playSequence(ks) });
    return null;
  }

  // =====================================================================
  // SETTINGS + TEST PANEL buttons
  // =====================================================================
  function injectUI() {
    const sv = $('saveBtn'); if (sv && !$('bxSet')) {
      const box = document.createElement('div'); box.id = 'bxSet';
      const row = (k, label) => '<div class="row"><span>' + label + '</span><input type="checkbox" data-bx="' + k + '"' + (S[k] ? ' checked' : '') + '></div>';
      const num = (k, label, min, max, step, unit) => '<div class="row"><span>' + label + '</span><span class="inline"><input type="number" data-bxn="' + k + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + S[k] + '" style="width:90px"> ' + unit + '</span></div>';
      box.innerHTML = '<div class="sub">Camera (v7)</div>' +
        row('camOn', 'Camera on: eyes follow me, gestures, friends (uses more battery)') + row('flipX', 'Flip left / right (if tracking goes the wrong way)') +
        row('gestures', 'Hand gestures (✌️ photo, 👍, ✋ stop, 🤟)') + row('friendsOn', 'Recognise my friends and greet them') + row('smileBack', 'Smile back when I smile') +
        '<p class="note">Photos, videos, games, Explore and new friends switch the camera on by themselves while they need it.</p>' +
        '<div class="sub">Extras (v7)</div>' +
        row('sfxOn', 'Sound effects with the animations') + num('sfxVol', 'Sound effects volume', 5, 100, 5, '%') +
        row('dreams2', 'Dreams while sleeping') + row('pickup2', 'React when the robot is picked up') + row('backAway', 'Back away when I come too close (body)') +
        num('turn90', 'Time for a 90° turn (Explore)', 200, 4000, 50, 'ms <button class="btn" id="bxT90">Test</button>') + num('kidSpeed', 'Kid mode speed limit (controller)', 20, 100, 5, '%') +
        '<div class="sub">Arabic voice · ElevenLabs (v7)</div>' +
        '<div class="field"><label>ElevenLabs key (stays on this phone)</label><input type="password" data-bxs="elKey" value="" placeholder="' + (S.elKey ? '•••••• saved' : 'paste your key') + '" autocomplete="off"></div>' +
        '<div class="field"><label>Voice ID</label><input data-bxs="elVoice" value="' + S.elVoice + '"></div>' +
        '<div class="field"><label>Model</label><select data-bxs="elModel"><option value="eleven_multilingual_v2">Multilingual v2 (best Arabic)</option><option value="eleven_flash_v2_5">Flash v2.5 (faster, half the credits)</option></select></div>' +
        '<div class="inline"><button class="btn" id="bxElTest">Test Arabic voice</button><button class="btn" id="bxElClear">Remove key</button></div>' +
        '<p class="note">Only Arabic replies use it; English keeps your current voice. The robot effect is added on top. Every Arabic sentence is saved on the phone, so repeated lines cost nothing and also work offline. Without a key BKR uses the normal voice.</p>' +
        '<p class="note">Put a picture called <b>ahly.png</b> next to index.html on GitHub and BKR shows it when he talks about Al Ahly.</p>';
      sv.parentElement.before(box);
      box.querySelector('[data-bxs=elModel]').value = S.elModel;
      box.querySelectorAll('[data-bx]').forEach(el => el.onchange = () => {
        S[el.dataset.bx] = el.checked; B.saveS(); const k = el.dataset.bx;
        if (k === 'camOn' || k === 'gestures') { if (!S.camOn || !S.gestures) { if (window.BKRVision && !handFollowUntil) BKRVision.stopHands(); } B.Cam.ensureForTracking(); }
      });
      box.querySelectorAll('[data-bxn]').forEach(el => el.onchange = () => { S[el.dataset.bxn] = +el.value; B.saveS(); });
      box.querySelectorAll('[data-bxs]').forEach(el => el.onchange = () => { const v = el.value.trim(); if (el.dataset.bxs === 'elKey' && !v) return; S[el.dataset.bxs] = v; B.saveS(); if (el.dataset.bxs === 'elKey') { el.value = ''; el.placeholder = '•••••• saved'; } });
      $('bxT90').onclick = () => { B.closeSheets(); turn(1, S.turn90); };
      $('bxElTest').onclick = async () => { const k = box.querySelector('[data-bxs=elKey]'); if (k.value.trim()) { S.elKey = k.value.trim(); B.saveS(); k.value = ''; k.placeholder = '•••••• saved'; } if (!S.elKey) { B.sysMsg('Paste an ElevenLabs key first.', 3000); return; } B.closeSheets(); await talk('أهلًا! أنا بكر، روبوت مصري معمول في أسيوط.', 'happy', 1500); };
      $('bxElClear').onclick = () => { S.elKey = ''; B.saveS(); const k = box.querySelector('[data-bxs=elKey]'); k.placeholder = 'paste your key'; B.sysMsg('ElevenLabs key removed.', 2500); };
    }
    const demo = $('demo'); if (demo && !$('bxTest')) {
      const btn = (id, label) => '<button class="pill" data-bxa="' + id + '">' + label + '</button>';
      const sec = (tab, title, html) => { const d = document.createElement('div'); d.dataset.tab = tab; d.innerHTML = '<div class="sub">' + title + '</div><div class="grid">' + html + '</div>'; return [tab, d]; };
      const extra = [
        sec('games', 'Head &amp; face games', btn('snake', 'Snake') + btn('flappy', 'Flappy BKR') + btn('breakout', 'Breakout') + btn('stare', 'Staring contest') + btn('copy', 'Copy my face') + btn('dodge', 'Dodge')),
        sec('people', 'Friends', btn('friend', '🙋 New friend') + btn('friends', '👥 My friends') + btn('who', '❓ Who am I?')),
        sec('features', 'Camera', btn('photo', '📸 Take a photo') + btn('video', '🎥 Record video') + btn('gallery', '🖼 Gallery') + btn('explore', '🧭 Explore 360°') + btn('look', '👀 What do you see') + btn('hand', '✋ Follow my hand')),
        sec('features', 'Show', btn('interview', '🎤 Interview demo') + btn('desk', '🕒 Desk clock') + btn('ctl', '🎮 Phone controller') + btn('blaster', '💥 Blasters') + btn('beat', '🥁 Dance beat')),
      ];
      extra[0][1].id = 'bxTest';
      const act = { photo: takePhoto, video: startVideo, gallery, friend: newFriend, friends: friendsList, who: async () => { B.closeSheets(); const r = await whoIsThis(); talk(r && r.f ? L('You are ' + r.f.name + '!', 'إنت ' + r.f.name + '!') : L('I don\'t know you yet.', 'لسه معرفكش.'), r && r.f ? 'joy' : 'curious', 2500); },
        explore: () => explore(true), look: () => explore(false), interview: interviewDemo, desk: deskMode, ctl: controller, blaster: () => { B.closeSheets(); blaster(); }, hand: () => handFollow(30), beat: () => { B.closeSheets(); Beat.on ? Beat.stop() : Beat.start(30); } };
      Object.keys(GAMES).forEach(k => act[k] = () => startGame(k));
      extra.forEach(([, el]) => el.querySelectorAll('[data-bxa]').forEach(b => b.onclick = () => { const f = act[b.dataset.bxa]; if (f) f(); }));
      buildTabs(extra);
    }
  }
  injectUI();
  loadFriends();
  // start hand gestures once the camera is running
  setInterval(() => { if (S.camOn && S.gestures && B.Cam.stream && window.BKRVision && BKRVision.state.ready && !BKRVision.handsRunning && !HG.game) startHands(); }, 5000);

  return { local, identity, drawFace, blaster, elevenBuf, SFX, Beat, gameActive: () => !!HG.game, endGame: () => endGame(), startGame, takePhoto, startVideo, stopVideo, newFriend, explore, deskMode, controller, interviewDemo, gallery, friendsList, headGamesMenu };
})();
