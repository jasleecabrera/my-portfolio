/* The claw machine on the home screen, drawn with three.js.
   Press the yellow button and the claw picks a ball, carries it to the DROP chute and lets go; it comes out in the prize box.
   Each ball is one part of the portfolio. The list is in index.html (#prizes). A cat lives among the balls. */
(() => {
  const $ = s => document.querySelector(s), home = $('#home');
  if (!home || !window.THREE) return;
  const T = THREE, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const C = { dark: '#101F6B', main: '#1C46CF', yellow: '#FFC93C' };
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
  /* Soft satin plastic: broad, gentle highlights */
  const gloss = (color, o) => new T.MeshPhysicalMaterial({ color, roughness: .5, clearcoat: .3, clearcoatRoughness: .42, ...o });
  const chrome = new T.MeshStandardMaterial({ color: '#CBD5EA', metalness: 1, roughness: .28 }), steel = new T.MeshStandardMaterial({ color: '#4B5878', metalness: 1, roughness: .35 });
  const add = (to, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = cast; to.add(m); return m; };
  function round(w, h, r, path = new T.Shape()) {
    const x = -w / 2, y = -h / 2;
    path.moveTo(x + r, y); path.lineTo(x + w - r, y); path.quadraticCurveTo(x + w, y, x + w, y + r); path.lineTo(x + w, y + h - r); path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    path.lineTo(x + r, y + h); path.quadraticCurveTo(x, y + h, x, y + h - r); path.lineTo(x, y + r); path.quadraticCurveTo(x, y, x + r, y);
    return path;
  }
  const slab = (w, h, d, r, bevel = .04, hole) => { const s = round(w, h, r); if (hole) s.holes.push(round(w - hole * 2, h - hole * 2, Math.max(.02, r - hole), new T.Path())); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -d / 2); return g; };
  const tube = (pts, r) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 28, r, 12);
  const lettered = []; /* textures with text on them, painted again once the fonts are in */
  function art(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    t.paint = f => { x.clearRect(0, 0, w, h); f(x); t.needsUpdate = true; }; const plain = x.font; t.paint(draw); if (x.font !== plain) lettered.push(() => t.paint(draw)); return t;
  }
  const SANS = 'Geist, system-ui, sans-serif', PIXEL = '"Jersey 10", ui-monospace, monospace';
  const label = (x, s, px, cx, cy, color, max) => { x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${px}px ${SANS}`; const w = x.measureText(s).width; if (max && w > max) x.font = `800 ${px * max / w}px ${SANS}`; x.fillText(s, cx, cy); };
  const face = (to, w, h, map, x, y, z) => add(to, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: true }), x, y, z, false);

  /* ---------- The word ----------
     Thick rounded letters in the same soft plastic as the balls. */
  const word = new T.Group(), letters = [], WORD_Z = -6.2; /* behind the reach of the back finger, so the claw never cuts into the letters */ let wordY = 9; scene.add(word);
  const pale = gloss('#DDE9FB', { envMapIntensity: .8, emissive: '#2F7FE0', emissiveIntensity: .13 }), deep = gloss('#0B57E6', { envMapIntensity: .6, specularIntensity: .3, clearcoat: .08 });
  /* Even out the outline points so the rounded edges stay clean on tight curves */
  const even = path => { const out = []; path.getPoints(40).forEach(q => { if (!out.length || out[out.length - 1].distanceTo(q) > .006) out.push(q); }); while (out.length > 3 && out[0].distanceTo(out[out.length - 1]) < .006) out.pop(); return out; };
  LETTERS.glyphs.forEach((g, n) => {
    const p = new T.ShapePath();
    g.d.forEach(([k, ...a]) => k === 'M' ? p.moveTo(...a) : k === 'L' ? p.lineTo(...a) : p.bezierCurveTo(...a));
    const geo = new T.ExtrudeGeometry(p.toShapes().map(o => { const s = new T.Shape(even(o)); s.holes = o.holes.map(h => new T.Path(even(h))); return s; }), { depth: .15, bevelEnabled: true, bevelSize: .02, bevelOffset: -.016, bevelThickness: .035, bevelSegments: 8 });
    geo.computeBoundingBox(); const b = geo.boundingBox, cx = (b.min.x + b.max.x) / 2; geo.translate(-cx, -LETTERS.height / 2, -.075);
    const m = add(word, geo, g.dark ? deep : pale, cx - LETTERS.width / 2, 0, n % 2 * .004);
    letters.push({ m, w: (b.max.x - b.min.x) / 2, v: 0, s: 0, hot: false });
  });

  /* ---------- The backdrop ----------
     Two banks of toy clouds behind the balls, and a few soft shapes floating around the word. The sun rays are in style.css (.home::before). */
  const back = new T.Group(), puffs = [], floats = []; scene.add(back);
  {
    const ball = new T.SphereGeometry(1, 30, 20), tones = [gloss('#7CC6F8', { envMapIntensity: .6 }), gloss('#DDF1FF', { envMapIntensity: .7 })];
    for (const layer of [0, 1]) for (let i = 0; i < 17; i++) {
      const m = add(back, ball, tones[layer], 0, 0, 0, false), r = (layer ? 1.05 : 1.5) + Math.abs(Math.sin(i * 2.4 + layer)) * (layer ? .75 : 1.1); m.scale.setScalar(r);
      puffs.push({ m, k: (i - 8) / 8, v: (layer ? -.05 : -.02) + Math.sin(i * 1.7 + layer * 2) * .02, z: layer ? -9.5 : -12, w: i + layer * 5 });
    }
    const tone = gloss('#5DBBF7', { envMapIntensity: .6 }), star = new T.Shape(), plus = new T.Shape();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, d = i % 2 ? .42 : .9; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); }
    [[-.25, -.8], [.25, -.8], [.25, -.25], [.8, -.25], [.8, .25], [.25, .25], [.25, .8], [-.25, .8], [-.25, .25], [-.8, .25], [-.8, -.25], [-.25, -.25]].forEach(([a, b], i) => plus[i ? 'lineTo' : 'moveTo'](a, b));
    const thick = sh => new T.ExtrudeGeometry(sh, { depth: .25, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 5 }), wave = tube(Array.from({ length: 9 }, (_, i) => [(i - 4) * .4, i % 2 ? .3 : -.3, 0]), .17);
    for (const [g, k, v, n] of [[new T.TorusGeometry(.62, .24, 18, 44), -.9, .34, 1.1], [thick(star), .93, .36, 1], [thick(plus), -.62, .14, .7], [wave, .74, .15, .9], [thick(star), -.96, .12, .55], [new T.TorusGeometry(.5, .2, 18, 40), .3, .115, .6]]) { const m = add(back, g, tone, 0, 0, 0, false); m.scale.setScalar(n); floats.push({ m, k, v }); }
  }
  function sky() { /* k: across the screen, v: up the screen */
    const at = (z, v) => 5.65 - sink + v * VIEW * (DIST - z) / DIST;
    for (const p of puffs) { p.x = p.k * half * (DIST - p.z) / DIST * 1.08; p.m.position.set(p.x, at(p.z, p.v), p.z); }
    for (const p of floats) { p.y = at(-8.5, p.v); p.m.position.set(p.k * half * (DIST + 8.5) / DIST, p.y, -8.5); p.m.visible = half > 7.6 || Math.abs(p.k) > .7; }
  }

  /* ---------- The claw ----------
     claw: everything that travels. head: the part that turns. Each arm has a shoulder, an elbow and a piston. */
  const claw = new T.Group(), head = new T.Group(), arms = []; scene.add(claw); claw.add(head);
  const dark = gloss('#0C1650'), FLOOR = 2.7, LIP = 3.3;
  const white = gloss('#F4F8FF'), blue = gloss('#1F55E6'), navy = gloss('#101F6B'), yellow = gloss(C.yellow), coral = gloss('#FF5A48', { roughness: .62 }), pink = gloss('#FF9DB0');
  const glow = new T.MeshStandardMaterial({ color: '#0B1A50', emissive: '#7CD0FF', emissiveIntensity: 1, roughness: .4 });
  const lathe = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)).reverse(), 56), disc = (r, h) => new T.CylinderGeometry(r, r, h, 36);
  /* A tapering finger along a curve, w0 wide at the start and w1 at the end */
  const limb = (pts, w0, w1, d, from = 0, to = 1) => {
    const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0))), a = [], b = [], N = 26;
    for (let i = 0; i <= N; i++) { const t = mix(from, to, i / N), p = c.getPoint(t), q = c.getTangent(t), w = mix(w0, w1, i / N); a.push(new T.Vector2(p.x - q.y * w, p.y + q.x * w)); b.unshift(new T.Vector2(p.x + q.y * w, p.y - q.x * w)); }
    const g = new T.ExtrudeGeometry(new T.Shape([...a, ...b]), { depth: d, bevelEnabled: true, bevelSize: .045, bevelThickness: .045, bevelSegments: 5 }); g.translate(0, 0, -d / 2); return g;
  };
  /* The cable: a steel line inside a coil that stretches as the claw goes down */
  const COIL = 6, cable = new T.Group(); cable.position.y = 2.62; claw.add(cable);
  add(cable, new T.CylinderGeometry(.05, .05, COIL, 12), steel, 0, COIL / 2, 0);
  add(cable, new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 325 }, (_, i) => new T.Vector3(Math.cos(i * Math.PI / 6) * .19, i / 324 * COIL, Math.sin(i * Math.PI / 6) * .19))), 700, .055, 8), pink);
  /* The motor */
  add(claw, lathe([[0, 2.72], [.2, 2.72], [.25, 2.67], [.25, 2.45], [.3, 2.4], [.42, 2.37], [.52, 2.28], [.56, 2.12]]), white);
  add(claw, lathe([[.56, 2.14], [.68, 2.1], [.76, 2], [.79, 1.86], [.79, 1.16], [.76, 1.04], [.66, .95], [.5, .92]]), blue);
  add(claw, new T.TorusGeometry(.775, .055, 12, 56), yellow, 0, 2, 0).rotation.x = Math.PI / 2;
  const ring = add(claw, new T.TorusGeometry(.7, .06, 12, 56), glow, 0, .98, 0, false); ring.rotation.x = Math.PI / 2;
  add(claw, disc(.42, .12), white, 0, 1.54, .74).rotation.x = Math.PI / 2; add(claw, disc(.34, .14), dark, 0, 1.54, .745).rotation.x = Math.PI / 2;
  const cog = add(claw, (() => { const s = new T.Shape(); for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2, r = i % 4 < 2 ? .27 : .2; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const h = new T.Path(); h.moveTo(.08, 0); for (let i = 1; i < 20; i++) h.lineTo(Math.cos(i / 20 * 6.283) * .08, Math.sin(i / 20 * 6.283) * .08); s.holes.push(h); return new T.ExtrudeGeometry(s, { depth: .04, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }); })(), yellow, 0, 1.54, .83, false);
  /* The turning head */
  add(head, disc(.17, .7), chrome, 0, .68, 0);
  add(head, lathe([[0, .46], [.42, .46], [.54, .4], [.58, .28], [.58, -.08], [.5, -.24], [.3, -.34], [0, -.36]]), navy); add(head, new T.TorusGeometry(.575, .035, 10, 48), yellow, 0, .16, 0).rotation.x = Math.PI / 2;
  add(head, new T.SphereGeometry(.2, 22, 16), chrome, 0, -.36, 0);
  for (const turn of [0, Math.PI, Math.PI / 2]) {
    const holder = new T.Group(), arm = new T.Group(), fore = new T.Group(), piston = new T.Group(); holder.rotation.y = turn; holder.position.y = .05; head.add(holder); holder.add(arm, piston);
    add(holder, slab(.42, .3, .3, .08, .03), navy, .62, 0, 0);
    arm.position.x = .8; fore.position.set(1.34, -.3, 0); arm.add(fore);
    const up = [[0, 0], [.72, -.02], [1.34, -.3]], low = [[0, 0], [.44, -.75], [.5, -1.6], [.1, -2.62]];
    add(arm, limb(up, .17, .15, .2), white); add(arm, limb(up, .05, .045, .28, .24, .74), blue);
    add(fore, limb(low, .17, .1, .2, 0, .8), white); add(fore, limb(low, .05, .035, .28, .2, .58), blue);
    add(fore, limb(low, .135, .1, .27, .68, 1), coral); add(fore, disc(.143, .35), coral, .1, -2.62, 0).rotation.x = Math.PI / 2; for (const y of [.74, .81, .88, .95]) { const c = new T.CatmullRomCurve3(low.map(p => new T.Vector3(...p, 0))).getPoint(y); add(fore, disc(.055, .44), coral, c.x - .1, c.y - .01, 0).rotation.x = Math.PI / 2; }
    for (const [to, r] of [[arm, .23], [fore, .25]]) { add(to, disc(r, .42), blue).rotation.x = Math.PI / 2; add(to, disc(r * .52, .52), yellow).rotation.x = Math.PI / 2; }
    add(piston, new T.CylinderGeometry(.095, .095, .5, 18), blue, 0, .27, 0); add(piston, disc(.115, .07), yellow, 0, .52, 0); const rod = add(piston, new T.CylinderGeometry(.05, .05, 1, 14), chrome, 0, 0, 0); piston.position.set(.5, .72, 0); add(holder, new T.SphereGeometry(.13, 16, 12), navy, .5, .72, 0);
    arms.push({ arm, fore, piston, rod });
  }
  /* grip -1: closed on a small ball, 0: on a full-size one, 1: wide open */
  function pose(grip) {
    arms.forEach(({ arm, fore, piston, rod }) => {
      const a = grip * .3 - .02; arm.rotation.z = a; fore.rotation.z = grip * .2;
      const bx = .8 + Math.cos(a) * .8 - Math.sin(a) * .1 - .5, by = Math.sin(a) * .8 + Math.cos(a) * .1 - .72, len = Math.hypot(bx, by);
      piston.rotation.z = Math.atan2(-bx, by); rod.scale.y = Math.max(.1, len - .4); rod.position.y = .4 + rod.scale.y / 2;
    });
  }

  /* ---------- The capsule: a round prize, clear on top ---------- */
  const box = new T.Group(), R = 2.1, SMALL = .45; /* its size next to the claw, about the same as the other balls */ box.position.y = -2.85; claw.add(box);
  const glass = new T.MeshPhysicalMaterial({ color: '#E3F3FF', transparent: true, opacity: .2, roughness: .04, clearcoat: 1, depthWrite: false, side: T.DoubleSide });
  const split = Math.PI * .6, ry = R * Math.cos(split), rr = R * Math.sin(split);
  add(box, new T.SphereGeometry(R, 56, 36, 0, Math.PI * 2, 0, split), glass, 0, 0, 0, false).renderOrder = 5;
  add(box, new T.SphereGeometry(R, 56, 28, 0, Math.PI * 2, split, Math.PI - split), gloss(C.main, { side: T.DoubleSide }));
  add(box, new T.CylinderGeometry(rr, rr, .06, 48), gloss('#14309C'), 0, ry, 0);
  add(box, new T.TorusGeometry(rr + .02, .1, 14, 72), gloss('#F7FAFF'), 0, ry, 0).rotation.x = Math.PI / 2;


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
  const type = art(256, 256, x => { x.fillStyle = C.dark; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 140px ${SANS}`; x.fillText('Aa', 124, 124); });
  let version = 0;
  /* While the ball comes into the prize box, the part still above the opening is cut away so it never shows through the glass. */
  const lid = { normal: new T.Vector3(0, -1, 0), constant: 1e4 }; ren.localClippingEnabled = true;
  const trim = () => box.traverse(o => { if (o.isMesh && !o.userData.own) { o.userData.own = true; o.material = o.material.clone(); o.material.clippingPlanes = [lid]; } });
  async function fill(name, images) {
    const mine = ++version, pics = (await Promise.all(images.slice(0, 3).map(picture))).filter(Boolean);
    if (mine !== version) return;

    inside.clear();
    const n = pics.length;
    pics.forEach((p, i) => {
      let h = p.r > 1.2 ? 1 : 1.6, w = h * p.r; if (w > 1.7) { w = 1.7; h = w / p.r; }
      const a = i - (n - 1) / 2;
      card(w, h, p.map, a * (n < 3 ? 1.25 : .95), .05 - Math.abs(a) * .12 + (i % 2) * .16, -.35 + i * .2, -a * .13);
    });
    card(.52, .52, note, 1.15, -.5, .62, .14); card(.54, .54, type, -1.15, -.5, .62, -.14);
    trim(); wake();
  }

  /* ---------- The cabinet: a solid front, glass walls, and the console on it ---------- */
  const cab = new T.Group(); scene.add(cab);
  const front = add(cab, new T.BoxGeometry(1, 1, 1), gloss('#063FBE', { envMapIntensity: .55 }), 0, LIP - 3.1, 2.58);
  /* The prize box: a white hole in the front with a clear flap. The chute above it, among the balls, leads there. */
  const BIN = { w: 2.5, h: 1.95 }, bin = new T.Group(), flap = new T.Group(), chute = new T.Group(); scene.add(bin, chute); let shake = 0, shakeV = 0;
  {
    const arrow = x => { x.strokeStyle = C.yellow; x.lineWidth = 26; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(50, 50); x.lineTo(110, 106); x.lineTo(170, 50); x.stroke(); };
    const pearl = gloss('#F4F8FF', { emissive: '#BFD9FF', emissiveIntensity: .2 }), edge = gloss('#1F7DFA', { envMapIntensity: .6 });
    add(bin, slab(BIN.w + .24, BIN.h + .24, 1.75, .4, .001, .12), pearl, 0, 0, -.9); add(bin, slab(BIN.w + .2, BIN.h + .2, .1, .4, .001), gloss('#5FA8F5'), 0, 0, -1.8);
    bin.tag = face(bin, 1.1, .8, art(220, 160, arrow), 0, -.28, -1.72);
    add(bin, slab(BIN.w + .44, BIN.h + .44, .16, .46, .05, .2), edge, 0, 0, .06); 
    for (const a of [-1, 1]) for (const b of [-1, 1]) add(bin, new T.SphereGeometry(.05, 14, 10), chrome, a * (BIN.w / 2 + .06), b * (BIN.h / 2 + .06), .2);
    flap.position.set(0, BIN.h / 2 - .04, -.04); bin.add(flap); add(flap, slab(BIN.w - .1, BIN.h - .1, .03, .26, .01), new T.MeshPhysicalMaterial({ color: '#CFEBFF', transparent: true, opacity: .07, roughness: .5, specularIntensity: .3, depthWrite: false }), 0, -BIN.h / 2 + .04, 0, false).renderOrder = 6;
    const pipe = add(chute, slab(2.5, 2.4, 2, .4, .02, .16), gloss('#2F86F6', { envMapIntensity: .7 }), 0, 1, 0); pipe.rotation.x = -Math.PI / 2;
    const rim = add(chute, slab(2.66, 2.56, .16, .46, .06, .28), gloss('#F4F8FF'), 0, 2.05, 0); rim.rotation.x = -Math.PI / 2; add(chute, new T.BoxGeometry(2.1, .1, 2), dark, 0, 1.2, 0);
    face(chute, 1, .73, art(220, 160, arrow), 0, 1.3, 1.24);
  }
  /* Off to the side the camera would show these at a slant. Leaning their depth toward the camera makes them look straight on. */
  const tray = new T.Group(); tray.matrixAutoUpdate = bin.matrixAutoUpdate = chute.matrixAutoUpdate = false; scene.add(tray);
  function square() {
    const k = -bin.position.x / (DIST - bin.position.z);
    bin.updateMatrix(); bin.matrix.elements[8] = k * bin.scale.x; tray.matrix.elements[8] = k; tray.matrix.elements[12] = -k * bin.position.z;
    chute.updateMatrix(); chute.matrix.elements[8] = -chute.position.x / (DIST - chute.position.z) * chute.scale.x;
    for (const g of [bin, tray, chute]) g.matrixWorldNeedsUpdate = true;
  }
  function carve() { /* cut the hole for the prize box where the layout puts it */
    const k = bin.scale.x, w = BIN.w * k / 2, h = BIN.h * k / 2, r = .32 * k, X = bin.position.x, Y = bin.position.y - front.position.y, s = new T.Shape(), p = new T.Path();
    s.moveTo(-30, -5); s.lineTo(30, -5); s.lineTo(30, 3); s.lineTo(-30, 3);
    p.moveTo(X - w + r, Y - h); p.lineTo(X + w - r, Y - h); p.quadraticCurveTo(X + w, Y - h, X + w, Y - h + r); p.lineTo(X + w, Y + h - r); p.quadraticCurveTo(X + w, Y + h, X + w - r, Y + h); p.lineTo(X - w + r, Y + h); p.quadraticCurveTo(X - w, Y + h, X - w, Y + h - r); p.lineTo(X - w, Y - h + r); p.quadraticCurveTo(X - w, Y - h, X - w + r, Y - h);
    s.holes.push(p); front.geometry.dispose(); front.geometry = new T.ExtrudeGeometry(s, { depth: .12, bevelEnabled: false });
  }
  add(cab, slab(60, .34, .62, .16, .05), gloss('#0F5BE0', { envMapIntensity: .7 }), 0, LIP - .1, 2.45);
  add(cab, new T.BoxGeometry(60, .3, 6), gloss('#1B49C9'), 0, FLOOR - .15, -.6); add(cab, slab(60, .5, .2, .1, .04), gloss('#4C9BF0'), 0, FLOOR + .2, -3.2);
  const wall = new T.MeshPhysicalMaterial({ color: '#D8F1FF', transparent: true, opacity: .3, roughness: .04, clearcoat: 1, depthWrite: false }), posts = [];
  for (const side of [-1, 1]) for (const z of [2.3, -3.3]) posts.push([side, add(cab, slab(z > 0 ? .3 : .2, 30, .3, .1, .04), wall, 0, 15 + LIP, z, false)]);
  const glare = new T.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false, map: art(256, 512, x => { for (const [a, w, o] of [[30, 58, .55], [104, 16, .8], [140, 90, .3]]) { const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.4, `rgba(255,255,255,${o})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(a + 26, 0); x.lineTo(a + w + 26, 0); x.lineTo(a + w - 26, 512); x.lineTo(a - 26, 512); x.fill(); } }) });
  for (const side of [-1, 1]) { const g = add(cab, new T.PlaneGeometry(1.5, 5.5), glare, 0, 6.2, 2.3, false); g.renderOrder = 7; posts.push([side * .87, g]); }
  const deskG = new T.Group(); scene.add(deskG); deskG.position.set(0, 1.98, 3); deskG.rotation.x = -.42;
  add(deskG, slab(5.6, 1.75, .7, .3, .1), gloss('#0E62EA', { envMapIntensity: .7 })); add(deskG, slab(5.3, 1.45, .06, .22, .03), gloss('#1F7DFA', { envMapIntensity: .6 }), 0, 0, .44);
  for (const a of [-1, 1]) for (const b of [-1, 1]) add(deskG, new T.SphereGeometry(.075, 16, 12), chrome, a * 2.48, b * .55, .5);
  add(deskG, slab(2.1, 1, .08, .12), dark, 0, 0, .52);
  const screen = art(560, 260, () => {}); face(deskG, 1.98, .9, screen, 0, 0, .62);
  /* The little screen. 'idle': letters hop in a wave. 'spin': names roll past like a slot machine. 'win': the name drops in with confetti. */
  let show = { a: '', b: '', mode: 'idle', t: 0, due: 0 };
  const NAMES = [...document.querySelectorAll('#prizes li')].map(li => li.dataset.name.toUpperCase());
  const BITS = Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, v = 190 + i * 53 % 230; return [Math.cos(a) * v * 1.25, Math.sin(a) * v - 150, ['#FFC93C', '#7CC8FF', '#FFFFFF', '#FF6B57', '#5CCB55'][i % 5], 8 + i % 3 * 4]; });
  const spell = (x, s, px, cy, color, move) => { /* one letter at a time; move(i) gives [height, opacity] */
    x.fillStyle = color; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = `400 ${px * 1.32}px ${PIXEL}`; let w = x.measureText(s).width; if (w > 510) { x.font = `400 ${px * 1.32 * 510 / w}px ${PIXEL}`; w = 510; }
    for (let i = 0; i < s.length; i++) { const [y, o] = move(i); x.globalAlpha = o; x.fillText(s[i], 280 - w / 2 + x.measureText(s.slice(0, i + 1)).width - x.measureText(s[i]).width, cy + y); } x.globalAlpha = 1;
  };
  const draw = () => screen.paint(x => {
    const { a, b, mode, t } = show, still = () => [0, 1], win = mode === 'win' && !calm;
    x.globalAlpha = 1; x.fillStyle = win && t < .16 ? '#2F6BF0' : '#081048'; x.fillRect(0, 0, 560, 260);
    if (win && t < 1.5) for (const [vx, vy, c, r] of BITS) { x.globalAlpha = clamp(1.5 - t, 0, 1); x.fillStyle = c; x.fillRect(280 + vx * t - r / 2, 150 + vy * t + 330 * t * t - r / 2, r, r); }
    if (mode === 'spin' && !calm) {
      spell(x, a, 54, 72, '#7CC8FF', i => [Math.sin(t * 12 - i * .8) * 5, 1]);
      x.save(); x.beginPath(); x.rect(20, 112, 520, 88); x.clip(); const p = t * 8, n = Math.floor(p), f = p - n;
      for (const j of [0, 1]) spell(x, NAMES[(n + j) % NAMES.length], 66, 162 + (f - j) * 88, '#fff', still);
      x.restore();
    } else {
      const ping = win && t > 1.1 ? Math.abs(Math.sin((t - 1.1) * 3.2)) * 9 : 0;
      spell(x, a, 54, 82, '#7CC8FF', i => win ? [-ping, clamp((t - .5) * 4, 0, 1)] : calm ? [0, 1] : [0, clamp(t * 5, 0, 1)]);
      spell(x, b, 66, 162, '#fff', i => {
        if (calm) return [0, 1];
        if (win) { const k = clamp((t - i * .05) / .45, 0, 1), e = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; return [(e - 1) * 90, clamp(k * 4, 0, 1)]; }
        const hop = t % 2.6 - .5 - i * .07; return [hop > 0 && hop < .36 ? -Math.sin(hop / .36 * Math.PI) * 17 : 0, clamp(t * 5 - i * .15, 0, 1)];
      });
    }
    const beat = Math.floor(t * (mode === 'spin' ? 18 : mode === 'win' ? 4 : 6));
    for (let i = 0; i < 10; i++) { const on = calm ? i % 3 === 0 : mode === 'win' ? (i + beat) % 2 === 0 : (i - beat % 5 + 5) % 5 === 0; x.fillStyle = on ? C.yellow : '#3A78F5'; x.fillRect(82 + i * 40, 212, 28, 16); }
  });
  const say = (a, b, mode = 'idle') => { show = { a, b, mode, t: 0, due: 0 }; draw(); wake(); };
  const stick = new T.Group(); stick.position.set(-1.8, 0, .5); deskG.add(stick);
  add(deskG, new T.CylinderGeometry(.5, .56, .16, 36), chrome, -1.8, 0, .52).rotation.x = Math.PI / 2;
  add(stick, new T.CylinderGeometry(.1, .1, .8, 16), steel, 0, 0, .4).rotation.x = Math.PI / 2; add(stick, new T.SphereGeometry(.38, 32, 24), gloss('#58C24E'), 0, 0, 1);
  add(deskG, new T.CylinderGeometry(.56, .6, .16, 40), chrome, 1.8, 0, .52).rotation.x = Math.PI / 2;
  const knob = add(deskG, new T.CylinderGeometry(.42, .44, .26, 40), gloss(C.yellow), 1.8, 0, .7); knob.rotation.x = Math.PI / 2;

  /* ---------- The balls: things from multimedia and UI/UX design ----------
     Most come in a capsule, half clear and half blue. The rest are loose balls.
     To add a thing: write a function here that fills group g, about 1 unit wide, facing the front. */
  const P = { white: gloss('#F7FAFF'), navy: gloss('#14257F'), blue: gloss('#2458E6'), sky: gloss('#4FB9F7'), ice: gloss('#BFE4FF'), yellow: gloss('#FFC93C'), coral: gloss('#FF6B57'), green: gloss('#5CCB55'), pink: gloss('#FF9DB5') };
  const cut = (pts, d = .16, hole) => { const s = new T.Shape(); pts.forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); if (hole) { const h = new T.Path(), [a, b, r] = hole; for (let i = 0; i <= 20; i++) h[i ? 'lineTo' : 'moveTo'](a + Math.cos(-i * .314159) * r, b + Math.sin(-i * .314159) * r); s.holes.push(h); } const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 3 }); g.translate(0, 0, -d / 2); return g; };
  const rod = (r, h) => new T.CylinderGeometry(r, r, h, 24), pic = (g, w, h, z, pw, ph, draw, x = 0, y = 0) => face(g, w, h, art(pw, ph, draw), x, y, z), flat = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  const THINGS = [
    g => { add(g, cut([[-.36, .6], [-.36, -.42], [-.11, -.2], [.05, -.58], [.25, -.49], [.09, -.12], [.42, -.12]], .2), P.white); }, /* cursor */
    g => { add(g, slab(1.05, .8, .2, .2), P.coral); add(g, cut([[-.15, .22], [-.15, -.22], [.24, 0]], .1), P.white, 0, 0, .17); }, /* play */
    g => { add(g, slab(1.05, .62, .16, .06), P.navy, 0, -.16, 0); const t = new T.Group(); t.position.set(-.5, .2, 0); t.rotation.z = .3; g.add(t); add(t, slab(1.05, .17, .16, .03), P.navy, .52, .07, 0); for (let i = 0; i < 4; i++) { add(t, cut([[0, 0], [.12, 0], [.2, .15], [.08, .15]], .02), P.white, .08 + i * .25, 0, .12); add(g, cut([[0, 0], [.12, 0], [.04, .13], [-.08, .13]], .02), P.white, -.38 + i * .25, .0, .12); } }, /* clapperboard */
    g => { add(g, slab(1, .95, .16, .2), P.sky); for (const [x, y] of [[-.24, -.22], [.2, -.12]]) { add(g, new T.SphereGeometry(.13, 20, 14), P.white, x, y, .16); add(g, rod(.035, .5), P.white, x + .1, y + .26, .16); } add(g, cut([[-.17, .24], [.33, .34], [.33, .2], [-.17, .1]], .06), P.white, 0, .04, .16); }, /* music */
    g => { add(g, cut([[0, -.62], [.3, 0], [.2, .4], [-.2, .4], [-.3, 0]], .16, [0, .04, .08]), P.white); add(g, slab(.56, .2, .24, .05), P.blue, 0, .52, 0); add(g, slab(.03, .4, .02, .01, .005), P.navy, 0, -.26, .13); }, /* pen nib */
    g => { add(g, slab(.95, .95, .2, .2), P.yellow); pic(g, .8, .8, .15, 256, 256, x => { x.fillStyle = '#14257F'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 160px ${SANS}`; x.fillText('Aa', 128, 136); }); }, /* type */
    g => { add(g, slab(1.25, .64, .22, .31), P.green); add(g, rod(.24, .16), P.white, .29, 0, .18).rotation.x = Math.PI / 2; }, /* toggle switch */
    g => { ['navy', 'blue', 'sky', 'white'].forEach((c, i) => { const m = add(g, slab(.82, .82, .07, .1, .02), P[c], 0, -.36 + i * .24, 0); m.rotation.set(-1.05, 0, .785, 'XYZ'); }); }, /* layers */
    g => { add(g, tube([[-.55, -.35, 0], [-.4, .3, 0], [0, .42, 0], [.4, .3, 0], [.55, -.35, 0]], .045), P.white); add(g, rod(.02, 1.2), P.ice, 0, .42, 0).rotation.z = Math.PI / 2; for (const [x, y] of [[-.55, -.35], [.55, -.35], [0, .42]]) add(g, slab(.2, .2, .16, .03, .015), P.blue, x, y, 0); for (const x of [-.6, .6]) add(g, new T.SphereGeometry(.09, 18, 14), P.coral, x, .42, 0); }, /* bezier curve */
    g => { add(g, slab(1.15, .9, .12, .1), P.white); pic(g, 1, .76, .11, 300, 228, x => { flat(x, '#8FD3FF', 0, 0, 300, 228); x.fillStyle = '#FFC93C'; x.beginPath(); x.arc(220, 62, 28, 0, 7); x.fill(); x.fillStyle = '#2458E6'; x.beginPath(); x.moveTo(0, 228); x.lineTo(100, 90); x.lineTo(200, 228); x.fill(); x.fillStyle = '#14257F'; x.beginPath(); x.moveTo(120, 228); x.lineTo(205, 130); x.lineTo(300, 228); x.fill(); }); }, /* picture */
    g => { add(g, slab(.68, 1.22, .14, .12), P.navy); pic(g, .6, 1.12, .12, 240, 448, x => { flat(x, '#F7FAFF', 0, 0, 240, 448); flat(x, '#2458E6', 0, 0, 240, 70); flat(x, '#BFE4FF', 20, 92, 200, 130); for (const y of [246, 272]) flat(x, '#C9D4EE', 20, y, y === 246 ? 200 : 130, 14); flat(x, '#DCE6FA', 20, 310, 92, 60); flat(x, '#DCE6FA', 128, 310, 92, 60); flat(x, '#FF6B57', 50, 392, 140, 36); }); }, /* app wireframe */
    g => { [['navy', .5], ['sky', .17], ['yellow', -.17], ['coral', -.5]].forEach(([c, a], i) => { const h = new T.Group(); h.position.set(0, -.5, i * .06 - .1); h.rotation.z = a; g.add(h); add(h, slab(.36, 1.05, .04, .06, .015), P.white, 0, .5, 0); add(h, slab(.28, .66, .02, .03, .01), P[c], 0, .64, .035); }); }, /* colour swatches */
    g => { add(g, slab(1.15, .76, .3, .14), P.blue); add(g, slab(.4, .16, .24, .05), P.navy, 0, .46, 0); add(g, rod(.29, .2), P.white, 0, -.02, .24).rotation.x = Math.PI / 2; add(g, rod(.21, .06), P.navy, 0, -.02, .35).rotation.x = Math.PI / 2; add(g, new T.SphereGeometry(.07, 14, 10), P.white, -.07, .06, .37); add(g, new T.SphereGeometry(.06, 14, 10), P.yellow, .42, .23, .19); }, /* camera */
    g => { const p = new T.Group(); p.rotation.z = -.7; g.add(p); add(p, rod(.16, .8), P.yellow, 0, .1, 0); add(p, new T.CylinderGeometry(.16, .05, .24, 24), P.white, 0, -.42, 0); add(p, new T.CylinderGeometry(.05, .005, .1, 16), P.navy, 0, -.59, 0); add(p, rod(.165, .08), P.ice, 0, .53, 0); add(p, rod(.15, .16), P.pink, 0, .64, 0); }, /* pencil */
    g => { add(g, new T.TorusGeometry(.34, .075, 14, 40), P.white, -.1, .13, 0); add(g, rod(.31, .03), P.ice, -.1, .13, 0).rotation.x = Math.PI / 2; const h = add(g, rod(.085, .5), P.coral, .34, -.35, 0); h.rotation.z = .74; }, /* search */
    g => { add(g, slab(1.15, .72, .18, .2), P.white, 0, .08, 0); add(g, cut([[-.3, -.2], [-.05, -.2], [-.32, -.5]], .1), P.white); for (const x of [-.28, 0, .28]) add(g, new T.SphereGeometry(.08, 16, 12), P.blue, x, .08, .12); } /* comment */
  ];
  const things = THINGS.map(make => { const g = new T.Group(); make(g); g.traverse(m => { m.castShadow = false; }); return g; });
  const stripes = (list, extra) => gloss('#fff', { map: art(1024, 512, x => { const w = 1024 / list.length; list.forEach((c, i) => flat(x, c, i * w, 0, w + 1, 512)); extra?.(x); }) });
  const loose = [
    stripes(['#2458E6', '#F7FAFF', '#4FB9F7', '#F7FAFF', '#14257F', '#F7FAFF']), P.navy,
    stripes(['#FF6B57', '#FF9A3C', '#FFC93C', '#5CCB55', '#2BC4B6', '#4FB9F7', '#2458E6', '#6B4BE0', '#C04BD0', '#FF5C93']), /* colour wheel */
    stripes(['#2458E6'], x => { x.strokeStyle = '#BFE4FF'; x.lineWidth = 7; for (let i = 0; i <= 12; i++) { x.beginPath(); x.moveTo(i * 85.3, 0); x.lineTo(i * 85.3, 512); x.stroke(); } for (let i = 1; i < 7; i++) { x.beginPath(); x.moveTo(0, i * 73); x.lineTo(1024, i * 73); x.stroke(); } }), P.sky /* the fourth is a 3D wireframe */
  ];
  const ballGeo = new T.SphereGeometry(1, 40, 28); let balls = [], half = 8, quiet = 0, busy = false;
  const topGeo = new T.SphereGeometry(1, 44, 20, 0, Math.PI * 2, 0, Math.PI / 2), lowGeo = new T.SphereGeometry(1, 44, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), ringGeo = new T.TorusGeometry(1, .03, 10, 56);
  const shells = ['#2458E6', '#4FB9F7', '#14257F', '#8FD0FF', '#3B7BFF', '#5CCB55'].map(c => gloss(c, { side: T.DoubleSide }));
  const clear = new T.MeshPhysicalMaterial({ color: '#fff', transparent: true, opacity: .13, roughness: .22, clearcoat: 1, clearcoatRoughness: .2, envMapIntensity: 1.2, depthWrite: false });
  clear.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
    float rim = pow(1. - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.4);
    vec3 glint = max(outgoingLight - totalDiffuse, vec3(0.)); outgoingLight += vec3(.5) * rim;
    diffuseColor.a = saturate(diffuseColor.a + rim * .5 + dot(glint, vec3(.35)));
    #include <opaque_fragment>`); };
  function prize(i) {
    const g = new T.Group();
    if (i % 5 === 3) add(g, ballGeo, loose[(i - 3) / 5 % loose.length]);
    else {
      const t = things[(i * 7) % things.length].clone(); t.scale.setScalar(.95); g.add(t);
      const shell = new T.Group(); shell.rotation.set(.6 + rnd() * .45, 0, (rnd() - .5) * 2.2); g.add(shell);
      const c = shells[(i * 5 + (i >> 2)) % 6]; add(shell, lowGeo, c); add(shell, ringGeo, c).rotation.x = Math.PI / 2; add(shell, topGeo, clear, 0, 0, 0, false).renderOrder = 4;
    }
    scene.add(g); return g;
  }
  /* ---------- The cat ----------
     Lives in the pile, watches the cursor and the claw, ducks when the claw comes near, and meows when tapped. */
  const cat = new T.Group(), catHead = new T.Group(), catTail = new T.Group(), catPaw = new T.Group(), lids = []; let catSize = 1, duck = 0, hop = 0, hopV = 0, wave = 0, meow; scene.add(cat);
  {
    /* A calico: white with orange and black patches, painted around the head and body. Such cats, a coin and a raised paw mean good luck. */
    const O = '#F7963A', K = '#2C2A3D', coat = blobs => gloss('#fff', { map: art(1024, 512, x => {
      x.fillStyle = '#FBFAF7'; x.fillRect(0, 0, 1024, 512);
      for (const [c, u, v, ru, rv, turn] of blobs) for (const lap of [-1024, 0, 1024]) { x.fillStyle = c; x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2, q = 1 + .09 * Math.sin(a * 3 + turn) + .06 * Math.sin(a * 5 + turn * 2); x.lineTo(u * 1024 + lap + Math.cos(a) * ru * 1024 * q, v * 512 + Math.sin(a) * rv * 512 * q); } x.fill(); }
    }) });
    const fur = gloss('#FBFAF7'), orange = gloss(O), black = gloss(K), ink = gloss('#15132A', { roughness: .22, clearcoat: 1 }), pink = gloss('#FF8FA8'), gold = gloss('#FFC22E', { roughness: .32, clearcoat: .8 }), line = gloss('#B9B4C4'), red = gloss('#E93A32');
    const headCoat = coat([[K, .1, .17, .1, .19, 1], [O, .37, .3, .085, .25, 2], [O, .66, .5, .13, .3, 0], [K, .84, .45, .09, .22, 3]]), bodyCoat = coat([[O, .1, .42, .07, .2, 1], [K, .43, .42, .075, .24, 2], [K, .7, .4, .12, .3, 0]]);
    const ball = (to, m, r, x, y, z, sx = 1, sy = 1, sz = 1) => { const b = add(to, new T.SphereGeometry(r, 36, 26), m, x, y, z); b.scale.set(sx, sy, sz); return b; };
    ball(cat, bodyCoat, 1.08, 0, 1.05, 0, 1, 1.1, .92); add(cat, new T.TorusGeometry(.66, .11, 14, 44), red, 0, 1.98, .08).rotation.x = Math.PI / 2; ball(cat, gold, .19, 0, 1.82, .82);
    catHead.position.set(0, 2.72, .1); cat.add(catHead); ball(catHead, headCoat, 1, 0, 0, 0, 1.16, .92, .94);
    for (const k of [-1, 1]) {
      const ear = new T.Group(); ear.position.set(k * .68, .66, 0); ear.rotation.z = -k * .3; catHead.add(ear);
      const tri = (w, h) => { const t = new T.Shape(); t.moveTo(-w, 0); t.quadraticCurveTo(-w * .5, h * .75, -w * .12, h); t.quadraticCurveTo(0, h * 1.08, w * .12, h); t.quadraticCurveTo(w * .5, h * .75, w, 0); return t; };
      const solid = (w, h, d, b) => { const g = new T.ExtrudeGeometry(tri(w, h), { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 14 }); g.translate(0, 0, -d / 2); return g; };
      add(ear, solid(.36, .62, .16, .09), k < 0 ? black : orange); add(ear, solid(.2, .38, .06, .03), pink, 0, .06, .17);
      const eye = new T.Group(); eye.position.set(k * .43, .1, .82); eye.rotation.y = k * .38; catHead.add(eye); lids.push(eye);
      ball(eye, ink, .2, 0, 0, 0, 1, 1.18, .5); ball(eye, P.white, .065, .06, .09, .09); ball(eye, P.white, .032, -.06, -.07, .1);
      ball(catHead, fur, .25, k * .17, -.26, .84, 1, .8, .7); ball(catHead, pink, .15, k * .74, -.2, .66, 1, .6, .35).rotation.y = k * .7;
      for (const y of [-.16, -.3]) add(catHead, tube([[k * .5, y, .82], [k * .95, y + .03, .74], [k * 1.4, y + (y > -.2 ? .1 : -.06), .5]], .016), line, 0, 0, 0, false);
      const paw = k > 0 ? catPaw : new T.Group(); cat.add(paw);
      if (k > 0) { /* the lucky one, raised beside the cheek */
        paw.position.set(.86, 1.45, .55); add(paw, tube([[0, 0, 0], [.24, .3, .16], [.3, .8, .2]], .21), fur); ball(paw, fur, .3, .3, 1, .26, 1, 1.05, .9); ball(paw, pink, .13, .3, .96, .5, 1.1, .8, .4); for (const [x, y] of [[-.13, 1.13], [0, 1.2], [.13, 1.13]]) ball(paw, pink, .055, .3 + x, y, .47, 1, 1, .5);
      } else { paw.position.set(-.66, 1.3, .6); add(paw, tube([[0, 0, 0], [.1, .08, .34], [.3, .06, .56]], .22), orange); ball(paw, fur, .27, .36, .06, .6, 1, .9, .9); for (const x of [-.09, .09]) add(paw, tube([[.36 + x, .16, .82], [.36 + x, .06, .86], [.36 + x, -.04, .83]], .018), line, 0, 0, 0, false); }
    }
    ball(catHead, pink, .1, 0, -.12, 1.0, 1.25, .8, .7); add(catHead, tube([[-.2, -.32, 1.02], [-.1, -.4, 1.03], [0, -.3, 1.05], [.1, -.4, 1.03], [.2, -.32, 1.02]], .024), ink, 0, 0, 0, false);
    { /* the gold coin */ const coin = new T.Group(); coin.position.set(.2, 1.16, 1.06); coin.rotation.set(-.12, 0, -.12); cat.add(coin); const o = add(coin, new T.CylinderGeometry(.42, .42, .1, 96), gold); add(coin, new T.TorusGeometry(.482, .05, 18, 96), gold); o.rotation.x = Math.PI / 2; o.scale.x = o.scale.z = 1.16; const e = add(coin, new T.TorusGeometry(.35, .025, 12, 96), gloss('#E09A12'), 0, 0, .055); e.scale.x = e.scale.y = 1.16; const st = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, d = i % 2 ? .09 : .2; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } add(coin, new T.ExtrudeGeometry(st, { depth: .03, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }), gloss('#E09A12'), 0, 0, .04); }
    catTail.position.set(.75, .5, -.5); cat.add(catTail); add(catTail, tube([[0, 0, 0], [.75, .25, 0], [1.05, 1.05, 0], [.85, 1.75, 0]], .17), black); add(catTail, tube([[.98, 1.4, 0], [.87, 1.72, 0], [.98, 2.1, 0], [1.2, 2.25, 0]], .18), orange); ball(catTail, orange, .18, 1.2, 2.25, 0);
  }
  /* Balls rest against the cat instead of sinking into it */
  function shove(b) {
    { const dx = b.x - chute.position.x, r = 1.3 * unit + b.r; if (Math.abs(dx) < r) { const k = dx < 0 && half + chute.position.x > 2.6 * unit ? -1 : 1; b.x = chute.position.x + k * r; if (b.vx * k < 0) b.vx *= -.2; } }
    for (const [cy, cr] of [[1.05, 1.12], [2.72, 1.12]]) { const dx = b.x - cat.position.x, dy = b.y + FLOOR - cat.position.y - cy * catSize, dz = b.z - cat.position.z, r = b.r + cr * catSize, d = Math.hypot(dx, dy, dz); if (d < r && d > .01) { const o = r - d; b.x += dx / d * o; b.y += dy / d * o; b.z += dz / d * o; const v = (b.vx * dx + b.vy * dy + b.vz * dz) / d; if (v < 0) { b.vx -= dx / d * v; b.vy -= dy / d * v; b.vz -= dz / d * v; } } }
  }
  function live(dt) {
    const near = busy && Math.abs(claw.position.x - cat.position.x) < 2.4 * unit + 1.3 * catSize ;
    const d = duck; duck = calm ? +near : mix(duck, +near, Math.min(1, dt * 7)); hopV += (-hop * 130 - hopV * 9) * dt; hop += hopV * dt; if (Math.abs(duck - d) > .004) quiet = 0;
    cat.position.y = FLOOR - duck * 2.1 * catSize + Math.max(0, hop) * catSize; cat.scale.set(catSize * (1 - hop * .12), catSize * (1 + hop * .16), catSize * (1 - hop * .12));
    wave = Math.max(0, wave - dt); catPaw.rotation.x = calm ? 0 : wave ? Math.sin(wave * 14) * .32 : .12 + Math.sin(clock * 2.6) * .16; /* beckoning */
    if (calm) return;
    const look = busy ? claw.position.x : mouse.x * half, up = busy ? (claw.position.y - 6) * .1 : mouse.y * .3;
    catHead.rotation.y = mix(catHead.rotation.y, clamp((look - cat.position.x) * .16, -.75, .75), .1); catHead.rotation.x = mix(catHead.rotation.x, -clamp(up, -.25, .35), .1); catHead.rotation.z = Math.sin(clock * .9) * .05;
    catTail.rotation.z = Math.sin(clock * 1.6) * .16; const b = clock % 3.7; lids.forEach(e => { e.scale.y = b < .16 ? Math.max(.08, Math.abs(b - .08) / .08) : 1; });
  }
  function pet() {
    document.dispatchEvent(new Event('pet'));
    hopV = 11; wave = 1.6; quiet = 0; if (busy) return;
    const back = [show.a, show.b]; if (show.a !== 'MEOW!') pet.back = back; say('MEOW!', 'HI THERE'); clearTimeout(meow); meow = setTimeout(() => { if (!busy && show.a === 'MEOW!') say(...pet.back); }, 1900);
  }

  let seed = 7, unit = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function pour() {
    balls.forEach(b => scene.remove(b.m)); seed = 7;
    const size = mix(.62, 1, unit), n = Math.round(half < 7.6 ? clamp(half * 3 / size, 12, 24) : clamp(half * 5.2 / size, 30, 66));
    balls = Array.from({ length: n }, (_, i) => {
      const r = (.8 + rnd() * .22) * size, m = prize(i); m.scale.setScalar(r);
      m.rotation.set((rnd() - .5) * .5, (rnd() - .5) * .7, (rnd() - .5) * .7);
      return { m, r, q: m.quaternion.clone(), x: mix(chute.position.x + 1.5 * unit + r, half - r, rnd()), y: 1 + rnd() * 5, z: (rnd() - .5) * 2, vx: 0, vy: 0, vz: 0 };
    });
    for (let i = 0; i < 260; i++) step(1 / 60, false);
  }
  const axis = new T.Vector3();
  function step(dt, turn = true) {
    const low = busy && lift > .3, cy = claw.position.y - FLOOR, reachX = (open > 0 ? mix(2.2, 3.2, open) : 2.2) * mix(.5, 1, clamp((grow - SMALL) / (1 - SMALL) + Math.max(0, open), 0, 1)) * unit; let top = 0;
    const touch = low ? [[0, cy - 2.6 * unit, held ? R * grow * unit : 0], [reachX, cy - 2.9 * unit, .3 * unit], [-reachX, cy - 2.9 * unit, .3 * unit]] : [];
    for (const b of balls) {
      b.ox = b.x; b.oy = b.y; b.oz = b.z; b.vy -= 20 * dt; b.vx *= .992; b.vz *= .992; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      for (const [tx, ty, tr] of touch) { /* the claw nudges the balls it reaches between */
        const dx = b.x - claw.position.x - tx, dy = b.y - ty, dz = b.z, d = Math.hypot(dx, dy, dz), r = tr + b.r;
        if (tr && d < r && d > .01) { const f = (r - d) * 60 * dt; b.vx += dx / d * f; b.vy += Math.max(0, dy) / d * f; b.vz += dz / d * f; }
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
      shove(a);
      if (a.y < a.r) { a.y = a.r; if (a.vy < 0) a.vy *= -.25; a.vx *= .96; a.vz *= .96; }
      if (a.x < a.r - half) { a.x = a.r - half; a.vx = Math.abs(a.vx) * .4; } if (a.x > half - a.r) { a.x = half - a.r; a.vx = -Math.abs(a.vx) * .4; }
      if (a.z < a.r - 2.9) { a.z = a.r - 2.9; a.vz = Math.abs(a.vz) * .3; } if (a.z > 2.1 - a.r) { a.z = 2.1 - a.r; a.vz = -Math.abs(a.vz) * .3; }
    }
    for (const b of balls) {
      const s = Math.hypot(b.vx, b.vz); top = Math.max(top, Math.hypot(b.x - b.ox, b.y - b.oy, b.z - b.oz) / dt);
      if (turn && s > .15) { axis.set(b.vz / s, 0, -b.vx / s); b.m.rotateOnWorldAxis(axis, s / b.r * dt); }
      else if (turn) b.m.quaternion.slerp(b.q, .06); /* settle facing front */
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
  let W = 1, H = 1, sink = 0, park = 0, hang = 99;
  function size() {
    const w = home.clientWidth, h = home.clientHeight; if (!w || !h) return;
    W = w; H = h; ren.setPixelRatio(Math.min(devicePixelRatio || 1, [1.75, 1.2, .8][level])); ren.setSize(W, H);
    cam.aspect = W / H; cam.updateProjectionMatrix();
    const was = half; half = VIEW / 2 * cam.aspect; unit = clamp(half / 5.2, .5, 1);
    const below = half < 7.6; unit = below ? Math.min(unit, .64) : clamp(half / 12, .8, 1); /* narrow screens: the prize box goes under the console */
    const ds = below ? clamp(half / 3.5, .62, .85) : 1, bk = below ? unit * 1.15 : .95, by = below ? 1.75 - .8 * ds - (BIN.h / 2 + .22) * bk : 1.86;
    sink = below ? .6 - (by - (BIN.h / 2 + .5) * bk) : 0; bin.scale.setScalar(bk);
    chute.scale.setScalar(unit); chute.position.set((below ? 1.35 * unit + .14 : 1.3 * unit + .85) - half, FLOOR + (below ? .5 : 0), .55); /* in the left corner, so all the balls are on one side */
    bin.position.set(below ? 0 : chute.position.x * (DIST - 2.7) / (DIST - .55), by, 2.7); /* right under the chute, as the camera sees it */ carve(); square();
    park = below ? -reach() : -half + 2.75 * unit; /* the claw waits over the chute, clear of the word */
    /* As wide as the flat one in style.css (.home h1), seen from the camera */
    const deepView = VIEW * (DIST - WORD_Z) / DIST, free = below ? 0 : (park + 2.9 * unit + half) / VIEW * H, wide = Math.min(below ? W * .86 : Math.max(W * .6, W - free * 2), H * 1.46), top = W < H ? W < 600 ? .06 : .05 : .062;
    word.scale.setScalar(wide / H * deepView / LETTERS.width); wordY = 5.65 - sink + (.5 - top - wide * LETTERS.height / LETTERS.width / H / 2) * deepView; word.position.set(0, wordY, WORD_Z); sky(); hang = below ? 11.85 - sink - (top + wide * LETTERS.height / LETTERS.width / H) * VIEW - 2.95 * unit : 99; word.rotation.x = -.06; /* square to the camera, so every letter is level */
    claw.scale.setScalar(unit); deskG.scale.setScalar(ds); posts.forEach(([k, m]) => { m.position.x = k * (m.position.z < 0 ? half * 1.08 : half * (half > 5 ? .9 : .97) - .2); m.visible = half > 5 || m.position.z > 0 && m.material === wall; });
    catSize = mix(.7, 1.06, clamp((unit - .5) * 2, 0, 1)); cat.position.set(Math.min(half * .62, half - 1.62 * catSize), FLOOR, .75); cat.scale.setScalar(catSize); cat.rotation.y = -.16;
    if (Math.abs(was - half) > .2 || !balls.length) { if (!balls.length || goal === parked) x = goal = park; parked = park; goal = clamp(goal, -reach(), reach()); pour(); quiet = 0; }
    wake();
  }
  const reach = () => Math.max(.3, half - 2.6 * unit), rest = () => Math.min(hang, 6 + 3.05 * unit, 11.77 - sink - 2.72 * unit);

  /* ---------- Playing ---------- */
  const IDLE = .35; /* how far the fingers open while the claw waits */
  let parked = 0, goal = 0, lean = 0, x = 0, vx = 0, swing = .1, vs = 0, lift = .1, open = IDLE, inBin = false, fall = { x: 0, y: 0, z: 0, roll: 0, k: 0 }, was = .1, press = 0, grow = SMALL, now = -1, clock = 0, tail = Promise.resolve();
  const info = $('#prize'), go = $('#go'), grab = $('#grab'), stickB = $('#stick');
  let tween = null;
  const run = (ms, fn) => new Promise(ok => { tween = { ms: calm ? 1 : ms, t: 0, fn, ok }; wake(); });
  const ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
  function tumble(dt) {
    if (!fall.ok) return;
    const f = fall, k = bin.scale.x, r = R * SMALL * unit, floor = bin.position.y - BIN.h / 2 * k + r + .01, X = bin.position.x, Z = 2.7 - .72 * k;
    if (calm) { Object.assign(f, { out: true, x: X, y: floor, z: Z, roll: 0 }); f.ok(); f.ok = null; return; }
    for (let n = 0; n < 8; n++) {
      const h = dt / 8; f.vy -= 20 * h; f.y += f.vy * h;
      if (!f.out) { /* inside the machine */
        f.x += (chute.position.x - f.x) * Math.min(1, h * 7); f.z += (chute.position.z - f.z) * Math.min(1, h * 7); f.roll += (0 - f.roll) * h * 3;
        if (f.y < FLOOR + .2 * unit) { f.out = true; f.x = X - .3 * k; f.y = bin.position.y + BIN.h / 2 * k + r; f.z = Z - .42 * k; f.vy = -2.2; f.vx = .9 * k; f.vz = 0; f.roll = .5; f.spin = -1; f.age = 0; lid.constant = bin.position.y + BIN.h / 2 * k; }
      } else { /* rolls out to the front, bounces softly, and rocks upright like a tumbler */
        f.age += h; f.vx += ((X - f.x) * 26 - f.vx * 5) * h; f.vz += ((Z - f.z) * 26 - f.vz * 7) * h; f.x += f.vx * h; f.z += f.vz * h;
        f.spin += (-f.roll * 34 - f.spin * 3.4) * h; f.roll += f.spin * h;
        if (f.y < floor) { f.y = floor; if (f.vy < -2) shakeV = Math.min(7, -f.vy * 1.3); f.vy = f.vy < -.9 ? -f.vy * .36 : 0; }
      }
    }
    if (f.out && f.age > .85) f.ok(); /* safe to call again: a promise settles once */
    if (f.age > 3) f.ok = null;
  }
  async function pickNext(i) {
    if (busy) return;
    busy = true; now = i ?? (now + 1) % prizes.length; press = 1; const p = prizes[now];
    grab.disabled = true; go.hidden = true; info.textContent = 'Picking…'; say('PICKING', '. . .', 'spin');
    if (inBin) { await run(240, t => { fall.k = 1 - t; }); inBin = false; } /* the last prize has been taken */
    const slide = async (to, ms) => { const a = goal; if (Math.abs(to - a) > .02) await run(ms, t => { goal = mix(a, to, ease(t)); }); };
    const lo = Math.min(chute.position.x + 4.2 * unit, reach()), hi = Math.max(lo, Math.min(reach(), cat.position.x - 2.4 * catSize)), at = goal > park + .5 ? clamp(goal, lo, reach()) : mix(lo, hi, [.5, .85, .2, .65][now % 4]);
    await slide(at, 350 + Math.abs(goal - at) * 80);
    await run(1050, t => { lift = ease(t); open = mix(IDLE, 1, Math.min(1, t * 2)); });
    lid.constant = 1e4; fill(p.name, p.images); held = true;
    await run(420, t => { grow = SMALL * mix(.4, 1, Math.min(1, t * 1.6)); open = 1 - (1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2); }); open = 0;
    await run(1050, t => { lift = 1 - ease(t); });
    await slide(chute.position.x, 700 + Math.abs(goal - chute.position.x) * 90); await run(300, () => {}); for (let n = 0; n < 14 && !calm && Math.abs(x - goal) + Math.abs(vx) * .1 > .12; n++) await run(50, () => {});
    /* let go: from here gravity takes over (see tumble) until the ball rests in the prize box */
    await run(200, t => { open = t * .35; }); scene.attach(box); held = false; inBin = true;
    fall = { x: box.position.x, y: box.position.y, z: 0, roll: box.rotation.z, vx: vx * .5, vy: 0, vz: 0, spin: 0, out: false, k: 1 };
    const landed = new Promise(ok => { fall.ok = ok; }); run(260, t => { open = .35 + ease(t) * .65; }); await landed;
    say('TAP THE BALL', p.name.toUpperCase(), 'win'); info.textContent = 'You got: ' + p.name; go.setAttribute('aria-label', 'Open ' + p.link.textContent); go.href = p.link.getAttribute('href'); go.hidden = false; hopV = 9;
    await slide(park, 700 + Math.abs(goal - park) * 80); await run(300, t => { open = mix(1, IDLE, ease(t)); });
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

  /* The cursor nudges the balls and the letters, and a click on the case opens it */
  const ray = new T.Raycaster(), at = new T.Vector2(), mouse = { x: 0, y: 0 }, spot = new T.Vector3(); let lastX = 0, lastY = 0;
  const aim = e => { const r = home.getBoundingClientRect(); at.set((e.clientX - r.left) / W * 2 - 1, 1 - (e.clientY - r.top) / H * 2); ray.setFromCamera(at, cam); };
  const onCase = () => ray.intersectObject(claw, true).length > 0, onPrize = () => inBin && !busy && ray.intersectObjects([box, bin], true).length > 0;
  const onCat = () => { const c = ray.intersectObject(cat, true)[0]; if (!c) return false; const b = ray.intersectObjects(balls.map(b => b.m))[0]; return !b || c.distance < b.distance; };
  home.addEventListener('pointermove', e => {
    aim(e); if (e.pointerType !== 'touch') { mouse.x = at.x; mouse.y = at.y; }
    const d = ray.ray.direction, o = ray.ray.origin, k = (1 - o.z) / d.z; spot.copy(o).addScaledVector(d, k);
    const mx = clamp((spot.x - lastX) * 9, -7, 7), my = clamp((spot.y - lastY) * 9, -7, 7); lastX = spot.x; lastY = spot.y;
    if (spot.y < FLOOR + 3.6 && e.target === home) balls.forEach(b => { if (Math.hypot(b.x - spot.x, b.y + FLOOR - spot.y) < b.r + .35) { b.vx += mx * .5; b.vy += Math.abs(mx) * .25 + Math.max(0, my) * .5; b.vz -= .8; quiet = 0; } });
    const k2 = (WORD_Z - o.z) / d.z, wx = o.x + d.x * k2, wy = o.y + d.y * k2, size = word.scale.x;
    letters.forEach(l => { const near = e.target === home && Math.abs(l.m.position.x * size - wx) < l.w * size && Math.abs(wy - wordY) < .45 * size; if (near && !l.hot) l.v += 7; l.hot = near; });
    home.style.cursor = e.target === home && (onPrize() || onCase() || onCat()) ? 'pointer' : ''; wake();
  });
  home.addEventListener('pointerleave', () => { mouse.x = mouse.y = 0; });
  let page = scrollY; /* scrolling the page shakes the machine a little */
  addEventListener('scroll', () => {
    const d = Math.min(60, Math.abs(scrollY - page)), way = Math.sign(scrollY - page); page = scrollY; if (calm || !seen || d < 2) return;
    for (const b of balls) if (Math.abs(b.vy) < 1.2) { b.vy += d * (.03 + Math.random() * .1); b.vx += way * d * (Math.random() * .07 - .02); }
    quiet = 0; wake();
  }, { passive: true });
  home.addEventListener('click', e => {
    if (e.target !== home) return;
    aim(e);
    if (onPrize()) { go.click(); return; }
    if (onCase()) { pickNext(); return; }
    if (onCat()) { pet(); return; }
    const hit = ray.intersectObjects(balls.map(b => b.m))[0], b = hit && balls.find(b => { for (let o = hit.object; o; o = o.parent) if (o === b.m) return true; });
    if (b) { b.vy += 9; b.vx += (rnd() - .5) * 5; quiet = 0; return; }
    const d = ray.ray.direction, o = ray.ray.origin, k = (WORD_Z - o.z) / d.z, x = o.x + d.x * k, y = o.y + d.y * k, size = word.scale.x;
    letters.forEach(l => { if (Math.abs(l.m.position.x * size - x) < l.w * size && Math.abs(y - wordY) < .55 * size) { l.v += 12; wake(); } });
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
    claw.position.set(x, rest() - lift * (rest() - FLOOR - 3.7 * unit), 0);
    claw.rotation.z = calm ? 0 : swing * .25 - .02; box.visible = held || inBin && fall.k > .01; bin.tag.visible = !inBin; box.rotation.y = (calm ? 0 : mouse.x * .3) - (fall.out && inBin ? 0 : .12);
    if (held) { if (box.parent !== claw) claw.add(box); box.position.set(0, -2.55, 0); box.rotation.z = -.09 - swing * .5; box.scale.setScalar(grow); }
    else if (inBin) { if (fall.out && box.parent !== tray) tray.add(box); tumble(Math.min(.1, ms / 1000)); /* keeps its speed on slow computers */ box.position.set(fall.x, fall.y, fall.z); box.rotation.z = fall.roll; box.scale.setScalar(Math.max(.001, SMALL * unit * fall.k)); }
    shakeV += (-shake * 60 - shakeV * 4) * dt; shake += shakeV * dt; flap.rotation.x = -Math.max(0, shake) * .5;
    pose(mix(-1, 1, open) + (calm || busy ? 0 : Math.sin(clock * 1.7) * .06)); cable.scale.y = Math.max(.2, (16 - claw.position.y) / unit - 2.62) / COIL;
    cog.rotation.z += (lift - was) * 14 + (calm ? 0 : dt * .5); was = lift;
    glow.emissive.set(show.mode === 'spin' ? '#FFC93C' : show.mode === 'win' ? '#7DF07A' : '#7CD0FF'); glow.emissiveIntensity = calm ? 1 : .85 + Math.sin(clock * (show.mode === 'spin' ? 14 : 3)) * .3;
    stick.rotation.y = mix(stick.rotation.y, lean * .5, .25); press = Math.max(0, press - dt * 2.5); knob.position.z = .7 - Math.sin(press * Math.PI) * .14;
    if (!calm) { for (const p of puffs) p.m.position.x = p.x + Math.sin(clock * .25 + p.w) * .28; floats.forEach((p, i) => { p.m.position.y = p.y + Math.sin(clock * .6 + i * 1.9) * .22; p.m.rotation.z = Math.sin(clock * .35 + i) * .35; p.m.rotation.y = Math.sin(clock * .5 + i * 2) * .5; }); }
    live(dt); if (quiet < 50) step(dt);
    letters.forEach((l, i) => { l.v += (-l.s * 90 - l.v * 7) * dt; l.s += l.v * dt; l.m.position.z = l.s * .14 + i % 2 * .004; l.m.position.y = l.s * .05; l.m.rotation.y = l.s * .5; });
    show.t += ms > 200 ? .033 : ms / 1000; if (!calm && show.t >= show.due) { show.due = show.t + .04; draw(); } /* 25 times a second is plenty */
    cam.position.set(mix(cam.position.x, calm ? 0 : mouse.x * .7, .06), 7.3 - sink, DIST); cam.lookAt(0, 5.85 - sink, 0); cam.updateMatrixWorld();
    ren.render(scene, cam); pin(stickB, stick, .6); pin(grab, knob, 0); if (!go.hidden) { pin(go, box, 0); go.style.setProperty('--d', R * 2 * SMALL * unit * H / VIEW * 1.09 + 'px'); }
    const still = calm && !tween && quiet >= 50 && Math.abs(vx) < .01 && Math.abs(vs) < .01 && !lean;
    if (still) playing = false; else requestAnimationFrame(frame);
  }
  function wake() { if (playing || !seen) return; playing = true; last = performance.now(); requestAnimationFrame(frame); }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(home);
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', () => { seen = false; home.classList.remove('on'); canvas.remove(); });

  home.prepend(canvas); home.classList.add('on'); size(); new ResizeObserver(size).observe(home);
  const begin = () => { say('PRESS THE', 'YELLOW BUTTON'); };
  begin(); Promise.allSettled([document.fonts.load(`800 40px ${SANS}`), document.fonts.load(`400 40px ${PIXEL}`)]).then(() => { lettered.forEach(f => f()); if (now < 0) begin(); wake(); });
})();
