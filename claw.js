/* The 3D claw machine on the home page.
   Move the joystick (or use the arrow keys), press the orange button, and the claw
   brings up one part of the portfolio. The list of prizes is in index.html (#prizes). */
(() => {
  const $ = s => document.querySelector(s), home = $('#home');
  if (!home || !window.THREE) return;
  const T = THREE, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const C = { dark: '#2B1206', main: '#FF6A13', deep: '#A83200', peach: '#FFD2AE', yellow: '#FFC928', cream: '#FFF6EA' };
  const prizes = [...document.querySelectorAll('#prizes li')].map(li => ({ name: li.dataset.name, link: li.querySelector('a'), images: li.dataset.images.split(' ') }));
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.id = 'gl';
  let ren;
  try { ren = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); } catch { return; }
  ren.toneMapping = T.NoToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;

  const VIEW = 12, FOV = 28, DIST = VIEW / 2 / Math.tan(FOV * Math.PI / 360);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, 1, 80);
  const pm = new T.PMREMGenerator(ren); scene.environment = pm.fromScene(new T.RoomEnvironment(), .02).texture; scene.environmentIntensity = .5;
  const sun = new T.DirectionalLight('#fff', 1.5); sun.position.set(-7, 17, 14); sun.target.position.set(0, 4, 0); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -9, near: 1, far: 45 });
  scene.add(sun, sun.target);

  /* ---------- Helpers ---------- */
  const gloss = (color, o) => new T.MeshPhysicalMaterial({ color, roughness: .22, clearcoat: 1, clearcoatRoughness: .06, ...o });
  const chrome = new T.MeshStandardMaterial({ color: '#D9D2CC', metalness: 1, roughness: .15 }), steel = new T.MeshStandardMaterial({ color: '#5A4A42', metalness: 1, roughness: .25 });
  const add = (to, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = cast; to.add(m); return m; };
  function round(w, h, r, path = new T.Shape()) {
    const x = -w / 2, y = -h / 2;
    path.moveTo(x + r, y); path.lineTo(x + w - r, y); path.quadraticCurveTo(x + w, y, x + w, y + r); path.lineTo(x + w, y + h - r); path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    path.lineTo(x + r, y + h); path.quadraticCurveTo(x, y + h, x, y + h - r); path.lineTo(x, y + r); path.quadraticCurveTo(x, y, x + r, y);
    return path;
  }
  const slab = (w, h, d, r, bevel = .04, hole) => { const s = round(w, h, r); if (hole) s.holes.push(round(w - hole * 2, h - hole * 2, Math.max(.02, r - hole), new T.Path())); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -d / 2); return g; };
  const tube = (pts, r) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 28, r, 12);
  function art(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    t.paint = f => { x.clearRect(0, 0, w, h); f(x); t.needsUpdate = true; }; t.paint(draw); return t;
  }
  const FONT = '"Mona Sans", system-ui, sans-serif';
  const label = (x, s, px, cx, cy, color, max) => { x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${px}px ${FONT}`; const w = x.measureText(s).width; if (max && w > max) x.font = `800 ${px * max / w}px ${FONT}`; x.fillText(s, cx, cy); };
  const face = (to, w, h, map, x, y, z) => add(to, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: true }), x, y, z, false);

  /* ---------- The word ---------- */
  /* Tinted glass, in the wordmark's colours. The flash is a band of light that sweeps across. */
  const fade = art(4, 256, x => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#FF8A3C'); g.addColorStop(1, '#FF3E22'); x.fillStyle = g; x.fillRect(0, 0, 4, 256); });
  fade.repeat.set(1, 1 / LETTERS.height);
  const flash = art(1024, 8, x => { x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 8); const g = x.createLinearGradient(490, 0, 534, 0); g.addColorStop(0, '#000'); g.addColorStop(.35, '#fff'); g.addColorStop(.6, '#fff'); g.addColorStop(.62, '#000'); g.addColorStop(.72, '#999'); g.addColorStop(.8, '#000'); x.fillStyle = g; x.fillRect(490, 0, 44, 8); });
  flash.repeat.set(1 / 8, 1); flash.rotation = .06;
  const tint = o => new T.MeshPhysicalMaterial({ transparent: true, roughness: .3, specularIntensity: .4, envMapIntensity: .35, ...o });
  const front = { emissive: '#fff', emissiveMap: flash, emissiveIntensity: .75 }, edge = { roughness: .06, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.9 };
  const warmMat = [tint({ map: fade, opacity: .72, ...front }), tint({ color: '#FFE9DC', opacity: .62, ...edge })], darkMat = [tint({ color: '#1E1918', opacity: .7, ...front }), tint({ color: '#E9DEDA', opacity: .5, ...edge })];
  const behind = m => { const b = m.clone(); b.side = T.BackSide; b.depthWrite = false; b.emissiveMap = null; b.emissive.set('#000'); b.opacity *= .6; return b; }, warmBack = warmMat.map(behind), darkBack = darkMat.map(behind);
  const word = new T.Group(), letters = []; scene.add(word);
  LETTERS.glyphs.forEach((g, n) => {
    const p = new T.ShapePath();
    g.d.forEach(([k, ...a]) => k === 'M' ? p.moveTo(...a) : k === 'L' ? p.lineTo(...a) : p.bezierCurveTo(...a));
    const geo = new T.ExtrudeGeometry(p.toShapes(), { depth: .13, bevelEnabled: true, bevelSize: .016, bevelOffset: -.016, bevelThickness: .026, bevelSegments: 5, curveSegments: 18 });
    geo.computeBoundingBox(); const b = geo.boundingBox, cx = (b.min.x + b.max.x) / 2; geo.translate(-cx, -LETTERS.height / 2, -.065);
    const m = add(word, geo, g.dark ? darkMat : warmMat, cx - LETTERS.width / 2, 0, n % 2 * .012, false); m.renderOrder = 2;
    add(m, geo, g.dark ? darkBack : warmBack, 0, 0, 0, false).renderOrder = 1; /* the inside walls, seen through the glass */
    letters.push({ m, w: (b.max.x - b.min.x) / 2, v: 0, s: 0, hot: false });
  });

  /* ---------- The claw ---------- */
  const claw = new T.Group(), arms = []; scene.add(claw);
  const dark = gloss('#2A1810'), FLOOR = 2.7, LIP = 3.3;
  const black = gloss('#1B1512', { roughness: .32, clearcoat: .6 }), cord = gloss('#FF7D8A'), white = gloss('#FFF8F1'), red = gloss('#F0331F');
  add(claw, new T.CylinderGeometry(.1, .1, 18, 16), cord, 0, 11.4, 0);
  for (const [r, h, y] of [[.3, .3, 2.5], [.52, .34, 2.2], [.42, .22, 1.94], [.56, .62, 1.52], [.4, .2, 1.12]]) add(claw, new T.CylinderGeometry(r, r, h, 36), black, 0, y, 0);
  for (const y of [2.2, 1.52]) add(claw, new T.TorusGeometry(y > 2 ? .52 : .56, .035, 8, 40), steel, 0, y, 0).rotation.x = Math.PI / 2;
  add(claw, new T.CylinderGeometry(.13, .13, 1, 20), chrome, 0, .6, 0); add(claw, new T.CylinderGeometry(.36, .36, .3, 32), black, 0, .1, 0); add(claw, new T.SphereGeometry(.17, 20, 16), chrome, 0, -.12, 0);
  for (const turn of [0, Math.PI, Math.PI / 2]) {
    const holder = new T.Group(), arm = new T.Group(), k = turn === Math.PI / 2 ? .5 : 1; holder.rotation.y = turn; holder.position.y = .05;
    add(arm, slab(.5, .22, .2, .07, .02), black, .55, .02, 0); add(arm, new T.CylinderGeometry(.13, .13, .34, 20), steel, .78, .02, 0).rotation.x = Math.PI / 2;
    add(arm, tube([[.75, .02, 0], [1.5 * k + .1, -.18, 0], [2.35 * k, -1.05, 0], [2.6 * k, -2, 0], [2.42 * k, -2.7, 0]], .075), white);
    add(arm, tube([[2.6 * k, -2.15, 0], [2.53 * k, -2.5, 0], [2.3 * k, -2.98, 0]], .125), red); add(arm, new T.SphereGeometry(.125, 16, 12), red, 2.3 * k, -2.98, 0);
    add(holder, tube([[.38, 1.05, 0], [.62, .6, 0], [.78, .05, 0]], .05), white);
    holder.add(arm); claw.add(holder); arms.push(arm);
  }

  /* ---------- The capsule: a round prize, clear on top ---------- */
  const box = new T.Group(), R = 2.1; box.position.y = -2.85; claw.add(box);
  const glass = new T.MeshPhysicalMaterial({ color: '#FFE9D6', transparent: true, opacity: .2, roughness: .04, clearcoat: 1, depthWrite: false, side: T.DoubleSide });
  const split = Math.PI * .6, ry = R * Math.cos(split), rr = R * Math.sin(split);
  add(box, new T.SphereGeometry(R, 56, 36, 0, Math.PI * 2, 0, split), glass, 0, 0, 0, false).renderOrder = 5;
  add(box, new T.SphereGeometry(R, 56, 28, 0, Math.PI * 2, split, Math.PI - split), gloss(C.main, { transparent: true, opacity: .68, side: T.DoubleSide }));
  add(box, new T.CylinderGeometry(rr, rr, .06, 48), gloss(C.deep), 0, ry, 0);
  add(box, new T.TorusGeometry(rr + .02, .1, 14, 72), gloss(C.cream), 0, ry, 0).rotation.x = Math.PI / 2;
  add(box, slab(2.3, .62, .16, .2), gloss(C.dark), 0, ry, rr + .08);
  const plate = art(640, 150, () => {}); face(box, 2.2, .52, plate, 0, ry, rr + .22);
  const inside = new T.Group(); inside.position.y = .3; box.add(inside); let held = false;

  const loader = new Map();
  function picture(src) {
    if (loader.has(src)) return loader.get(src);
    const p = new Promise(ok => { const im = new Image(); im.onload = () => { const k = 640 / Math.max(im.naturalWidth, im.naturalHeight), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k); ok({ map: art(w, h, x => x.drawImage(im, 0, 0, w, h)), r: w / h }); }; im.onerror = () => ok(null); im.src = src; });
    loader.set(src, p); return p;
  }
  const paper = gloss('#fff', { roughness: .5, clearcoat: .2 });
  function card(w, h, map, x, y, z, turn) { const g = new T.Group(); add(g, slab(w, h, .04, .07, .015), paper); face(g, w - .12, h - .12, map, 0, 0, .04); g.position.set(x, y, z); g.rotation.z = turn; inside.add(g); return g; }
  const note = art(256, 256, x => { x.fillStyle = C.yellow; x.fillRect(0, 0, 256, 256); x.strokeStyle = C.dark; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.arc(128, 92, 44, 2.4, 7.02); x.moveTo(108, 146); x.lineTo(148, 146); x.moveTo(114, 164); x.lineTo(142, 164); x.stroke(); label(x, 'Idea', 54, 128, 212, C.dark); });
  const type = art(256, 256, x => { x.fillStyle = C.dark; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 600 150px "Playfair Display", Georgia, serif'; x.fillText('Aa', 124, 124); });
  let version = 0;
  async function fill(name, images) {
    const mine = ++version, pics = (await Promise.all(images.slice(0, 3).map(picture))).filter(Boolean);
    if (mine !== version) return;
    plate.paint(x => label(x, name.toUpperCase(), 88, 320, 80, '#fff', 600));
    inside.clear();
    const n = pics.length;
    pics.forEach((p, i) => {
      let h = p.r > 1.2 ? 1 : 1.6, w = h * p.r; if (w > 1.7) { w = 1.7; h = w / p.r; }
      const a = i - (n - 1) / 2;
      card(w, h, p.map, a * (n < 3 ? 1.25 : .95), .05 - Math.abs(a) * .12 + (i % 2) * .16, -.35 + i * .2, -a * .13);
    });
    card(.52, .52, note, 1.15, -.5, .62, .14); card(.54, .54, type, -1.15, -.5, .62, -.14);
    wake();
  }

  /* ---------- The cabinet: a solid front, glass walls, and the console on it ---------- */
  const cab = new T.Group(); scene.add(cab);
  add(cab, new T.BoxGeometry(60, 6, .5), gloss(C.main, { roughness: .3 }), 0, LIP - 3.1, 2.45);
  add(cab, slab(60, .34, .62, .16, .05), gloss('#FF8A45'), 0, LIP - .1, 2.45);
  add(cab, new T.BoxGeometry(60, .3, 6), gloss('#E8590C'), 0, FLOOR - .15, -.6); add(cab, slab(60, .5, .2, .1, .04), gloss('#FF9A5C'), 0, FLOOR + .2, -3.2);
  const wall = new T.MeshPhysicalMaterial({ color: '#fff', transparent: true, opacity: .3, roughness: .04, clearcoat: 1, depthWrite: false }), posts = [];
  for (const side of [-1, 1]) for (const z of [2.3, -3.3]) posts.push([side, add(cab, slab(z > 0 ? .3 : .2, 30, .3, .1, .04), wall, 0, 15 + LIP, z, false)]);
  const glare = new T.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false, map: art(256, 512, x => { for (const [a, w, o] of [[30, 58, .55], [104, 16, .8], [140, 90, .3]]) { const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.4, `rgba(255,255,255,${o})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(a + 26, 0); x.lineTo(a + w + 26, 0); x.lineTo(a + w - 26, 512); x.lineTo(a - 26, 512); x.fill(); } }) });
  for (const side of [-1, 1]) { const g = add(cab, new T.PlaneGeometry(1.5, 5.5), glare, 0, 6.2, 2.3, false); g.renderOrder = 7; posts.push([side * .87, g]); }
  const deskG = new T.Group(); scene.add(deskG); deskG.position.set(0, 1.98, 3); deskG.rotation.x = -.42;
  add(deskG, slab(5.6, 1.75, .7, .3, .1), gloss('#E8590C', { roughness: .28 })); add(deskG, slab(5.3, 1.45, .06, .22, .03), gloss('#FF8A45', { roughness: .3 }), 0, 0, .44);
  for (const a of [-1, 1]) for (const b of [-1, 1]) add(deskG, new T.SphereGeometry(.075, 16, 12), chrome, a * 2.48, b * .55, .5);
  add(deskG, slab(2.1, 1, .08, .12), dark, 0, 0, .52);
  const screen = art(560, 260, () => {}); face(deskG, 1.98, .9, screen, 0, 0, .62);
  const say = (a, b) => { screen.paint(x => { x.fillStyle = '#1C0A02'; x.fillRect(0, 0, 560, 260); label(x, a, 54, 280, 82, '#FFB066', 520); label(x, b, 66, 280, 162, '#fff', 520); for (let i = 0; i < 10; i++) { x.fillStyle = i % 3 ? C.main : C.yellow; x.fillRect(82 + i * 40, 212, 28, 16); } }); wake(); };
  const stick = new T.Group(); stick.position.set(-1.8, 0, .5); deskG.add(stick);
  add(deskG, new T.CylinderGeometry(.5, .56, .16, 36), chrome, -1.8, 0, .52).rotation.x = Math.PI / 2;
  add(stick, new T.CylinderGeometry(.1, .1, .8, 16), steel, 0, 0, .4).rotation.x = Math.PI / 2; add(stick, new T.SphereGeometry(.38, 32, 24), gloss('#4DB848'), 0, 0, 1);
  add(deskG, new T.CylinderGeometry(.56, .6, .16, 40), chrome, 1.8, 0, .52).rotation.x = Math.PI / 2;
  const knob = add(deskG, new T.CylinderGeometry(.42, .44, .26, 40), gloss(C.yellow), 1.8, 0, .7); knob.rotation.x = Math.PI / 2;

  /* ---------- The balls ---------- */
  /* Reactions. Most come in a capsule, half clear and half coloured; the rest are loose balls.
     The face is projected on the front and the back of its ball. */
  const faces = Emoji.KINDS.map(kind => gloss('#fff', { roughness: .22, map: art(512, 512, x => {
    const [a, b] = Emoji.COLORS[kind], g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(.08, a); g.addColorStop(.92, b); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    x.save(); x.translate(256, 256); x.scale(262, 262); Emoji.FACES[kind](x); x.restore();
  }) }));
  const ORDER = [3, 1, 0, 4, 2, 3, 1, 5, 0, 6, 4, 1, 2, 0];
  const ballGeo = new T.SphereGeometry(1, 40, 28), bp = ballGeo.attributes.position, bu = ballGeo.attributes.uv; let balls = [], half = 8, quiet = 0, busy = false;
  for (let i = 0; i < bp.count; i++) bu.setXY(i, (bp.getZ(i) < 0 ? -1 : 1) * bp.getX(i) * .5 + .5, bp.getY(i) * .5 + .5);
  const topGeo = new T.SphereGeometry(1, 44, 20, 0, Math.PI * 2, 0, Math.PI / 2), lowGeo = new T.SphereGeometry(1, 44, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), ringGeo = new T.TorusGeometry(1, .03, 10, 56);
  const shells = ['#FF6A13', '#FFC928', '#FF7F8C', '#2F86FF', '#4DB848', '#FFF1E0'].map(c => gloss(c, { side: T.DoubleSide }));
  const clear = new T.MeshPhysicalMaterial({ color: '#fff', transparent: true, opacity: .13, roughness: .04, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.2, depthWrite: false });
  clear.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
    float rim = pow(1. - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.4);
    vec3 glint = max(outgoingLight - totalDiffuse, vec3(0.)); outgoingLight += vec3(.5) * rim;
    diffuseColor.a = saturate(diffuseColor.a + rim * .5 + dot(glint, vec3(.35)));
    #include <opaque_fragment>`); };
  function reaction(i) {
    const g = new T.Group(), face = faces[ORDER[i % ORDER.length]];
    if (i % 4 === 3) add(g, ballGeo, face);
    else {
      add(g, ballGeo, face, 0, 0, .06).scale.setScalar(.7);
      const shell = new T.Group(); shell.rotation.set(.55 + rnd() * .5, 0, (rnd() - .5) * 2.2); g.add(shell);
      const c = shells[(i * 5 + (i >> 2)) % 6]; add(shell, lowGeo, c); add(shell, ringGeo, c).rotation.x = Math.PI / 2; add(shell, topGeo, clear, 0, 0, 0, false).renderOrder = 4;
    }
    scene.add(g); return g;
  }
  let seed = 7, unit = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function pour() {
    balls.forEach(b => scene.remove(b.m)); seed = 7;
    const size = mix(.62, 1, unit), n = Math.round(clamp(half * 4.6 / size, 17, 60));
    balls = Array.from({ length: n }, (_, i) => {
      const r = (.8 + rnd() * .22) * size, m = reaction(i); m.scale.setScalar(r);
      m.rotation.set((rnd() - .5) * .5, (rnd() - .5) * .7, (rnd() - .5) * .7);
      return { m, r, q: m.quaternion.clone(), x: (rnd() * 2 - 1) * (half - r), y: 1 + rnd() * 5, z: (rnd() - .5) * 2, vx: 0, vy: 0, vz: 0 };
    });
    for (let i = 0; i < 260; i++) step(1 / 60, false);
  }
  const axis = new T.Vector3();
  function step(dt, turn = true) {
    const px = claw.position.x, py = claw.position.y + box.position.y * unit - FLOOR, low = busy && py < 4.2; let top = 0;
    for (const b of balls) {
      b.ox = b.x; b.oy = b.y; b.oz = b.z; b.vy -= 20 * dt; b.vx *= .992; b.vz *= .992; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (low) { /* the case pushes the balls aside */
        const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx / 1.5, dy), R = 1.5 + b.r;
        if (d < R && d > .01) { const f = (R - d) * 9; b.vx += dx / d * f * dt * 9; b.vy += Math.max(0, dy) / d * f * dt * 6; }
      }
    }
    for (let k = 0; k < 3; k++) for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j], dx = b.x - a.x, R = a.r + b.r; if (dx > R || dx < -R) continue;
        const dy = b.y - a.y, dz = b.z - a.z, q = dx * dx + dy * dy + dz * dz; if (q >= R * R || q < 1e-6) continue;
        const d = Math.sqrt(q), nx = dx / d, ny = dy / d, nz = dz / d, o = (R - d) * .5;
        a.x -= nx * o; a.y -= ny * o; a.z -= nz * o; b.x += nx * o; b.y += ny * o; b.z += nz * o;
        const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
        if (v < 0) { const p = -v * .6; a.vx -= nx * p; a.vy -= ny * p; a.vz -= nz * p; b.vx += nx * p; b.vy += ny * p; b.vz += nz * p; }
      }
      if (a.y < a.r) { a.y = a.r; if (a.vy < 0) a.vy *= -.25; a.vx *= .96; a.vz *= .96; }
      if (a.x < a.r - half) { a.x = a.r - half; a.vx = Math.abs(a.vx) * .4; } if (a.x > half - a.r) { a.x = half - a.r; a.vx = -Math.abs(a.vx) * .4; }
      if (a.z < a.r - 2.9) { a.z = a.r - 2.9; a.vz = Math.abs(a.vz) * .3; } if (a.z > 2.1 - a.r) { a.z = 2.1 - a.r; a.vz = -Math.abs(a.vz) * .3; }
    }
    for (const b of balls) {
      const s = Math.hypot(b.vx, b.vz); top = Math.max(top, Math.hypot(b.x - b.ox, b.y - b.oy, b.z - b.oz) / dt);
      if (turn && s > .15) { axis.set(b.vz / s, 0, -b.vx / s); b.m.rotateOnWorldAxis(axis, s / b.r * dt); }
      else if (turn) b.m.quaternion.slerp(b.q, .06); /* settle face up */
      b.m.position.set(b.x, b.y + FLOOR, b.z);
    }
    quiet = top < .6 && !low ? quiet + 1 : 0;
  }

  /* ---------- Layout ---------- */
  /* Slower devices get fewer pixels, then no shadows */
  let level = 0, frames = 0, spent = 0;
  function pace(ms) {
    if (ms > 400) return;
    frames++; spent += ms;
    if (frames < 24) return;
    if (spent / frames > 30 && level < 2) { level++; if (level === 2) sun.castShadow = false; size(); }
    frames = spent = 0;
  }
  let W = 1, H = 1, wordY = 9.2;
  function size() {
    const w = home.clientWidth, h = home.clientHeight; if (!w || !h) return;
    W = w; H = h; ren.setPixelRatio(Math.min(devicePixelRatio || 1, [1.75, 1.2, .8][level])); ren.setSize(W, H);
    cam.aspect = W / H; cam.updateProjectionMatrix();
    const was = half; half = VIEW / 2 * cam.aspect; unit = clamp(half / 5.2, .5, 1);
    claw.scale.setScalar(unit); deskG.scale.setScalar(clamp(half / 3.5, .62, 1)); deskG.position.x = half > 6 ? 3.5 - half * .87 : 0; posts.forEach(([k, m]) => { m.position.x = k * (half * .9 - .2); });
    const wide = Math.min(half * 2 * .98, 17.5) / LETTERS.width; word.scale.setScalar(wide); wordY = half < 5 ? 9.9 : 8.9; word.position.set(0, wordY, -3.2);
    if (Math.abs(was - half) > .2 || !balls.length) { goal = clamp(goal, -reach(), reach()); pour(); quiet = 0; }
    wake();
  }
  const reach = () => Math.max(.3, half - 2.6 * unit), rest = () => 6 + 3.05 * unit;

  /* ---------- Playing ---------- */
  let goal = 0, lean = 0, x = 0, vx = 0, swing = .1, vs = 0, lift = .1, open = 1, press = 0, now = -1, clock = 0, tail = Promise.resolve();
  const info = $('#prize'), go = $('#go'), grab = $('#grab'), stickB = $('#stick');
  let tween = null;
  const run = (ms, fn) => new Promise(ok => { tween = { ms: calm ? 1 : ms, t: 0, fn, ok }; wake(); });
  const ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
  async function pickNext(i) {
    if (busy) return;
    busy = true; now = i ?? (now + 1) % prizes.length; press = 1; const p = prizes[now], deep = rest() + 3.2;
    grab.disabled = true; go.hidden = true; info.textContent = 'Picking…'; say('PICKING', '. . .');
    const from = lift; await run(1050, t => { lift = mix(from, 1, ease(t)); }); held = true; fill(p.name, p.images);
    if (!open) await run(260, t => { open = t; }); await run(300, t => { open = 1 - t; });
    await run(1250, t => { lift = 1 - ease(t); vs += (t > .5 ? 1 : 0) * .002; });
    say('TAP THE BALL', p.name.toUpperCase()); info.textContent = 'You got: ' + p.name; go.setAttribute('aria-label', 'See the ' + p.name.toLowerCase()); go.href = p.link.getAttribute('href'); go.hidden = false;
    busy = false; grab.disabled = false;
  }
  grab.addEventListener('click', () => pickNext());
  const push = v => { goal = clamp(goal + v, -reach(), reach()); wake(); };
  stickB.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); lean = d; push(d * .8); setTimeout(() => { lean = 0; wake(); }, 180); } });
  stickB.addEventListener('pointerdown', e => {
    stickB.setPointerCapture(e.pointerId); const x0 = e.clientX;
    const move = ev => { lean = clamp((ev.clientX - x0) / 45, -1, 1); wake(); }, up = () => { lean = 0; stickB.removeEventListener('pointermove', move); ['pointerup', 'pointercancel'].forEach(t => stickB.removeEventListener(t, up)); };
    stickB.addEventListener('pointermove', move); ['pointerup', 'pointercancel'].forEach(t => stickB.addEventListener(t, up));
  });

  /* The cursor nudges balls and letters, and a click on the case opens it */
  const ray = new T.Raycaster(), at = new T.Vector2(), mouse = { x: 0, y: 0 }, spot = new T.Vector3(); let lastX = 0, lastY = 0;
  const aim = e => { const r = home.getBoundingClientRect(); at.set((e.clientX - r.left) / W * 2 - 1, 1 - (e.clientY - r.top) / H * 2); ray.setFromCamera(at, cam); };
  const onCase = () => ray.intersectObject(held ? box : claw, true).length > 0;
  home.addEventListener('pointermove', e => {
    aim(e); if (e.pointerType !== 'touch') { mouse.x = at.x; mouse.y = at.y; }
    const d = ray.ray.direction, o = ray.ray.origin, k = (1 - o.z) / d.z; spot.copy(o).addScaledVector(d, k);
    const mx = clamp((spot.x - lastX) * 9, -7, 7), my = clamp((spot.y - lastY) * 9, -7, 7); lastX = spot.x; lastY = spot.y;
    if (spot.y < FLOOR + 3.6 && e.target === home) balls.forEach(b => { if (Math.hypot(b.x - spot.x, b.y + FLOOR - spot.y) < b.r + .35) { b.vx += mx * .5; b.vy += Math.abs(mx) * .25 + Math.max(0, my) * .5; b.vz -= .8; quiet = 0; } });
    const k2 = (-3.2 - o.z) / d.z, wx = o.x + d.x * k2, wy = o.y + d.y * k2, s = word.scale.x;
    letters.forEach(l => { const near = e.target === home && Math.abs(l.m.position.x * s - wx) < l.w * s && Math.abs(wy - wordY) < .45 * s; if (near && !l.hot) l.v += 7; l.hot = near; });
    home.style.cursor = e.target === home && onCase() ? 'pointer' : ''; wake();
  });
  home.addEventListener('pointerleave', () => { mouse.x = mouse.y = 0; });
  home.addEventListener('click', e => {
    if (e.target !== home) return;
    aim(e);
    if (onCase()) { if (held && !busy) go.click(); else pickNext(); return; }
    const hit = ray.intersectObjects(balls.map(b => b.m))[0], b = hit && balls.find(b => { for (let o = hit.object; o; o = o.parent) if (o === b.m) return true; });
    if (b) { b.vy += 9; b.vx += (rnd() - .5) * 5; quiet = 0; }
  });

  /* ---------- Drawing ---------- */
  let playing = false, seen = true, last = 0;
  const pin = (el, obj, z) => { spot.set(0, 0, z); obj.localToWorld(spot).project(cam); el.style.left = (spot.x + 1) / 2 * W + 'px'; el.style.top = (1 - spot.y) / 2 * H + 'px'; };
  function frame(t) {
    if (!seen || document.hidden) { playing = false; return; }
    const ms = Math.max(1, t - last), /* a first frame can be stamped before wake() */ dt = Math.min(.033, ms / 1000); last = t; clock += dt; pace(ms);
    if (tween) { const w = tween; w.t = Math.min(1, w.t + Math.min(ms, 150) / w.ms); w.fn(w.t); if (w.t === 1) { tween = null; w.ok(); } }
    if (lean && !busy) goal = clamp(goal + lean * dt * 6, -reach(), reach());
    const ax = (goal - x) * 26 - vx * 8; vx += ax * dt; x += vx * dt;
    vs += ((-swing + .09 - vx * .035) * 24 - vs * 2.4) * dt; swing += vs * dt;
    claw.position.set(x, rest() - lift * (rest() - 2.5 * unit), 0);
    claw.rotation.z = calm ? 0 : swing * .25 - .02; box.rotation.z = -.09 - swing * .5 + (calm ? 0 : Math.sin(clock * 1.1) * .018); box.rotation.y = (calm ? 0 : mouse.x * .3) - .12; box.visible = held && lift < .985;
    arms.forEach(a => { a.rotation.z = open * .34 - .06; });
    stick.rotation.y = mix(stick.rotation.y, lean * .5, .25); press = Math.max(0, press - dt * 2.5); knob.position.z = .7 - Math.sin(press * Math.PI) * .14;
    letters.forEach((l, i) => { l.v += (-l.s * 90 - l.v * 7) * dt; l.s += l.v * dt; l.m.position.z = l.s * .12 + i % 2 * .012; l.m.position.y = l.s * .05; l.m.rotation.y = l.s * .5; });
    flash.offset.x = calm ? .6 : .56 - (clock % 5) * .2 + mouse.x * .03;
    word.rotation.set(-.1 - (calm ? 0 : mouse.y * .07), .2 + (calm ? 0 : mouse.x * .22), 0);
    if (quiet < 50) step(dt);
    cam.position.set(mix(cam.position.x, calm ? 0 : mouse.x * .7, .06), 7.3, DIST); cam.lookAt(0, 5.85, 0); cam.updateMatrixWorld();
    ren.render(scene, cam); pin(stickB, stick, .6); pin(grab, knob, 0); if (!go.hidden) { pin(go, box, 0); go.style.setProperty('--d', R * 2 * unit * H / VIEW + 'px'); }
    const still = calm && !tween && quiet >= 50 && Math.abs(vx) < .01 && Math.abs(vs) < .01 && !lean;
    if (still || home.closest('main').inert) playing = false; /* one frame at a time behind the entrance */ else requestAnimationFrame(frame);
  }
  function wake() { if (playing || !seen) return; playing = true; last = performance.now(); requestAnimationFrame(frame); }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(home);
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', () => { seen = false; home.classList.remove('on'); canvas.remove(); });

  home.prepend(canvas); home.classList.add('on'); size(); new ResizeObserver(size).observe(home);
  const begin = () => { say('PRESS THE', 'YELLOW BUTTON'); };
  begin(); document.fonts.ready.then(() => { if (now < 0) begin(); });
  window.Claw = { pick: pickNext, wake };
})();
