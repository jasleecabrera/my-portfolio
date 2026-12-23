/* The 3D layer: glossy folders and stickers drawn over the artboard.
   Every item follows an ordinary element on the page, so layout, clicks and
   keyboard use stay with the browser and this file only draws. */
window.Scene3D = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items = [];
  let ren, scene, cam, sun, stage, canvas, W = 0, H = 0, running = false, last = 0, mouse = null, ok = false;

  /* ---------- Shapes, one unit wide ---------- */
  function outline(points) {
    /* points: [x, y, corner radius] */
    const s = new THREE.Shape(), n = points.length;
    points.forEach(([x, y, r], i) => {
      const [px, py] = points[(i + n - 1) % n], [nx, ny] = points[(i + 1) % n];
      const a = Math.hypot(px - x, py - y), b = Math.hypot(nx - x, ny - y);
      const x1 = x + (px - x) / a * r, y1 = y + (py - y) / a * r, x2 = x + (nx - x) / b * r, y2 = y + (ny - y) / b * r;
      i ? s.lineTo(x1, y1) : s.moveTo(x1, y1);
      s.quadraticCurveTo(x, y, x2, y2);
    });
    s.closePath();
    return s;
  }
  const solid = (shape, depth, bevel) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 14 });
  let geo;
  function shapes() {
    geo = {
      back: solid(outline([[-.48, 0, .05], [.48, 0, .05], [.48, .66, .06], [-.02, .66, .03], [-.09, .76, .04], [-.48, .76, .06]]), .012, .014),
      front: solid(outline([[-.485, 0, .05], [.485, 0, .05], [.485, .56, .07], [-.485, .56, .07]]), .018, .02),
      paper: new THREE.PlaneGeometry(1, 1),
      ball: new THREE.SphereGeometry(.5, 48, 32)
    };
    /* Project the face straight on to the ball */
    const p = geo.ball.attributes.position, uv = geo.ball.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + .5, p.getY(i) + .5);
  }
  const gloss = color => new THREE.MeshPhysicalMaterial({ color, roughness: .34, clearcoat: .7, clearcoatRoughness: .16 });

  function picture(src, done) {
    const im = new Image();
    im.onload = () => {
      const k = 512 / Math.max(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      done(t, c.width / c.height); kick();
    };
    im.src = src;
  }

  function folder(o) {
    const g = new THREE.Group(), body = new THREE.Group(), mat = gloss(o.color);
    body.position.y = -.36;
    const back = new THREE.Mesh(geo.back, mat), hinge = new THREE.Group(), front = new THREE.Mesh(geo.front, mat);
    back.position.z = -.07; hinge.position.set(0, 0, .03); hinge.add(front);
    body.add(back, hinge);
    o.papers = o.images.slice(0, 3).map((src, i) => {
      const m = new THREE.Mesh(geo.paper, new THREE.MeshStandardMaterial({ color: '#fff', roughness: .8, side: 2 }));
      m.castShadow = m.receiveShadow = true; m.visible = false; body.add(m);
      picture(src, (t, ratio) => {
        const h = ratio > 1.2 ? .5 : .64, w = Math.min(h * ratio, .84);
        m.scale.set(w, w / ratio, 1); m.material.map = t; m.material.needsUpdate = true; m.visible = true;
      });
      return m;
    });
    [back, front].forEach(m => { m.castShadow = m.receiveShadow = true; });
    g.add(body); o.g = g; o.hinge = hinge; o.mat = mat;
  }
  function sticker(o) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), [a, b] = Emoji.COLORS[o.kind];
    c.width = c.height = 512; x.translate(256, 256); x.scale(256, 256);
    const l = x.createLinearGradient(0, -1, 0, 1); l.addColorStop(.05, a); l.addColorStop(.95, b);
    x.fillStyle = l; x.fillRect(-1, -1, 2, 2); Emoji.FACES[o.kind](x);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(geo.ball, new THREE.MeshPhysicalMaterial({ map: t, roughness: .3, clearcoat: .8, clearcoatRoughness: .1 }));
    m.castShadow = true; m.scale.z = .8;
    o.g = new THREE.Group(); o.g.add(m);
  }

  /* ---------- Items ---------- */
  function add(o) {
    /* o: { el, type, color | kind, images, state } */
    Object.assign(o, { lift: calm ? 0 : 1, open: calm ? 0 : 1, vo: 0, rx: 0, ry: 0, spin: 0, born: performance.now() + items.length * 70 });
    items.push(o);
    if (!ok) { fallback(o); return o; }
    (o.type === 'folder' ? folder : sticker)(o);
    scene.add(o.g); kick();
    return o;
  }
  function remove(o) {
    const i = items.indexOf(o);
    if (i >= 0) items.splice(i, 1);
    if (o.g) scene.remove(o.g);
    kick();
  }
  function fallback(o) {
    if (o.type === 'sticker') { o.el.style.background = `center / contain no-repeat url(${Emoji.flat(o.kind, 256)})`; return; }
    o.el.innerHTML = '<svg viewBox="0 0 100 78" aria-hidden="true"><path d="M2 10Q2 2 9 2H38L46 11H91Q98 11 98 18V70Q98 76 92 76H8Q2 76 2 70Z" fill="currentColor"/><path d="M2 24H98V70Q98 76 92 76H8Q2 76 2 70Z" fill="#fff" fill-opacity=".22"/></svg>';
    o.el.style.color = o.color;
  }
  function color(o, c) { o.color = c; if (ok) { o.mat.color.set(c); kick(); } else fallback(o); }

  /* ---------- Drawing ---------- */
  function size() {
    if (!ok) return;
    W = stage.clientWidth; H = stage.clientHeight;
    if (!W || !H) return;
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.setSize(W, H);
    const d = H / 2 / Math.tan(Math.PI / 20);
    cam.aspect = W / H; cam.position.z = d; cam.near = d * .4; cam.far = d * 1.6; cam.updateProjectionMatrix();
    const s = sun.shadow.camera, r = Math.max(W, H) * .62;
    s.left = s.bottom = -r; s.right = s.top = r; s.near = 10; s.far = 4000; s.updateProjectionMatrix();
    kick();
  }
  const to = (a, b, k) => a + (b - a) * k;
  function frame(now) {
    const dt = Math.min(.04, (now - last) / 1000 || .016); last = now;
    let moving = false;
    const box = stage.getBoundingClientRect(), k = calm ? 1 : 1 - Math.exp(-dt * 9);
    for (const o of items) {
      const b = o.el.getBoundingClientRect(), st = o.state;
      o.g.visible = b.width > 0;
      if (!o.g.visible) continue;
      const cx = b.left + b.width / 2 - box.left, cy = b.top + b.height / 2 - box.top, w = st.width();
      if (now < o.born) { moving = true; o.g.visible = false; continue; }
      const want = st.open || st.cue ? 1 : st.hot ? .7 : .2;
      if (calm) o.open = want; else { o.vo += ((want - o.open) * 130 - o.vo * 15) * dt; o.open += o.vo * dt; }
      o.lift = to(o.lift, 0, k * .7); o.spin = to(o.spin, 0, k * .5);
      const mx = mouse && !calm ? Math.max(-1, Math.min(1, (mouse.x - box.left - cx) / 500)) : 0, my = mouse && !calm ? Math.max(-1, Math.min(1, (mouse.y - box.top - cy) / 500)) : 0;
      const tx = o.type === 'folder' ? .2 + my * .12 : my * .5, ty = o.type === 'folder' ? st.yaw + mx * .3 : mx * .7;
      if (Math.abs(tx - o.rx) + Math.abs(ty - o.ry) + Math.abs(o.lift) + Math.abs(o.spin) + Math.abs(want - o.open) + Math.abs(o.vo) > .004) moving = true;
      o.rx = to(o.rx, tx, k * .7); o.ry = to(o.ry, ty, k * .7);
      o.g.position.set(cx - W / 2, H / 2 - cy + o.lift * 140, w * .1 + o.lift * 60);
      o.g.scale.setScalar(w * (1 - o.lift * .4));
      o.g.rotation.set(o.rx, o.ry + o.spin, -st.turn() * Math.PI / 180, 'ZXY');
      if (o.type !== 'folder') continue;
      o.hinge.rotation.x = .13 + o.open * .62;
      o.papers.forEach((m, i) => {
        const h = m.scale.y, side = i - 1;
        m.position.set(side * (.05 + o.open * .1), h / 2 + .04 + (2 - i) * .035 + o.open * (.2 - Math.abs(side) * .035), -.035 + i * .022);
        m.rotation.z = -side * (.03 + o.open * .13);
      });
    }
    ren.render(scene, cam);
    if (moving) requestAnimationFrame(frame); else running = false;
  }
  function kick() { if (!ok || running) return; running = true; last = performance.now(); requestAnimationFrame(frame); }

  function init(host) {
    stage = host;
    try {
      canvas = document.createElement('canvas'); canvas.id = 'gl'; canvas.setAttribute('aria-hidden', 'true');
      ren = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      ren.toneMapping = THREE.NoToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(18, 1, 1, 1000);
      const pm = new THREE.PMREMGenerator(ren); scene.environment = pm.fromScene(new THREE.RoomEnvironment(), .03).texture; scene.environmentIntensity = .66;
      sun = new THREE.DirectionalLight('#fff', 1.6); sun.position.set(-420, 620, 1200); sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = 1.5; sun.shadow.bias = -.0004;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.ShadowMaterial({ color: '#04123F', opacity: .36 }));
      floor.position.z = -24; floor.receiveShadow = true;
      scene.add(sun, floor); shapes(); stage.append(canvas); ok = true;
      canvas.addEventListener('webglcontextlost', () => { ok = false; canvas.remove(); items.forEach(fallback); });
      new ResizeObserver(size).observe(stage); size();
      addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { mouse = { x: e.clientX, y: e.clientY }; kick(); } }, { passive: true });
    } catch (e) { console.warn('3D is off:', e.message); ok = false; canvas.remove(); }
  }
  return { init, add, remove, color, kick, calm };
})();
