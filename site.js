/* The editor: artboard, tools, panels and windows. The 3D drawing is in scene.js. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const make = (tag, cls, props) => Object.assign(document.createElement(tag), { className: cls || '' }, props);
  const ARROWS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const COLOURS = ['#ffd400', '#ff4a1c', '#ff9ec4', '#d3dcff', '#1557ff', '#0b7a4b', '#17171f', '#ffffff'];
  const stage = $('#stage'), board = $('#board'), over = $('#over'), paint = $('#paint'), ink = $('#ink'), root = document.documentElement;
  const calm = Scene3D.calm, small = matchMedia('(max-width: 860px)');
  Scene3D.init(stage);

  /* Follows a pointer from press to release */
  function drag(el, start) {
    el.addEventListener('pointerdown', e => {
      if (e.button) return;
      const move = start(e);
      if (!move) return;
      el.setPointerCapture(e.pointerId);
      const end = ev => {
        el.removeEventListener('pointermove', move);
        ['pointerup', 'pointercancel'].forEach(t => el.removeEventListener(t, end));
        move.end && move.end(ev);
      };
      el.addEventListener('pointermove', move);
      ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, end));
    });
  }

  /* ---------- Undo and redo ---------- */
  const past = [], future = [];
  const record = (undo, redo) => { past.push([undo, redo]); future.length = 0; };
  const undo = () => { const s = past.pop(); if (s) { s[0](); future.push(s); refresh(); } };
  const redo = () => { const s = future.pop(); if (s) { s[1](); past.push(s); refresh(); } };

  /* ---------- Things on the artboard ---------- */
  const objs = [];
  let picked = null;
  const knobs = ['size', 'turn'].map(k => make('button', 'knob ' + k, { type: 'button', tabIndex: -1, ariaLabel: k === 'size' ? 'Resize' : 'Rotate' }));

  function place(o, v) {
    Object.assign(o.v, v);
    for (const { style: s } of o.label ? [o.el, o.label] : [o.el]) { s.setProperty('--x', o.v.x + 'px'); s.setProperty('--y', o.v.y + 'px'); s.setProperty('--r', o.v.r + 'deg'); s.setProperty('--s', o.v.s); }
    Scene3D.kick();
  }
  function paintObj(o, c) {
    o.color = c;
    const clip = $$('.clip')[TRACKS.findIndex(t => t.name === o.name)]; if (clip) clip.style.setProperty('--c', c);
    if (o.item && o.item.type === 'folder') Scene3D.color(o.item, c); else o.el.style.color = c;
  }
  function show(o, on) { o.el.style.visibility = on ? '' : 'hidden'; if (o.label) o.label.hidden = !on; o.off = !on; if (o.item) o.item.el.hidden = !on; Scene3D.kick(); }
  function change(o, fn) { /* Runs a change that can be undone */
    const a = { ...o.v }, c = o.color;
    fn();
    const b = { ...o.v }, d = o.color;
    if (JSON.stringify([a, c]) !== JSON.stringify([b, d])) record(() => { place(o, a); if (c) paintObj(o, c); }, () => { place(o, b); if (d) paintObj(o, d); });
  }

  function adopt(el, own) {
    const o = { el, name: el.dataset.layer, own, v: { x: 0, y: 0, r: 0, s: 1 }, color: el.dataset.color, off: false };
    objs.push(o);
    const hit = $('.hit', el);
    if (hit) {
      o.state = { hot: false, open: false, yaw: +el.dataset.yaw || 0, width: () => el.offsetWidth * o.v.s * zoom * (o.as ?? 1), turn: () => o.v.r + (o.ar || 0) };
      o.item = { el: hit, state: o.state, color: o.color, kind: el.dataset.kind, type: el.dataset.kind ? 'sticker' : 'folder', images: (el.dataset.images || '').split(' ') };
      Scene3D.add(o.item);
      if (el.dataset.open) { /* A copy of the label above the 3D layer, clear of the shadows */
        o.label = make('div', el.className + ' label'); o.label.append(make('span', 'hit'), $('.tag', el).cloneNode(true)); over.append(o.label);
      }
      const hot = v => () => { o.state.hot = v; Scene3D.kick(); };
      el.addEventListener('pointerenter', hot(true)); el.addEventListener('pointerleave', hot(false));
      el.addEventListener('focus', hot(true)); el.addEventListener('blur', hot(false));
    }
    drag(el, e => {
      if (e.target.closest('.knob') || el.querySelector('[contenteditable]')) return;
      if (time < LEN) settle();
      const x = e.clientX, y = e.clientY, a = { ...o.v }; let far = false;
      pick(o);
      const move = ev => {
        const dx = ev.clientX - x, dy = ev.clientY - y;
        if (!far && Math.hypot(dx, dy) < 5) return;
        far = true; place(o, { x: a.x + dx / zoom, y: a.y + dy / zoom });
      };
      move.end = ev => {
        o.dragged = far;
        if (far) { const b = { ...o.v }; record(() => place(o, a), () => place(o, b)); setTimeout(() => { o.dragged = false; }); }
        else if (ev.type === 'pointerup' && o.item && o.item.type === 'sticker') react(o, ev.clientX, ev.clientY);
      };
      return move;
    });
    el.addEventListener('focus', () => { if (time < LEN) settle(); if (el.matches(':focus-visible')) pick(o); });
    el.addEventListener('keydown', e => {
      const d = ARROWS[e.key];
      if (!d || e.target !== el) return;
      e.preventDefault(); const n = e.shiftKey ? 20 : 4;
      change(o, () => place(o, { x: o.v.x + d[0] * n, y: o.v.y + d[1] * n })); props();
    });
    if (el.dataset.open) el.addEventListener('click', e => { if (!o.dragged && !e.target.closest('.knob')) openWin(el.dataset.open, el); });
    if (own) el.addEventListener('dblclick', () => { if (el.classList.contains('free')) edit(o); });
    return o;
  }
  function react(o, x, y) {
    if (calm) return;
    o.item.spin = Math.PI * 2; Scene3D.kick();
    for (let i = 0; i < 8; i++) {
      const im = make('img', 'burst', { src: Emoji.flat(o.item.kind), alt: '' }), size = 20 + Math.random() * 22, dx = (Math.random() - .5) * 180, up = 160 + Math.random() * 200;
      im.style.cssText = `width:${size}px;left:${x - size / 2}px;top:${y - size / 2}px`;
      document.body.append(im);
      im.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: `translate(${dx * .4}px,${-up * .35}px)`, opacity: 1, offset: .25 }, { transform: `translate(${dx}px,${-up}px) scale(.7)`, opacity: 0 }], { duration: 1100 + Math.random() * 700, delay: i * 40, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'backwards' }).onfinish = () => im.remove();
    }
  }
  function detach(o) {
    if (picked === o) pick(null);
    objs.splice(objs.indexOf(o), 1); o.el.remove(); if (o.item) Scene3D.remove(o.item);
  }
  function attach(o) { board.append(o.el); objs.push(o); if (o.item) Scene3D.add(o.item); }
  function drop(el, x, y, name) {
    el.dataset.layer = name; el.tabIndex = 0; el.style.left = x + 'px'; el.style.top = y + 'px';
    board.append(el);
    return adopt(el, true);
  }
  function removePicked() {
    const o = picked;
    if (!o) return;
    if (!o.own) { show(o, false); record(() => show(o, true), () => show(o, false)); pick(null); return; }
    detach(o); record(() => attach(o), () => detach(o)); refresh();
  }

  /* Resize and rotate from the selection */
  knobs.forEach((k, i) => drag(k, e => {
    e.stopPropagation();
    const o = picked, b = o.el.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, a = { ...o.v };
    const at = ev => [Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI, Math.hypot(ev.clientX - cx, ev.clientY - cy)], [a0, d0] = at(e);
    const move = ev => {
      const [t, d] = at(ev);
      if (i) { let r = t - a0 + a.r; r = ((r + 540) % 360) - 180; place(o, { r: Math.abs(r) < 3 ? 0 : Math.round(r) }); }
      else place(o, { s: clamp(+(a.s * d / d0).toFixed(3), .3, 3) });
      props();
    };
    move.end = () => { const c = { ...o.v }; record(() => place(o, a), () => place(o, c)); };
    return move;
  }));

  function pick(o) {
    if (picked) picked.el.classList.remove('on');
    picked = o;
    knobs.forEach(k => k.remove());
    if (o) { o.el.classList.add('on'); if (o.item || !$('[contenteditable]', o.el)) o.el.append(...knobs); }
    refresh();
  }

  /* ---------- Panels ---------- */
  const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/></svg>', SHUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10c2 3 5 5 9 5s7-2 9-5M6 14l-2 3M12 15v4M18 14l2 3"/></svg>';
  function swatches(now, fn) {
    const row = make('div', 'swatches');
    COLOURS.forEach(c => {
      const b = make('button', '', { type: 'button', ariaLabel: 'Colour ' + c });
      b.style.setProperty('--c', c); b.setAttribute('aria-pressed', c === now); b.onclick = () => { fn(c); refresh(); };
      row.append(b);
    });
    return row;
  }
  function field(name, min, max, get, set, unit) {
    const l = make('label', 'field'), i = make('input', '', { type: 'range', min, max }), out = make('output');
    const o = picked; let a;
    i.value = get(); out.textContent = Math.round(get()) + unit;
    i.oninput = () => { a = a || { ...o.v }; set(+i.value); out.textContent = i.value + unit; };
    i.onchange = () => { const from = a, b = { ...o.v }; a = null; if (from) record(() => place(o, from), () => place(o, b)); };
    l.append(name, i, out);
    return l;
  }
  function props() {
    if (small.matches) return;
    const box = $('#props'), o = picked, h = make('h2', '', { textContent: o ? o.name : 'Artboard' });
    box.replaceChildren(h);
    if (!o) { box.append('Background', swatches(boardColor, setBoard)); return; }
    box.append(field('Size', 30, 300, () => o.v.s * 100, v => place(o, { s: v / 100 }), '%'), field('Rotate', -180, 180, () => o.v.r, v => place(o, { r: v }), '°'));
    if (o.color) box.append(swatches(o.color, c => change(o, () => paintObj(o, c))));
    if (o.el.dataset.open) box.append(make('button', 'btn', { type: 'button', textContent: 'Open folder', onclick: () => openWin(o.el.dataset.open, o.el) }));
  }
  let boardColor = '#1557ff';
  function setBoard(c) {
    const a = boardColor, go = v => { boardColor = v; board.style.setProperty('--board', v); };
    go(c); record(() => go(a), () => go(c));
  }
  function refresh() {
    props();
    $('#layers').replaceChildren(...[...objs].reverse().map(o => {
      const li = make('li', (o === picked ? 'on ' : '') + (o.off ? 'off' : '')), b = make('button', '', { type: 'button' }), eye = make('button', '', { type: 'button', ariaLabel: (o.off ? 'Show ' : 'Hide ') + o.name, innerHTML: o.off ? SHUT : EYE });
      const chip = make('i'); chip.style.setProperty('--c', o.color || Emoji.COLORS[o.item.kind][0]);
      b.append(chip, make('span', '', { textContent: o.name }));
      b.onclick = () => pick(o);
      eye.onclick = () => { const on = o.off; show(o, on); record(() => show(o, !on), () => show(o, on)); if (!on && picked === o) pick(null); else refresh(); };
      li.append(b, eye);
      return li;
    }));
  }

  /* ---------- Zoom, pan and rulers ---------- */
  let zoom = 1, px = 0, py = 0, cursor = null;
  function view(z, x, y) {
    zoom = clamp(z, .4, 3); px = x; py = y;
    [board, over].forEach(({ style: s }) => { s.setProperty('--z', zoom); s.setProperty('--px', px + 'px'); s.setProperty('--py', py + 'px'); });
    $('#zoomNum').textContent = Math.round(zoom * 100) + '%';
    Scene3D.kick(); rulers();
  }
  function zoomBy(k, cx, cy) {
    const b = board.getBoundingClientRect(), z = clamp(zoom * k, .4, 3), q = z / zoom - 1;
    const mx = (cx ?? b.left + b.width / 2) - (b.left + b.width / 2), my = (cy ?? b.top + b.height / 2) - (b.top + b.height / 2);
    view(z, px - mx * q, py - my * q);
  }
  function rulers() {
    if (small.matches) return;
    const s = stage.getBoundingClientRect(), b = board.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    [['#rulerX', b.left - s.left, 0], ['#rulerY', b.top - s.top - 22, 1]].forEach(([id, from, down]) => {
      const c = $(id), w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d'), len = down ? h : w;
      if (c.width !== w * dpr || c.height !== h * dpr) { c.width = w * dpr; c.height = h * dpr; }
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
      if (down) { x.translate(22, 0); x.rotate(Math.PI / 2); }
      x.fillStyle = '#565C68'; x.font = '500 10px "Mona Sans", sans-serif';
      for (let n = Math.ceil(-from / zoom / 10); from + n * 10 * zoom < len; n++) {
        const p = Math.round(from + n * 10 * zoom), big = n % 10 === 0;
        x.fillRect(p, down ? 0 : big ? 8 : 17, 1, big ? 14 : 5);
        if (down && !big) { x.clearRect(p, 5, 1, 17); }
        if (big && (down ? p > 4 : p > 24)) x.fillText(n * 10, p + 4, 12);
      }
      if (cursor) { x.fillStyle = '#1557FF'; x.fillRect((down ? cursor[1] - s.top - 22 : cursor[0] - s.left) - 1, 0, 2, 22); }
    });
  }
  let queued = false;
  stage.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    cursor = [e.clientX, e.clientY];
    if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; rulers(); }); }
  });
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) zoomBy(Math.exp(-e.deltaY * .004), e.clientX, e.clientY); else view(zoom, px - e.deltaX, py - e.deltaY);
  }, { passive: false });

  /* ---------- Tools ---------- */
  const TIPS = { move: 'Open a folder to see the work.', hand: 'Drag the artboard to move around.', brush: 'Draw on the artboard.', text: 'Click where the text should go.', sticker: 'Click to place a sticker.' };
  let tool = 'move', turnKind = 0;
  function use(t) {
    tool = t; board.dataset.tool = t; $('#tip').textContent = TIPS[t];
    $$('[data-tool][aria-pressed]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t));
  }
  $$('.tools [data-tool]').forEach(b => b.addEventListener('click', () => use(b.dataset.tool)));
  const onBoard = e => { const b = board.getBoundingClientRect(); return [(e.clientX - b.left) / zoom, (e.clientY - b.top) / zoom]; };

  function edit(o) {
    const p = o.el.firstElementChild, was = p.textContent;
    knobs.forEach(k => k.remove());
    p.contentEditable = 'plaintext-only'; if (p.contentEditable !== 'plaintext-only') p.contentEditable = 'true';
    p.focus(); getSelection().selectAllChildren(p);
    p.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); p.blur(); } });
    p.addEventListener('blur', () => {
      p.removeAttribute('contenteditable'); const now = p.textContent.trim();
      if (!now) { detach(o); refresh(); return; }
      o.name = now.slice(0, 24);
      if (o.fresh) { o.fresh = false; record(() => detach(o), () => attach(o)); }
      else if (now !== was) { const set = v => { p.textContent = v; o.name = v.slice(0, 24); }; record(() => set(was), () => set(now)); }
      if (picked === o) pick(o); else refresh();
    }, { once: true });
  }

  drag(stage, e => {
    if (e.target.closest('.obj, .knob')) return;
    if (tool === 'move') { pick(null); return; }
    const [x, y] = onBoard(e);
    if (tool === 'hand') { const sx = e.clientX - px, sy = e.clientY - py; return ev => view(zoom, ev.clientX - sx, ev.clientY - sy); }
    if (tool === 'brush') {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'), pts = [[x, y]];
      p.setAttribute('style', `stroke:${ink.value};stroke-width:${small.matches ? 9 : 14};fill:none`);
      p.setAttribute('d', `M${x} ${y}h.1`); paint.append(p);
      const move = ev => {
        pts.push(onBoard(ev));
        p.setAttribute('d', `M${pts[0]}` + pts.slice(1).map((q, i) => `Q${pts[i]} ${(pts[i][0] + q[0]) / 2} ${(pts[i][1] + q[1]) / 2}`).join(''));
      };
      move.end = ev => {
        const under = pts.length < 3 && objs.find(o => { const b = o.el.getBoundingClientRect(); return o.el.dataset.open && !o.off && ev.clientX > b.left && ev.clientX < b.right && ev.clientY > b.top && ev.clientY < b.bottom; });
        if (under) { p.remove(); openWin(under.el.dataset.open, under.el); return; }
        record(() => p.remove(), () => paint.append(p));
      };
      return move;
    }
    if (tool === 'sticker') {
      const kind = Emoji.KINDS[turnKind++ % Emoji.KINDS.length], el = make('div', 'obj sticker');
      el.dataset.kind = kind; el.append(make('span', 'hit'));
      const o = drop(el, x, y, kind[0].toUpperCase() + kind.slice(1));
      record(() => detach(o), () => attach(o)); use('move'); pick(o);
      return;
    }
    if (tool === 'text') {
      e.preventDefault();
      const el = make('div', 'obj free'); el.dataset.color = ink.value; el.style.color = ink.value; el.append(make('p', '', { textContent: 'Your text' }));
      const o = drop(el, x, y, 'Text'); o.fresh = true; use('move'); pick(o); edit(o);
    }
  });

  /* ---------- Windows ---------- */
  const wins = $$('.win'), stack = []; let step = 0;
  const from = new Map();
  function tabs() {
    $('#tabs').replaceChildren(...stack.map(w => w).sort((a, b) => wins.indexOf(a) - wins.indexOf(b)).map(w => {
      const b = make('button', '', { type: 'button', textContent: $('h2', w).textContent }); b.setAttribute('aria-pressed', w === stack.at(-1)); b.onclick = () => front(w); return b;
    }));
    stack.forEach((w, i) => { w.style.zIndex = 10 + i; w.classList.toggle('top', w === stack.at(-1)); });
  }
  function front(w) { stack.splice(stack.indexOf(w), 1); stack.push(w); tabs(); }
  function folderOf(id) { return objs.find(o => o.el.dataset.open === id); }
  function openWin(id, opener) {
    if (time < LEN) settle();
    const w = document.getElementById(id), f = folderOf(id);
    if (!w || !wins.includes(w)) return;
    if (!stack.includes(w)) {
      w.hidden = false; stack.push(w);
      from.set(w, opener || document.activeElement);
      if (!w.dataset.set) {
        w.dataset.set = 1; const n = step++ % 5;
        w.style.left = clamp((innerWidth - w.offsetWidth) / 2 - 60 + n * 28, 8, innerWidth) + 'px';
        w.style.top = clamp((innerHeight - w.offsetHeight) / 2 - 20 + n * 22, 52, innerHeight) + 'px';
      }
      if (f) { f.state.open = true; Scene3D.kick(); }
      const o = opener && opener.isConnected ? opener.getBoundingClientRect() : null, b = w.getBoundingClientRect();
      if (!calm) w.animate([{ transformOrigin: o ? `${o.left + o.width / 2 - b.left}px ${o.top + o.height / 2 - b.top}px` : '50% 50%', transform: 'scale(.15)', opacity: 0 }, { transformOrigin: o ? `${o.left + o.width / 2 - b.left}px ${o.top + o.height / 2 - b.top}px` : '50% 50%', transform: 'none', opacity: 1 }], { duration: 380, delay: f ? 130 : 0, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      w.dispatchEvent(new Event('shown'));
    }
    front(w); w.focus({ preventScroll: true });
    if (id !== 'viewer') history.replaceState(null, '', '#' + id);
  }
  function closeWin(w) {
    if (!stack.includes(w)) return;
    stack.splice(stack.indexOf(w), 1); w.hidden = true; tabs();
    const f = folderOf(w.id); if (f) { f.state.open = f.state.hot = false; Scene3D.kick(); }
    const top = stack.at(-1), back = from.get(w);
    if (back && back.isConnected && back.offsetParent) back.focus({ preventScroll: true }); else if (top) top.focus({ preventScroll: true });
    history.replaceState(null, '', top && top.id !== 'viewer' ? '#' + top.id : location.pathname);
  }
  wins.forEach(w => {
    w.addEventListener('pointerdown', () => { if (w !== stack.at(-1)) front(w); }, true);
    $('[data-close]', w).addEventListener('click', () => closeWin(w));
    const max = () => { w.classList.toggle('full'); $('[data-max]', w).setAttribute('aria-label', w.classList.contains('full') ? 'Make smaller' : 'Fill the screen'); };
    $('[data-max]', w).addEventListener('click', max);
    $('.bar', w).addEventListener('dblclick', e => { if (!e.target.closest('button')) max(); });
    drag($('.bar', w), e => {
      if (e.target.closest('button') || w.classList.contains('full') || small.matches) return;
      const dx = e.clientX - w.offsetLeft, dy = e.clientY - w.offsetTop;
      return ev => { w.style.left = clamp(ev.clientX - dx, 90 - w.offsetWidth, innerWidth - 90) + 'px'; w.style.top = clamp(ev.clientY - dy, 44, innerHeight - 80) + 'px'; };
    });
    const t = $('[data-thumb]', w);
    if (t) t.addEventListener('input', () => $('.grid', w).style.setProperty('--t', t.value + 'px'));
    const n = $('[data-count]', w);
    if (n) { const c = $$('.piece', w).length; n.textContent = c + (c === 1 ? ' file' : ' files'); $('.tag span', folderOf0(w.id)).textContent = c; }
  });
  function folderOf0(id) { return $(`.folder[data-open="${id}"]`); }
  ['brochures', 'campaigns'].forEach(id => { $('.tag span', folderOf0(id)).textContent = $$('#' + id + ' article').length; });
  $$('.links [data-open]').forEach(b => b.addEventListener('click', () => openWin(b.dataset.open, b)));

  /* ---------- File viewer ---------- */
  const viewer = $('#viewer'), vImg = $('#viewImg'), vZoom = $('#viewZoom'), film = $('#film');
  let files = [], at = 0;
  function fitView() {
    if (viewer.hidden || !files.length) return;
    const box = vImg.parentElement, im = $('img', files[at]), w = +im.getAttribute('width'), h = +im.getAttribute('height');
    const cs = 40, k = Math.min((box.offsetWidth - cs) / w, (box.offsetHeight - cs) / h) * +vZoom.value;
    vImg.style.width = w * k + 'px'; vImg.style.height = h * k + 'px';
  }
  function showFile(i) {
    at = (i + files.length) % files.length;
    const im = $('img', files[at]);
    vImg.src = im.src; vImg.alt = im.alt; vZoom.value = 1; fitView();
    $('#viewCap').replaceChildren(...[...$('.cap', files[at]).children].map(c => c.cloneNode(true)));
    $('#viewNum').textContent = `${at + 1} of ${files.length}`;
    [...film.children].forEach((b, n) => { b.setAttribute('aria-pressed', n === at); if (n === at) film.scrollLeft = b.offsetLeft - film.offsetLeft - film.clientWidth / 2; });
  }
  $$('.piece').forEach(p => p.addEventListener('click', () => {
    files = $$('.piece', p.closest('.grid'));
    film.replaceChildren(...files.map((f, i) => { const b = make('button', '', { type: 'button', ariaLabel: `File ${i + 1}` }); b.append(make('img', '', { src: $('img', f).src, alt: '' })); b.onclick = () => showFile(i); return b; }));
    openWin('viewer', p); showFile(files.indexOf(p));
  }));
  $$('[data-step]').forEach(b => b.addEventListener('click', () => showFile(at + +b.dataset.step)));
  vZoom.addEventListener('input', fitView);
  new ResizeObserver(fitView).observe(vImg.parentElement);
  viewer.addEventListener('keydown', e => { const a = ARROWS[e.key]; if (a && a[0] && e.target.type !== 'range') { e.preventDefault(); showFile(at + a[0]); } });
  let swipe = null;
  vImg.addEventListener('pointerdown', e => { swipe = +vZoom.value === 1 ? e.clientX : null; if (swipe !== null) vImg.setPointerCapture(e.pointerId); });
  vImg.addEventListener('pointerup', e => { const d = swipe === null ? 0 : e.clientX - swipe; if (Math.abs(d) > 40) showFile(at - Math.sign(d)); swipe = null; });
  vImg.style.touchAction = 'pan-y pinch-zoom';

  /* ---------- Brochures: turn the pages ---------- */
  $$('[data-book]').forEach(sec => {
    const book = $('.book', sec), leaves = $$('.leaf', book), last = leaves.length, pages = last * 2, [back, forth] = ['-1', '1'].map(v => $(`[data-turn="${v}"]`, sec));
    let open = 0;
    const set = () => {
      leaves.forEach((l, i) => { l.style.setProperty('--t', i < open ? 1 : 0); l.style.zIndex = i < open ? i + 1 : last - i; });
      book.style.setProperty('--shift', open === 0 ? '-25%' : open === last ? '25%' : '0%');
      back.disabled = open === 0; forth.disabled = open === last;
      $('.book-num', sec).textContent = open === 0 ? 'Front cover' : open === last ? 'Back cover' : `Pages ${open * 2} and ${open * 2 + 1} of ${pages}`;
    };
    const turn = v => {
      const to = clamp(open + v, 0, last);
      if (to === open) return;
      const leaf = leaves[Math.min(open, to)];
      open = to; set(); leaf.style.zIndex = 99; setTimeout(set, calm ? 0 : 720);
    };
    [back, forth].forEach(b => b.addEventListener('click', () => turn(+b.dataset.turn)));
    drag(book, e => {
      const box = book.getBoundingClientRect(), x = e.clientX, v = open === 0 ? 1 : open === last ? -1 : x >= box.left + box.width / 2 ? 1 : -1, leaf = leaves[v > 0 ? open : open - 1];
      let k = 0, far = false;
      const move = ev => {
        const dx = (x - ev.clientX) * v;
        if (Math.abs(dx) < 6 && !far) return;
        far = true; k = clamp(dx / box.width, 0, 1);
        leaf.classList.add('held'); leaf.style.zIndex = 99; leaf.style.setProperty('--t', v > 0 ? k : 1 - k);
      };
      move.end = ev => { leaf.classList.remove('held'); if (ev.type === 'pointerup' && (!far || k > .3)) turn(v); else set(); };
      return move;
    });
    set();
  });

  /* ---------- Campaigns: one idea in every format ---------- */
  $$('[data-formats]').forEach(sec => {
    const host = $('.format-stage', sec), box = $('.format', sec), imgs = $$('img', box), buttons = $$('.seg button', sec);
    let on = 0;
    const fit = () => {
      if (!host.clientWidth) return;
      const w = +imgs[on].getAttribute('width'), h = +imgs[on].getAttribute('height'), k = Math.min(host.clientWidth / w, host.clientHeight / h);
      box.style.width = w * k + 'px'; box.style.height = h * k + 'px';
      imgs.forEach((m, i) => { m.classList.toggle('on', i === on); m.setAttribute('aria-hidden', i !== on); });
    };
    buttons.forEach((b, i) => b.addEventListener('click', () => { on = i; buttons.forEach(x => x.setAttribute('aria-pressed', x === b)); fit(); }));
    new ResizeObserver(fit).observe(host);
  });

  /* ---------- Timeline: the opening animation ---------- */
  const LEN = 6, IN = .9, clock = $('#clock'), scrub = $('#scrub');
  let time = LEN, playing = false, tick = 0;
  const TRACKS = [ /* when each one enters, in seconds: drag the clips to change it */
    { name: 'Text', at: 0, c: '#ffffff', of: o => !o.item && !o.own }, { name: 'Posters', at: .8 }, { name: 'Graphics', at: 1.4 }, { name: 'Brochures', at: 2 }, { name: 'Campaigns', at: 2.6 },
    { name: 'Stickers', at: 3.4, c: '#FFE05C', of: o => o.item?.type === 'sticker' && !o.own }
  ];
  const spring = p => p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2.3 * (p - 1) ** 3 + 1.3 * (p - 1) ** 2;
  function pose(t) {
    time = t;
    TRACKS.forEach(tr => objs.filter(tr.of || (o => !o.own && o.name === tr.name)).forEach(o => {
      const p = clamp((t - tr.at) / IN, 0, 1), k = spring(p), type = o.item ? o.item.type : 'text';
      const go = { text: [(k - 1) * 70, 0, .85 + k * .15], folder: [(1 - k) * board.clientHeight * .5, (1 - k) * -28, p && .5 + k * .5], sticker: [(k - 1) * 120, (1 - k) * -200, k] }[type];
      o.ar = go[1]; o.as = go[2];
      for (const { style: s } of o.label ? [o.el, o.label] : [o.el]) { s.setProperty('--ay', go[0] + 'px'); s.setProperty('--ar', go[1] + 'deg'); s.setProperty('--as', go[2]); s.opacity = type === 'sticker' ? '' : clamp(p * 2.5, 0, 1); }
      if (type === 'folder') o.state.cue = playing && t > tr.at + .5 && t < tr.at + 1.7;
    }));
    scrub.value = t; $('#head').style.setProperty('--t', t);
    clock.textContent = `0:0${t.toFixed(1)}`; scrub.setAttribute('aria-valuetext', t.toFixed(1) + ' seconds');
    Scene3D.kick();
  }
  const ICON = { false: 'M7 4.5v15L19.5 12z', true: 'M7 5h3v14H7zM14 5h3v14h-3z' };
  function play(on) {
    if (on === playing) return;
    playing = on; cancelAnimationFrame(tick);
    $('#play').setAttribute('aria-label', on ? 'Pause' : 'Play'); $('#play path').setAttribute('d', ICON[on]);
    if (!on) { pose(time); return; }
    if (time >= LEN) pose(0);
    let last = performance.now();
    const step = now => {
      let t = time + Math.min(.1, (now - last) / 1000); last = now;
      if (t >= LEN) { if ($('#loop').getAttribute('aria-pressed') === 'true') t = 0; else { pose(LEN); play(false); return; } }
      pose(t); tick = requestAnimationFrame(step);
    };
    tick = requestAnimationFrame(step);
  }
  $('#play').addEventListener('click', () => play(!playing));
  $('#rewind').addEventListener('click', () => { play(false); pose(0); });
  $('#loop').addEventListener('click', e => { const b = e.currentTarget; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); });
  scrub.addEventListener('input', () => { play(false); pose(+scrub.value); });
  const settle = () => { play(false); pose(LEN); };
  TRACKS.forEach(tr => {
    const row = make('div'), clip = make('button', 'clip', { type: 'button', ariaLabel: tr.name + ' clip. Left and right arrows change when it enters.' }), first = tr.at;
    const put = v => { tr.at = clamp(Math.round(v * 10) / 10, 0, LEN - IN); clip.style.setProperty('--at', tr.at); pose(time); };
    const save = a => { const b = tr.at; if (a !== b) record(() => put(a), () => put(b)); };
    tr.reset = () => put(first);
    clip.style.setProperty('--c', tr.c || $('.f-' + tr.name.toLowerCase()).dataset.color); clip.style.setProperty('--at', tr.at);
    drag(clip, e => {
      const x = e.clientX, a = tr.at, w = $('#tracks').clientWidth, move = ev => put(a + (ev.clientX - x) / w * LEN);
      move.end = () => save(a);
      return move;
    });
    clip.addEventListener('keydown', e => { const d = ARROWS[e.key]; if (d && d[0]) { e.preventDefault(); const a = tr.at; put(a + d[0] * .1); save(a); } });
    row.append(clip); $('#tracks').append(row); $('#names').append(make('span', '', { textContent: tr.name })); tr.clip = clip;
  });

  /* ---------- Menus and shortcuts ---------- */
  const start = () => { settle(); TRACKS.forEach(t => t.reset()); objs.filter(o => o.own).forEach(detach); objs.forEach(o => { place(o, { x: 0, y: 0, r: o.r0 || 0, s: 1 }); show(o, true); if (o.color) paintObj(o, o.el.dataset.color); }); paint.replaceChildren(); boardColor = '#1557ff'; board.style.removeProperty('--board'); past.length = future.length = 0; pick(null); view(1, 0, 0); };
  const CMD = {
    undo, redo, delete: removePicked, reset: start, play: () => { CMD.closeall(); play(!playing); }, timeline: () => { $('#timeline').hidden = !$('#timeline').hidden; }, closeall: () => [...stack].forEach(closeWin),
    zoomin: () => zoomBy(1.25), zoomout: () => zoomBy(.8), fit: () => view(1, 0, 0), grid: () => board.classList.toggle('grid-on')
  };
  const run = c => { const [a, b] = c.split(':'); b ? openWin(b, folderOf0(b)) : CMD[a](); };
  const menus = $$('.menu');
  const shut = () => menus.forEach(m => { $('[role=menu]', m).hidden = true; $('button', m).setAttribute('aria-expanded', false); });
  const drop1 = m => { shut(); $('[role=menu]', m).hidden = false; $('button', m).setAttribute('aria-expanded', true); };
  const isOpen = m => !$('[role=menu]', m).hidden;
  menus.forEach((m, i) => {
    const b = $('button', m), list = $$('[role=menuitem]', m);
    b.addEventListener('click', () => isOpen(m) ? shut() : drop1(m));
    m.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && menus.some(isOpen) && !isOpen(m)) drop1(m); });
    m.addEventListener('keydown', e => {
      const a = ARROWS[e.key];
      if (e.key === 'Escape' && isOpen(m)) { e.stopPropagation(); shut(); b.focus(); }
      if (!a) return;
      e.preventDefault();
      if (a[1]) { if (!isOpen(m)) drop1(m); list[(list.indexOf(document.activeElement) + a[1] + list.length) % list.length].focus(); }
      else { const n = menus[(i + a[0] + menus.length) % menus.length], was = isOpen(m); if (was) drop1(n); $('button', n).focus(); }
    });
  });
  addEventListener('pointerdown', e => { if (!e.target.closest('.menu')) shut(); }, true);
  $$('[data-cmd]').forEach(b => b.addEventListener('click', () => { shut(); run(b.dataset.cmd); }));
  addEventListener('keydown', e => {
    if (e.target.closest('input:not([type=range]):not([type=color]), [contenteditable]')) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'escape') { if (stack.length) closeWin(stack.at(-1)); else { use('move'); pick(null); } return; }
    if (stack.length && e.target.closest('.win')) return;
    const t = { v: 'move', h: 'hand', b: 'brush', t: 'text', s: 'sticker' }[k];
    if (k === ' ' && !e.target.closest('button')) { e.preventDefault(); play(!playing); }
    else if (t) use(t);
    else if (k === 'delete' || k === 'backspace') removePicked();
    else if (k === '+' || k === '=') CMD.zoomin(); else if (k === '-') CMD.zoomout(); else if (k === '0') CMD.fit(); else if (k === 'g') CMD.grid();
  });

  /* ---------- Start ---------- */
  const name = $('#name'), text = name.textContent.trim();
  name.setAttribute('aria-label', text);
  name.replaceChildren(...text.split(/\s+/).flatMap((w, i) => { const s = make('span', '', { textContent: w }); return i ? [' ', s] : [s]; }));
  function fitName() {
    const narrow = small.matches, W = board.clientWidth, H = board.clientHeight;
    $$('span', name).forEach(s => { s.style.display = narrow ? 'block' : ''; });
    name.style.fontSize = '100px';
    name.style.fontSize = Math.min(100 * W * (narrow ? .8 : .9) / name.offsetWidth, 100 * H * (narrow ? .25 : .3) / name.offsetHeight) + 'px';
    rulers();
  }
  $$('.obj', board).forEach(el => { const o = adopt(el); o.r0 = el.dataset.kind === 'love' ? 14 : el.dataset.kind ? -12 : 0; place(o, { r: o.r0 }); });
  new ResizeObserver(() => { fitName(); Scene3D.kick(); }).observe(board);
  document.fonts.ready.then(fitName);
  document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', fitName);
  small.addEventListener('change', refresh);
  if (!small.matches) pick(objs[0]); else refresh();
  const linked = () => { const id = location.hash.slice(1); if (id && id !== 'viewer' && document.getElementById(id)?.matches('.win')) openWin(id, folderOf0(id)); };
  addEventListener('hashchange', linked); linked();
})();
