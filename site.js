(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  $('#year').textContent = new Date().getFullYear();

  /* Coming back from a project page: land right on the work, then turn smooth scrolling on */
  addEventListener('load', () => document.fonts.ready.then(() => { const to = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (to) to.scrollIntoView(); requestAnimationFrame(() => document.documentElement.classList.add('ready')); }));

  /* Image viewer */
  const viewer = $('#viewer'), img = $('#viewImg');
  let set = [], at = 0;
  const go = i => { at = (i + set.length) % set.length; const m = set[at].querySelector('img'); img.src = m.src; img.alt = m.alt; $('#viewCap').textContent = `${set[at].dataset.title}, ${at + 1} of ${set.length}`; };
  $$('.shot').forEach(b => b.addEventListener('click', () => { set = [...b.parentElement.children]; go(set.indexOf(b)); viewer.showModal(); }));
  $$('[data-step]').forEach(b => b.addEventListener('click', () => go(at + +b.dataset.step)));
  $('#viewClose').addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => set[at].focus());
  viewer.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) go(at + d); });
  let x0 = 0;
  img.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  img.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 40) go(at - Math.sign(d)); });

  /* Drag between the wireframe and the finished claw */
  const split = $('.split'); if (!split) return; /* the rest is for the home page */
  const cut = split.querySelector('input');
  cut.addEventListener('input', () => split.style.setProperty('--cut', cut.value + '%'));

  /* The tools: balls that fall into the tray and can be thrown */
  const tray = $('.tray');
  tray.querySelectorAll('li').forEach(li => li.addEventListener('pointerdown', () => { $('.name').textContent = li.textContent; })); /* on phones the name shows under the balls */
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { $('.shake').parentElement.remove(); return; }
  tray.classList.add('live');
  let w = 0, h = 0, r = 0, seen = false, on = false, last = 0;
  const balls = [...tray.querySelectorAll('li')].map((el, i) => ({ el, i, x: 0, y: 0, vx: 0, vy: 0, a: 0, held: null }));
  function fit() {
    const first = !w; w = tray.clientWidth; h = tray.clientHeight - 46;
    r = Math.min(72, Math.max(41, Math.sqrt(w * h / balls.length) * .4)); tray.style.setProperty('--b', r * 2 + 'px');
    const cols = Math.max(2, Math.floor(w / (r * 2.2)));
    if (first) balls.forEach(b => { b.x = r + (w - 2 * r) * ((b.i % cols) + .5) / cols + (b.i % 3 - 1) * 5; b.y = -r - Math.floor(b.i / cols) * r * 2.3 - (b.i % 2) * 20; b.vx = (b.i % 5 - 2) * 30; });
    start();
  }
  function step(t) {
    if (!seen) { on = false; return; }
    const dt = Math.min(.032, (t - last) / 1000 || .016) / 4; last = t; let busy = false;
    for (let n = 0; n < 4; n++) {
      for (const b of balls) {
        if (b.held) { b.vx = (b.held.x - b.x) * 16; b.vy = (b.held.y - b.y) * 16; } else b.vy += 1900 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.vx * dt / r;
        if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx) * .5; } if (b.x > w - r) { b.x = w - r; b.vx = -Math.abs(b.vx) * .5; }
        if (b.y > h - r) { b.y = h - r; b.vy = b.vy > 60 ? -b.vy * .38 : 0; b.vx *= .985; }
      }
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, o = 2 * r - d; if (o <= 0) continue;
        const nx = dx / d, ny = dy / d, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny, p = o * .5;
        if (!a.held) { a.x -= nx * p; a.y -= ny * p; } if (!b.held) { b.x += nx * p; b.y += ny * p; }
        if (v < 0) { const k = v * (v < -60 ? .68 : .5); a.vx += nx * k; a.vy += ny * k; b.vx -= nx * k; b.vy -= ny * k; }
      }
    }
    for (const b of balls) { b.vx *= .995; const tilt = Math.sin(b.a) * 9; b.el.style.transform = `translate(${b.x - r}px, ${b.y - r}px) rotate(${tilt}deg)`; if (b.held || Math.abs(b.vx) + Math.abs(b.vy) > 14) busy = true; }
    still = busy ? 0 : still + 1;
    if (still > 90) on = false; else requestAnimationFrame(step);
  }
  let still = 0;
  const start = () => { still = 0; if (on || !seen) return; on = true; last = performance.now(); requestAnimationFrame(step); };
  balls.forEach(b => {
    const point = e => { const q = tray.getBoundingClientRect(); return { x: e.clientX - q.left, y: e.clientY - q.top }; };
    b.el.addEventListener('pointerdown', e => { b.el.setPointerCapture(e.pointerId); b.held = point(e); b.from = { ...b.held, t: e.timeStamp }; start(); });
    b.el.addEventListener('pointermove', e => { if (b.held) b.held = point(e); });
    for (const n of ['pointerup', 'pointercancel']) b.el.addEventListener(n, e => { /* a quick tap makes it hop */ if (b.held && n === 'pointerup' && e.timeStamp - b.from.t < 260 && Math.hypot(b.held.x - b.from.x, b.held.y - b.from.y) < 8) { b.vy = -900; b.vx = (Math.random() - .5) * 500; } b.held = null; });
  });
  $('.shake').addEventListener('click', () => { for (const b of balls) { b.vy = -700 - Math.random() * 800; b.vx = (Math.random() - .5) * 1600; } start(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; start(); }, { threshold: .25 }).observe(tray);
  new ResizeObserver(fit).observe(tray);
  let y0 = scrollY; /* scrolling makes them hop */
  addEventListener('scroll', () => {
    const d = Math.min(60, Math.abs(scrollY - y0)), way = Math.sign(scrollY - y0); y0 = scrollY; if (!seen || d < 2) return;
    for (const b of balls) if (!b.held && b.vy > -60) { b.vy -= d * (4 + Math.random() * 7); b.vx += way * d * (Math.random() * 5 - 1); }
    start();
  }, { passive: true });
})();
