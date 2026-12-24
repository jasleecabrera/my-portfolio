/* The tools, in 3D: a glass box of capsules, drawn with three.js. Each capsule holds one logo from the list in index.html (.tools).
   You look into the box through its front, so it shifts a little as you scroll or move the mouse. Grab a ball to throw it, tap it to spin it.
   With no 3D on the device the plain list in style.css shows instead. */
(() => {
  const $ = s => document.querySelector(s), tray = $('.tray'); if (!tray) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, list = [...tray.querySelectorAll('.tools li')], tip = $('.tray-head p');
  if (calm) tip.remove();
  for (const li of list) li.addEventListener('pointerdown', () => { $('.name').textContent = li.textContent; }); /* on phones the name shows under the balls */
  if (!window.THREE || typeof LOGOS === 'undefined' || !$('#gl')) { tip.remove(); return; } /* #gl: the claw machine is there, so 3D works */
  const T = THREE, BAR = 46, DEPTH = 3.3, FAR = 14, FRONT = -1.04, REAR = -1.62, SPLIT = Math.PI * .6, TILE = 1.04, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  tray.classList.add('live');

  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  let ren, scene, cam, sun, room = {}, balls = [], w = 0, h = 0, r = 80, W = 14, H = 5, seen = false, on = false, ready = false, still = 0, last = 0;
  const eye = { x: 0, y: 3, tx: 0, ty: 3 }, mouse = { x: 0, y: 0, in: false };
  const giveUp = () => { ready = false; canvas.remove(); tray.classList.remove('live', 'deep'); tip.remove(); };

  /* ---------- Building ---------- */
  const gloss = (color, o) => new T.MeshPhysicalMaterial({ color, roughness: .5, clearcoat: .3, clearcoatRoughness: .42, ...o });
  const add = (to, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = cast; to.add(m); return m; };
  const paint = (a, b, draw) => { const c = document.createElement('canvas'); c.width = a; c.height = b; draw(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  /* Every point takes its colour from the same spot of the logo picture, on the sides too */
  const flat = { generateTopUV: (g, v, a, b, c) => [a, b, c].map(i => new T.Vector2(v[i * 3], v[i * 3 + 1])), generateSideWallUV: (g, v, a, b, c, d) => [a, b, c, d].map(i => new T.Vector2(v[i * 3], v[i * 3 + 1])) };
  const thick = (shape, depth, bevel) => new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 12, UVGenerator: flat });
  function tile() {
    const s = new T.Shape(), a = TILE / 2, q = TILE * .225;
    s.moveTo(-a + q, -a); s.lineTo(a - q, -a); s.absarc(a - q, -a + q, q, -Math.PI / 2, 0); s.lineTo(a, a - q); s.absarc(a - q, a - q, q, 0, Math.PI / 2); s.lineTo(-a + q, a); s.absarc(-a + q, a - q, q, Math.PI / 2, Math.PI); s.lineTo(-a, -a + q); s.absarc(-a + q, -a + q, q, Math.PI, Math.PI * 1.5);
    return thick(s, .13, .03);
  }
  const raised = key => thick(LOGOS[key].map(rings => { const [s, ...holes] = rings.map((p, i) => { const path = i ? new T.Path() : new T.Shape(), pts = []; for (let n = 0; n < p.length; n += 2) pts.push(new T.Vector2(p[n] / 2000 * TILE, p[n + 1] / 2000 * TILE)); path.setFromPoints(pts); return path; }); s.holes = holes; return s; }), .06, .008);
  /* The name follows the curve of the bowl */
  function band() {
    const g = new T.PlaneGeometry(1, 1, 32, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const lon = p.getX(i) * 1.9, lat = -.62 + p.getY(i) * .42; p.setXYZ(i, Math.sin(lon) * Math.cos(lat) * 1.006, Math.sin(lat) * 1.006, Math.cos(lon) * Math.cos(lat) * 1.006); }
    g.computeVertexNormals(); return g;
  }
  const picture = src => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });

  async function build() {
    try { ren = new T.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { giveUp(); return; }
    canvas.addEventListener('webglcontextlost', giveUp);
    ren.toneMapping = T.NoToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(); const pm = new T.PMREMGenerator(ren); scene.environment = pm.fromScene(new T.RoomEnvironment(), .02).texture; scene.environmentIntensity = .5; pm.dispose();
    sun = new T.DirectionalLight('#fff', 1.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 5; scene.add(sun, sun.target);
    /* The box */
    const wall = gloss('#fff', { envMapIntensity: .55, emissive: '#1E86E8', emissiveIntensity: .22, map: paint(8, 256, x => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#8FD3FF'); g.addColorStop(.55, '#58B4F7'); g.addColorStop(1, '#3C97EE'); x.fillStyle = g; x.fillRect(0, 0, 8, 256); }) }), plane = new T.PlaneGeometry(1, 1), side = wall.clone(); side.emissive.set('#5DB9F6'); side.emissiveIntensity = .5;
    room = { back: add(scene, plane, wall), left: add(scene, plane, side), right: add(scene, plane, side), floor: add(scene, plane, gloss('#3F86F5', { envMapIntensity: .6 })) }; for (const k in room) room[k].castShadow = false;
    room.left.rotation.y = Math.PI / 2; room.right.rotation.y = -Math.PI / 2; room.floor.rotation.x = -Math.PI / 2;
    /* The capsules */
    const colors = { blue: '#2458E6', navy: '#14257F', sky: '#4FB9F7', green: '#5CCB55' }, bowls = {}, floors = {}; for (const k in colors) { bowls[k] = gloss(colors[k], { side: T.DoubleSide }); floors[k] = gloss(new T.Color(colors[k]).multiplyScalar(.6)); }
    const ry = Math.cos(SPLIT), rr = Math.sin(SPLIT), geo = { bowl: new T.SphereGeometry(1, 48, 22, 0, Math.PI * 2, SPLIT, Math.PI - SPLIT), dome: new T.SphereGeometry(1, 48, 28, 0, Math.PI * 2, 0, SPLIT), rim: new T.TorusGeometry(rr, .05, 12, 64), floor: new T.CylinderGeometry(rr, rr, .03, 48), tile: tile(), band: band() }, white = gloss('#F7FAFF');
    const clear = new T.MeshPhysicalMaterial({ color: '#fff', transparent: true, opacity: .07, roughness: .16, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: 1.1, depthWrite: false });
    clear.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float side = 1. - saturate(dot(normalize(normal), normalize(vViewPosition))), rim = pow(side, 2.6);
      vec3 glint = max(outgoingLight - totalDiffuse, vec3(0.)) * smoothstep(.2, .5, side); /* no shine right over the logo */ outgoingLight += vec3(.5) * rim;
      diffuseColor.a = saturate(diffuseColor.a + rim * .55 + dot(glint, vec3(.3)));
      #include <opaque_fragment>`); };
    const pics = await Promise.all([...list.map(li => picture(li.querySelector('img').src)), document.fonts.load('700 48px Geist')]);
    balls = list.map((el, i) => {
      const g = new T.Group(), body = new T.Group(), kind = el.className, key = el.querySelector('img').src.split('/').pop().replace('.webp', ''), name = el.textContent; scene.add(g); g.add(body);
      add(body, geo.bowl, bowls[kind]); add(body, geo.floor, floors[kind], 0, ry - .015, 0); add(body, geo.rim, white, 0, ry, 0).rotation.x = Math.PI / 2;
      if (pics[i]) {
        const map = paint(256, 256, x => { x.drawImage(pics[i], -40, -40, 336, 336); x.drawImage(pics[i], 0, 0, 256, 256); }); map.repeat.set(1 / TILE, 1 / TILE); map.offset.set(.5, .5);
        const skin = gloss('#fff', { map, roughness: .6, clearcoat: .12, specularIntensity: .35 }), stand = new T.Group(); stand.position.set(0, ry + .02 + TILE / 2, -.06); stand.scale.setScalar(.97); body.add(stand); add(stand, geo.tile, skin, 0, 0, -.1); if (LOGOS[key]) add(stand, raised(key), skin, 0, 0, .062);
      }
      const tag = add(body, geo.band, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: paint(640, 128, x => { x.fillStyle = kind === 'sky' || kind === 'green' ? '#07123F' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 70px Geist, system-ui, sans-serif'; x.fillText(name, 320, 68); }) }), 0, 0, 0, false); tag.renderOrder = 1;
      add(body, geo.dome, clear, 0, 0, 0, false).renderOrder = 4; g.rotation.order = 'YXZ';
      const lean = k => Math.sin(i * k + 1.3); /* everyone rests at a slightly different angle */
      return { el, i, g, tag, x: 0, y: 99, z: -1.5, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, roll: 0, wy: 0, wp: 0, wr: 0, ly: lean(2.1) * .22, lp: .06 + lean(3.7) * .07, lr: lean(5.3) * .15, held: null, hot: 0, near: false };
    });
    tray.prepend(canvas); tray.classList.add('deep'); fit();
    for (const b of balls) { const cols = Math.max(3, Math.floor((W - 1) / 2.1)), n = b.i % cols, row = Math.floor(b.i / cols); b.x = -W / 2 + 1 + (W - 2) * (n + .5) / cols + (row % 2 ? .3 : -.3); b.y = H + 1.4 + row * 2.3 + b.i % 2 * .5; b.z = FRONT - b.i % 2 * .5; b.vx = (b.i % 5 - 2) * .5; }
    if (ren.compileAsync) await ren.compileAsync(scene, cam);
    ready = true;
    if (calm) { for (let n = 0; n < 1500; n++) move(1 / 240); place(); ren.render(scene, cam); } else start();
  }

  /* ---------- Size ---------- */
  function fit() {
    w = tray.clientWidth; h = tray.clientHeight - BAR; if (!ren || !w) return;
    const phone = w < 560; r = clamp(Math.sqrt(w * h / list.length) * (phone ? .43 : .42), 40, 84); W = w / r; H = h / r;
    ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.setSize(w, h, false); tray.style.setProperty('--b', r * 2 + 'px');
    const high = H + 8; room.back.scale.set(W, high, 1); room.back.position.set(0, high / 2, -DEPTH); for (const [k, s] of [['left', -1], ['right', 1]]) { room[k].scale.set(DEPTH, high, 1); room[k].position.set(s * W / 2, high / 2, -DEPTH / 2); } room.floor.scale.set(W, DEPTH, 1); room.floor.position.set(0, 0, -DEPTH / 2);
    sun.position.set(-W * .28, H + 9, 9); sun.target.position.set(0, H * .3, -DEPTH / 2); const s = Math.max(W, H) / 2 + 2; Object.assign(sun.shadow.camera, { left: -s, right: s, top: H * .8 + 2, bottom: -H * .8 - 2, near: 1, far: 40 }); sun.shadow.camera.updateProjectionMatrix();
    for (const b of balls) { b.tag.visible = !phone; b.x = clamp(b.x, -W / 2 + 1, W / 2 - 1); }
    look(); eye.x = eye.tx; eye.y = eye.ty;
    if (calm && ready) { for (let n = 0; n < 900; n++) move(1 / 240); place(); ren.render(scene, cam); } else start();
  }
  /* Where you look from: above while the box comes up the screen, level when it leaves, and a little to the side with the mouse */
  function look() {
    const q = tray.getBoundingClientRect(), s = calm ? .2 : clamp((q.top + q.height / 2 - innerHeight / 2) / innerHeight, -1, 1);
    eye.tx = mouse.in ? mouse.x * 2.2 : 0; eye.ty = H * .62 + s * 4.5 + (mouse.in ? mouse.y * 1.1 : 0);
  }

  /* ---------- Movement ---------- */
  function move(dt) {
    for (const b of balls) {
      if (b.held) { const k = (FAR - FRONT) / FAR, tx = clamp(eye.x + (b.held.x - eye.x) * k, -W / 2 + 1, W / 2 - 1), ty = Math.max(1, eye.y + (b.held.y - eye.y) * k); b.vx = (tx - b.x) * 16; b.vy = (ty - b.y) * 16; b.vz = (FRONT - b.z) * 10; } else b.vy -= 25 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.on = false;
      const side = W / 2 - 1; if (b.x < -side) { b.x = -side; b.vx = Math.abs(b.vx) * .5; } if (b.x > side) { b.x = side; b.vx = -Math.abs(b.vx) * .5; }
      if (b.z > FRONT) { b.z = FRONT; b.vz = -Math.abs(b.vz) * .4; } if (b.z < REAR) { b.z = REAR; b.vz = Math.abs(b.vz) * .4; }
      if (b.y < 1) { b.y = 1; b.vy = b.vy < -1 ? -b.vy * .4 : 0; b.on = true; }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= 4.16) continue;
      const d = Math.sqrt(d2) || 1, o = 2.04 - d, nx = dx / d, ny = dy / d, nz = dz / d, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz, p = o * .45;
      if (!a.held) { a.x -= nx * p; a.y -= ny * p; a.z -= nz * p; } if (!b.held) { b.x += nx * p; b.y += ny * p; b.z += nz * p; } a.on = b.on = true;
      if (v < 0) { const k = v * (v < -1.2 ? .68 : .5); a.vx += nx * k; a.vy += ny * k; a.vz += nz * k; b.vx -= nx * k; b.vy -= ny * k; b.vz -= nz * k; }
    }
    for (const b of balls) {
      if (b.on && !b.held) { const slow = Math.hypot(b.vx, b.vy, b.vz) < 1.2, k = 1 - (slow ? 9 : 1.6) * dt; b.vx *= k; b.vz *= k; if (slow) b.vy *= k; }
      /* Rolling turns the ball; the heavy bowl then swings it upright again, facing you */
      const face = Math.atan2(eye.x - b.x, FAR - b.z) * .55, m = mouse.in && !b.held, ty = b.ly * (m ? .35 : 1) + face + (m ? clamp((mouse.px - b.x) * .11, -.5, .5) : 0), tp = b.lp + (m ? clamp((b.y - mouse.py) * .07, -.25, .25) : 0);
      const spin = Math.min(1, Math.abs(b.vx) / 2) * 7 * dt; b.wr += (-b.vx * .9 - b.wr) * spin; b.wp += (b.vz * .8 - b.wp) * Math.min(1, Math.abs(b.vz) / 2) * 5 * dt;
      b.wr -= (Math.sin(b.roll - b.lr) * 42 + b.wr * 4) * dt; b.wp -= (Math.sin(b.pitch - tp) * 48 + b.wp * 6) * dt; b.wy -= (Math.sin(b.yaw - ty) * 40 + b.wy * 5) * dt;
      b.roll += b.wr * dt; b.pitch += b.wp * dt; b.yaw += b.wy * dt;
    }
  }
  function place() {
    const n = .5, f = 60, k = n / FAR; cam.position.set(eye.x, eye.y, FAR);
    cam.projectionMatrix.makePerspective((-W / 2 - eye.x) * k, (W / 2 - eye.x) * k, (H - eye.y) * k, -eye.y * k, n, f); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    for (const b of balls) {
      b.g.position.set(b.x, b.y, b.z); b.g.rotation.set(b.pitch, b.yaw, b.roll); b.g.scale.setScalar(1 + b.hot * .05);
      const s = FAR / (FAR - b.z), px = eye.x + (b.x - eye.x) * s, py = eye.y + (b.y - eye.y) * s; b.el.style.transform = `translate(${(px + W / 2 - 1) * r}px, ${(H - py - 1) * r}px) scale(${s})`; b.el.style.zIndex = Math.round((b.z + DEPTH) * 100);
    }
  }
  function step(t) {
    if (!seen || !ready) { on = false; return; }
    const dt = Math.min(.034, (t - last) / 1000 || .016); last = t; let busy = false;
    look(); const e = 1 - Math.exp(-dt * 7); eye.x += (eye.tx - eye.x) * e; eye.y += (eye.ty - eye.y) * e; if (Math.abs(eye.tx - eye.x) + Math.abs(eye.ty - eye.y) > .01) busy = true;
    for (let n = 0; n < 8; n++) move(dt / 8);
    for (const b of balls) { b.hot += ((b.near || b.held ? 1 : 0) - b.hot) * e; const went = Math.abs(b.x - b.ox) + Math.abs(b.y - b.oy) + Math.abs(b.z - b.oz); b.ox = b.x; b.oy = b.y; b.oz = b.z; if (b.held || !(went < .004) || Math.abs(b.wr) + Math.abs(b.wp) + Math.abs(b.wy) > .04) busy = true; }
    place(); ren.render(scene, cam); still = busy ? 0 : still + 1; if (still > 40) on = false; else requestAnimationFrame(step);
  }
  const start = () => { still = 0; if (on || !seen || !ready || calm) return; on = true; last = performance.now(); requestAnimationFrame(step); };

  /* ---------- Hands ---------- */
  const point = e => { const q = tray.getBoundingClientRect(); return { x: (e.clientX - q.left) / r - W / 2, y: (h - e.clientY + q.top) / r }; };
  list.forEach((el, i) => {
    el.addEventListener('pointerdown', e => { const b = balls[i]; if (!ready || calm) return; el.setPointerCapture(e.pointerId); b.held = point(e); b.from = { x: e.clientX, y: e.clientY, t: e.timeStamp }; start(); });
    el.addEventListener('pointermove', e => { const b = balls[i]; if (b?.held) b.held = point(e); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => { const b = balls[i]; if (!b?.held) return; b.held = null; if (n === 'pointerup' && e.timeStamp - b.from.t < 280 && Math.hypot(e.clientX - b.from.x, e.clientY - b.from.y) < 8) { b.vx = (Math.random() - .5) * 3; b.vy = 9; b.vz = 0; b.wy += 24; } /* a tap: hop and spin */ start(); });
    el.addEventListener('pointerenter', e => { const b = balls[i]; if (b && e.pointerType === 'mouse') { b.near = true; start(); } }); el.addEventListener('pointerleave', () => { const b = balls[i]; if (b) { b.near = false; start(); } });
  });
  tray.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !ready) return; const p = point(e); Object.assign(mouse, { in: true, px: p.x, py: p.y, x: clamp(p.x / W * 2, -1, 1), y: clamp(p.y / H * 2 - 1, -1, 1) }); start(); });
  tray.addEventListener('pointerleave', () => { mouse.in = false; start(); });
  if (!calm) {
    $('.shake').addEventListener('click', () => { for (const b of balls) { b.vy = 9 + Math.random() * 9; b.vx = (Math.random() - .5) * 20; b.vz = (Math.random() - .5) * 8; b.wy += (Math.random() - .5) * 26; } start(); });
    let y0 = scrollY; /* scrolling makes them hop */
    addEventListener('scroll', () => {
      const d = Math.min(60, Math.abs(scrollY - y0)), way = Math.sign(scrollY - y0); y0 = scrollY; if (!seen || !ready) return;
      if (d > 1) for (const b of balls) if (!b.held && b.vy < 1) { b.vy += d * (.04 + Math.random() * .08); b.vx += way * d * (Math.random() * .06 - .01); b.wy += way * d * (Math.random() - .3) * .05; }
      start();
    }, { passive: true });
  }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; start(); }, { threshold: .15 }).observe(tray);
  new ResizeObserver(fit).observe(tray);

  /* Built a little before you reach it, or when the page has a quiet moment */
  let begun = false; const begin = () => { if (!begun) { begun = true; build(); } };
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); begin(); } }, { rootMargin: '900px 0px' }).observe(tray);
  addEventListener('load', () => setTimeout(() => window.requestIdleCallback ? requestIdleCallback(begin, { timeout: 3000 }) : begin(), 2500));
})();
