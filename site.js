/* Shared behaviour. Each block runs only on pages that contain its element. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ARROWS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  /* Remembered look: accent, curve, dark mode */
  let look = {};
  try { look = JSON.parse(localStorage.getItem('look') || '{}'); } catch { /* storage is off */ }
  const saveLook = part => {
    look = part ? { ...look, ...part } : {};
    try { localStorage.setItem('look', JSON.stringify(look)); } catch { /* storage is off */ }
  };

  /* Follows a pointer from press to release */
  function drag(el, start) {
    el.addEventListener('pointerdown', e => {
      if (e.button) return;
      el.setPointerCapture(e.pointerId);
      const move = start(e);
      const end = () => {
        el.removeEventListener('pointermove', move);
        ['pointerup', 'pointercancel'].forEach(t => el.removeEventListener(t, end));
      };
      el.addEventListener('pointermove', move);
      ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, end));
    });
  }
  function segment(group, fn) {
    const buttons = $$('button', group);
    buttons.forEach(b => b.addEventListener('click', () => {
      buttons.forEach(x => x.setAttribute('aria-pressed', x === b));
      fn(b);
    }));
  }

  /* ---------- Home: name ---------- */
  const nameEl = $('#name');
  if (nameEl) {
    const START = { w: 100, g: 760 }, handle = $('#nameHandle');
    let shape = { ...START }, raf = 0;
    const set = (w, g) => {
      shape = { w: clamp(w, 62, 125), g: clamp(g, 300, 900) };
      nameEl.style.fontVariationSettings = `"wdth" ${shape.w.toFixed(1)}, "wght" ${shape.g.toFixed(0)}`;
      $('#nameReadout').textContent = `Width ${Math.round(shape.w)}, weight ${Math.round(shape.g)}`;
    };
    drag(handle, e => {
      cancelAnimationFrame(raf);
      const from = { x: e.clientX, y: e.clientY, ...shape }, unit = nameEl.offsetWidth / shape.w;
      return ev => set(from.w + (ev.clientX - from.x) / unit, from.g + (ev.clientY - from.y) * 3);
    });
    handle.addEventListener('keydown', e => {
      const d = ARROWS[e.key];
      if (!d) return;
      e.preventDefault();
      cancelAnimationFrame(raf);
      set(shape.w + d[0] * 4, shape.g + d[1] * 40);
    });
    if (!calm) {
      document.fonts.ready.then(() => {
        const t0 = performance.now();
        const step = t => {
          const k = clamp((t - t0) / 1200, 0, 1), e = 1 - Math.pow(1 - k, 4);
          set(62 + (START.w - 62) * e, 300 + (START.g - 300) * e);
          if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      });
    }
    $('#reset').addEventListener('click', () => { cancelAnimationFrame(raf); set(START.w, START.g); });
  }

  /* ---------- Home: motion curve, colour, dark mode ---------- */
  const curve = $('#curve');
  if (curve) {
    const EASE = [.3, 0, .1, 1], knobs = [$('#h1'), $('#h2')], ball = $('#ball');
    let bez = look.bez || [...EASE], anim;
    const draw = () => {
      const [a, b, c, d] = bez.map(v => v * 100), ease = `cubic-bezier(${bez.map(v => v.toFixed(3)).join(',')})`;
      $('#curvePath').setAttribute('d', `M0 100C${a} ${100 - b} ${c} ${100 - d} 100 0`);
      $('#arms').setAttribute('d', `M0 100L${a} ${100 - b}M100 0L${c} ${100 - d}`);
      [[a, b], [c, d]].forEach(([x, y], i) => {
        const k = knobs[i];
        k.setAttribute('cx', x); k.setAttribute('cy', 100 - y);
        k.setAttribute('aria-valuenow', (x / 100).toFixed(2));
        k.setAttribute('aria-valuetext', `time ${(x / 100).toFixed(2)}, progress ${(y / 100).toFixed(2)}`);
      });
      root.style.setProperty('--ease', ease);
      if (calm) return;
      if (anim) anim.effect.updateTiming({ easing: ease });
      else anim = ball.animate([{ left: '0%' }, { left: '100%' }], { duration: 1300, easing: ease, iterations: Infinity, direction: 'alternate' });
    };
    const setKnob = (i, x, y) => {
      bez[i * 2] = clamp(x, 0, 1); bez[i * 2 + 1] = clamp(y, 0, 1);
      draw(); saveLook({ bez });
    };
    knobs.forEach((k, i) => {
      drag(k, e => {
        e.preventDefault(); k.focus({ preventScroll: true });
        return ev => {
          const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(curve.getScreenCTM().inverse());
          setKnob(i, p.x / 100, 1 - p.y / 100);
        };
      });
      k.addEventListener('keydown', e => {
        const d = ARROWS[e.key];
        if (!d) return;
        e.preventDefault();
        setKnob(i, bez[i * 2] + d[0] * .05, bez[i * 2 + 1] - d[1] * .05);
      });
    });
    draw();

    const dark = $('#dark'), radios = $$('input[name=accent]');
    dark.checked = root.dataset.theme === 'dark';
    dark.addEventListener('change', () => { root.dataset.theme = dark.checked ? 'dark' : 'light'; saveLook({ dark: dark.checked }); });
    radios.forEach(r => {
      r.checked = look.accent ? r.value === look.accent : r === radios[0];
      r.addEventListener('change', () => { root.style.setProperty('--accent', r.value); saveLook({ accent: r.value }); });
    });
    $('#reset').addEventListener('click', () => {
      saveLook();
      bez = [...EASE]; draw();
      radios[0].checked = true;
      root.style.removeProperty('--accent');
      dark.checked = matchMedia('(prefers-color-scheme: dark)').matches;
      root.dataset.theme = dark.checked ? 'dark' : 'light';
    });
  }

  /* ---------- Home: scenes follow the scroll ---------- */
  const scenes = $$('.scene');
  function moveScenes() {
    const vh = innerHeight;
    scenes.forEach(s => {
      const r = s.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      const p = clamp((vh * .55 - r.top) / (r.height - vh + vh * .55) * 1.08, 0, 1);
      s.style.setProperty('--p', p.toFixed(4));
    });
  }

  /* ---------- Timeline ---------- */
  const line = $('#timeline');
  if (line) {
    const clips = $('#clips'), head = $('#playhead'), sections = $$('[data-clip]');
    sections.forEach(s => {
      const a = document.createElement('a'), bg = s.style.getPropertyValue('--bg');
      a.href = '#' + s.id;
      a.textContent = s.dataset.clip;
      a.setAttribute('aria-label', s.dataset.clip);
      a.draggable = false;
      if (bg) { a.style.setProperty('--c', bg); a.style.setProperty('--ct', s.style.getPropertyValue('--on')); }
      clips.append(a);
    });
    const links = [...clips.children];
    const max = () => Math.max(1, root.scrollHeight - innerHeight);
    const follow = () => {
      const x = clamp(scrollY / max(), 0, 1) * clips.clientWidth;
      head.style.transform = `translateX(${x}px)`;
      const shown = links.filter(a => !a.hidden);
      const on = shown.filter(a => a.offsetLeft <= x + .5).pop();
      shown.forEach(a => a === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
      moveScenes();
    };
    const layout = () => {
      const top = i => sections[i].getBoundingClientRect().top + scrollY;
      const live = sections.map((s, i) => i).filter(i => sections[i].offsetHeight);
      links.forEach((a, i) => { a.hidden = !live.includes(i); a.classList.remove('tight'); });
      live.forEach((i, n) => {
        const from = n ? top(i) : 0, to = n + 1 < live.length ? top(live[n + 1]) : root.scrollHeight - line.offsetHeight;
        links[i].style.flexGrow = to - from;
      });
      links.forEach(a => a.classList.toggle('tight', a.scrollWidth > a.clientWidth));
      follow();
    };
    let press = null, moved = false, queued = false;
    line.addEventListener('pointerdown', e => { press = { x: e.clientX, id: e.pointerId }; moved = false; });
    line.addEventListener('pointermove', e => {
      if (!press || (!moved && Math.abs(e.clientX - press.x) < 5)) return;
      if (!moved) { moved = true; line.setPointerCapture(press.id); }
      const r = clips.getBoundingClientRect();
      scrollTo({ top: clamp((e.clientX - r.left) / r.width, 0, 1) * max(), behavior: 'instant' });
    });
    ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { press = null; }));
    line.addEventListener('click', e => { if (moved) { e.preventDefault(); moved = false; } }, true);
    addEventListener('scroll', () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; follow(); });
    }, { passive: true });
    addEventListener('resize', layout);
    new ResizeObserver(layout).observe(document.body);
    document.fonts.ready.then(layout);
    layout();

    const filter = $('#filter');
    if (filter) {
      segment(filter, b => {
        const apply = () => {
          scenes.forEach(s => { s.hidden = b.dataset.filter !== 'all' && s.dataset.kind !== b.dataset.filter; });
          layout();
        };
        document.startViewTransition && !calm ? document.startViewTransition(apply) : apply();
      });
    }
  }

  /* ---------- Project hero: plays once on arrival ---------- */
  const hero = $('[data-play-in]');
  if (hero) {
    if (calm) hero.style.setProperty('--p', 1);
    else {
      const t0 = performance.now() + 350, run = t => {
        const k = clamp((t - t0) / 2200, 0, 1), e = k < .5 ? 4 * k ** 3 : 1 - Math.pow(-2 * k + 2, 3) / 2;
        hero.style.setProperty('--p', e.toFixed(4));
        if (k < 1) requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
    }
  }

  /* ---------- Sketch, wireframe, final ---------- */
  if ($('#fidelity')) segment($('#fidelity'), b => { $('#fidArt').dataset.f = b.dataset.f; });

  /* ---------- Phone prototype ---------- */
  const proto = $('#proto');
  if (proto) {
    let count = 3;
    const saved = new Set(), hues = ['#F2B705', '#FF6A48', '#3FD08A', '#7C97FF', '#F7F8FA', '#E07BC6'];
    const ring = () => {
      $('.arc', proto).style.strokeDasharray = `${count} 8`;
      $('#ringOut').textContent = `${count} of 8`;
      $('#ringAdd').textContent = count === 8 ? 'Start again' : 'Add one';
    };
    $('#ringAdd').addEventListener('click', () => { count = count === 8 ? 0 : count + 1; ring(); });
    const tile = i => {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--h', hues[i]);
      b.setAttribute('aria-label', `Save tile ${i + 1}`);
      b.setAttribute('aria-pressed', saved.has(i));
      b.addEventListener('click', () => { saved.has(i) ? saved.delete(i) : saved.add(i); tiles(b, i); });
      return b;
    };
    const tiles = (b, i) => {
      if (b) b.setAttribute('aria-pressed', saved.has(i));
      if (!b || b.closest('#protoSaved')) $('#protoGrid').replaceChildren(...hues.map((_, n) => tile(n)));
      $('#protoSaved').replaceChildren(...[...saved].map(tile));
      $('#protoEmpty').hidden = saved.size > 0;
      $('[data-to=saved]', proto).textContent = saved.size ? `Saved ${saved.size}` : 'Saved';
    };
    segment($('.p-tabs', proto), b => $$('.screen', proto).forEach(s => { s.hidden = s.dataset.screen !== b.dataset.to; }));
    ring(); tiles();
  }

  /* ---------- Resizable page ---------- */
  const frame = $('#frame');
  if (frame) {
    const wrap = frame.parentElement, handle = $('#frameHandle');
    const full = () => wrap.clientWidth - 26;
    const size = (w, glide) => {
      frame.classList.toggle('glide', !!glide);
      frame.style.width = w >= full() ? '100%' : Math.max(260, w) + 'px';
    };
    new ResizeObserver(() => {
      handle.style.setProperty('--fx', frame.offsetWidth + 'px');
      $('#frameW').textContent = `Now ${frame.offsetWidth} pixels wide.`;
    }).observe(frame);
    const free = () => $$('#sizes button').forEach(b => b.setAttribute('aria-pressed', false));
    segment($('#sizes'), b => size(Math.min(+b.dataset.w, full()), true));
    drag(handle, e => {
      const x = e.clientX, w = frame.offsetWidth;
      return ev => { free(); size(w + ev.clientX - x); };
    });
    handle.addEventListener('keydown', e => {
      const d = ARROWS[e.key];
      if (!d || !d[0]) return;
      e.preventDefault(); free(); size(frame.offsetWidth + d[0] * 24);
    });
  }

  /* ---------- Video and motion player ---------- */
  const player = $('[data-player]');
  if (player) {
    const LEN = 6, btn = $('.play', player), seek = $('.seek', player), time = $('.time', player);
    let p = calm ? 1 : 0, on = false, last = 0, seen = false;
    const show = () => {
      player.style.setProperty('--p', p.toFixed(4));
      seek.value = p * 1000;
      time.textContent = `0:0${Math.floor(p * LEN)} / 0:0${LEN}`;
    };
    const tick = t => {
      if (!on) return;
      p += (t - last) / 1000 / LEN; last = t;
      if (p >= 1.12) p = 0;
      const real = p; p = Math.min(p, 1); show(); p = real;
      requestAnimationFrame(tick);
    };
    const play = v => {
      on = v;
      btn.textContent = v ? 'Pause' : 'Play';
      if (v) { if (p >= 1) p = 0; last = performance.now(); requestAnimationFrame(tick); } else p = Math.min(p, 1);
    };
    const go = v => { play(false); p = v; show(); };
    btn.addEventListener('click', () => play(!on));
    seek.addEventListener('input', () => go(seek.value / 1000));
    $$('[data-seek]', player).forEach(b => b.addEventListener('click', () => go(+b.dataset.seek)));
    show(); play(false);
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !seen && !calm) { seen = true; play(true); }
      else if (!e.isIntersecting && on) play(false);
    }, { threshold: .3 }).observe($('.canvas', player));

    /* Colour grade */
    const grade = $$('[data-g]', player), canvas = $('.canvas', player);
    if (grade.length) {
      const apply = () => grade.forEach(g => {
        if (g.dataset.g === 'warm') {
          canvas.style.setProperty('--wc', g.value < 0 ? '#0066FF' : '#FF7A00');
          canvas.style.setProperty('--wo', Math.abs(g.value) / 100);
        } else canvas.style.setProperty('--' + g.dataset.g, g.value + '%');
      });
      grade.forEach(g => g.addEventListener('input', apply));
      $('#gradeReset').addEventListener('click', () => { grade.forEach(g => { g.value = g.defaultValue; }); apply(); });
    }

    /* Layer timing */
    const bars = $$('.bar', player);
    if (bars.length) {
      const FIRST = [[0, .6], [.15, .5], [.3, .5], [.4, .5]];
      let t = FIRST.map(v => [...v]);
      const set = (i, s, d) => {
        d = clamp(d, .1, 1); s = clamp(s, 0, 1 - d);
        t[i] = [s, d];
        bars[i].style.left = s * 100 + '%'; bars[i].style.width = d * 100 + '%';
        player.style.setProperty(`--s${i + 1}`, s.toFixed(3)); player.style.setProperty(`--d${i + 1}`, d.toFixed(3));
      };
      bars.forEach((b, i) => {
        set(i, ...t[i]);
        drag(b, e => {
          const r = b.getBoundingClientRect(), w = b.parentElement.clientWidth, x = e.clientX, [s, d] = t[i];
          const stretch = x > r.right - 18;
          return ev => { const k = (ev.clientX - x) / w; stretch ? set(i, s, Math.min(d + k, 1 - s)) : set(i, s + k, d); };
        });
        b.addEventListener('keydown', e => {
          const a = ARROWS[e.key];
          if (!a) return;
          e.preventDefault();
          set(i, t[i][0] + a[0] * .04, t[i][1] - a[1] * .04);
        });
      });
      $('#timingReset').addEventListener('click', () => FIRST.forEach((v, i) => set(i, ...v)));
    }
  }

  /* ---------- About: mixer ---------- */
  const mix = $('#mix');
  if (mix) {
    const sec = $('#skills'), set = () => sec.style.setProperty('--m', mix.value / 100);
    mix.addEventListener('input', set);
    set();
  }

  /* ---------- Posters ---------- */
  const INKS = ['#F2B705', '#FF6A48', '#F7F8FA', '#3FD08A', '#7C97FF'], BOARDS = ['#14161B', '#2D54E8', '#0E7F4B', '#C4259B'];
  const SHAPES = [
    'M0 100A100 100 0 0 1 100 0V100Z',
    'M50 0A50 50 0 1 1 49.9 0Z',
    'M0 0H100L0 100Z',
    'M0 0H100V50A50 50 0 0 1 0 50Z',
    'M0 0H100V17H0ZM0 33H100V50H0ZM0 67H100V84H0Z',
    'M0 0A100 100 0 0 1 100 100H60A60 60 0 0 0 0 40Z',
    'M0 0H50V50H0ZM50 50H100V100H50Z'];
  const pick = n => Math.floor(Math.random() * n);
  function poster(el, mode) {
    const cols = +el.dataset.cols, n = cols * el.dataset.rows, s = { bg: BOARDS[0], cells: [] };
    el.style.setProperty('--cols', cols);
    const cells = Array.from({ length: n }, (_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `Tile ${i + 1}`);
      b.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><path/></svg>';
      b.addEventListener('click', () => {
        const c = s.cells[i], m = mode();
        if (m === 'turn') c.r++;
        if (m === 'shape') c.s = (c.s + 1) % SHAPES.length;
        if (m === 'colour') c.c = (c.c + 1) % INKS.length;
        draw(i);
      });
      el.append(b);
      return b;
    });
    const draw = i => {
      const c = s.cells[i], path = $('path', cells[i]);
      path.setAttribute('d', SHAPES[c.s]); path.setAttribute('fill', INKS[c.c]);
      $('svg', cells[i]).style.setProperty('--rot', c.r);
    };
    s.shuffle = first => {
      s.bg = first ? BOARDS[0] : BOARDS[pick(BOARDS.length)];
      el.style.setProperty('--pbg', s.bg);
      for (let i = 0; i < n; i++) { s.cells[i] = { s: pick(SHAPES.length), c: pick(INKS.length), r: (s.cells[i]?.r || 0) + pick(4) }; draw(i); }
    };
    s.save = () => {
      const u = 320, cv = document.createElement('canvas'), x = cv.getContext('2d');
      cv.width = cols * u; cv.height = n / cols * u;
      x.fillStyle = s.bg; x.fillRect(0, 0, cv.width, cv.height);
      s.cells.forEach((c, i) => {
        x.save();
        x.translate((i % cols + .5) * u, (Math.floor(i / cols) + .5) * u);
        x.rotate(c.r * Math.PI / 2); x.scale(u / 100, u / 100); x.translate(-50, -50);
        x.fillStyle = INKS[c.c]; x.fill(new Path2D(SHAPES[c.s]));
        x.restore();
      });
      const a = document.createElement('a');
      a.download = 'poster.png'; a.href = cv.toDataURL('image/png'); a.click();
    };
    s.shuffle(true);
    return s;
  }
  if ($('#miniPoster')) poster($('#miniPoster'), () => 'turn');
  if ($('#bigPoster')) {
    let mode = 'turn';
    const big = poster($('#bigPoster'), () => mode);
    segment($('#posterMode'), b => { mode = b.dataset.m; });
    $('#posterShuffle').addEventListener('click', () => big.shuffle());
    $('#posterSave').addEventListener('click', big.save);
  }

  /* ---------- Playground: elastic type ---------- */
  const flex = $('#flexType');
  if (flex) {
    const input = $('#flexInput');
    let letters = [], at = null, visible = true;
    const build = () => {
      const row = document.createElement('div'), text = input.value || ' ';
      letters = [...text].map(ch => { const s = document.createElement('span'); s.textContent = ch; row.append(s); return s; });
      flex.replaceChildren(row);
      fit();
    };
    /* Largest size at which the word fits, wherever the focus is */
    const fit = () => {
      const row = flex.firstChild, keep = at;
      let widest = 1;
      row.style.setProperty('--fs', '100px');
      for (const f of [0, .25, .5, .75, 1]) {
        at = f; paint(0);
        widest = Math.max(widest, letters.reduce((w, s) => w + s.offsetWidth, 0));
      }
      at = keep;
      row.style.setProperty('--fs', Math.min(97 * flex.clientWidth / widest, innerHeight * .46) + 'px');
      paint(0);
    };
    /* Letters near the focus get wide and heavy, the rest give way */
    const paint = t => {
      const n = letters.length, f = at ?? .5 + Math.sin(t / 1100) * .5;
      letters.forEach((s, i) => {
        const d = Math.abs((i + .5) / n - f), k = Math.exp(-(d * d) / .035);
        s.style.fontVariationSettings = `"wdth" ${(62 + 63 * k).toFixed(1)}, "wght" ${(260 + 640 * k).toFixed(0)}`;
      });
    };
    const loop = t => { if (visible) { paint(t); requestAnimationFrame(loop); } };
    flex.addEventListener('pointermove', e => {
      const r = flex.getBoundingClientRect();
      at = clamp((e.clientX - r.left) / r.width, 0, 1);
      if (calm) paint(0);
    });
    flex.addEventListener('pointerleave', () => { at = null; });
    input.addEventListener('input', build);
    build();
    addEventListener('resize', fit);
    document.fonts.ready.then(fit);
    if (!calm) new IntersectionObserver(([e]) => {
      const was = visible; visible = e.isIntersecting;
      if (visible && (!was || !flex.dataset.on)) { flex.dataset.on = 1; requestAnimationFrame(loop); }
    }).observe(flex);
  }

  /* ---------- Playground: beat ---------- */
  const steps = $('#steps');
  if (steps) {
    const NAMES = ['Kick', 'Snare', 'Hat', 'Tone'], N = 8, NOTES = [220, 262, 330, 392, 330, 262, 294, 196];
    const grid = [[1, 0, 0, 0, 1, 0, 1, 0], [0, 0, 1, 0, 0, 0, 1, 0], [1, 1, 1, 1, 1, 1, 1, 1], [1, 0, 0, 1, 0, 1, 0, 0]];
    const cells = NAMES.map((name, r) => {
      const row = document.createElement('div'), label = document.createElement('span');
      label.textContent = name; row.append(label); steps.append(row);
      return Array.from({ length: N }, (_, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', `${name}, step ${i + 1}`);
        b.setAttribute('aria-pressed', !!grid[r][i]);
        b.addEventListener('click', () => { grid[r][i] = grid[r][i] ? 0 : 1; b.setAttribute('aria-pressed', !!grid[r][i]); });
        row.append(b);
        return b;
      });
    });
    const tempo = $('#tempo'), btn = $('#beatPlay'), dots = $$('#beatStage i');
    let ac, out, noise, timer = 0, step = 0, next = 0;
    const hit = (r, t, i) => {
      const g = ac.createGain(); g.connect(out);
      const env = (v, len) => { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); };
      if (r === 0 || r === 3) {
        const o = ac.createOscillator(); o.connect(g);
        if (r === 0) { o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + .12); env(.9, .32); }
        else { o.type = 'triangle'; o.frequency.value = NOTES[i]; env(.32, .4); }
        o.start(t); o.stop(t + .45);
      } else {
        const s = ac.createBufferSource(), f = ac.createBiquadFilter();
        s.buffer = noise; f.type = 'highpass'; f.frequency.value = r === 1 ? 1400 : 7500;
        s.connect(f).connect(g); r === 1 ? env(.45, .16) : env(.16, .05);
        s.start(t); s.stop(t + .2);
      }
    };
    const light = i => {
      cells.forEach((row, r) => {
        row.forEach((b, n) => b.classList.toggle('now', n === i));
        if (i >= 0 && grid[r][i]) dots[r].animate(calm ? [{ opacity: .5 }, { opacity: 1 }]
          : [{ transform: `scale(1.7) rotate(${r === 1 ? 45 : 0}deg)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    };
    const schedule = () => {
      while (next < ac.currentTime + .12) {
        const i = step, t = next;
        NAMES.forEach((_, r) => { if (grid[r][i]) hit(r, t, i); });
        setTimeout(() => { if (timer) light(i); }, Math.max(0, (t - ac.currentTime) * 1000));
        next += 30 / tempo.value; step = (step + 1) % N;
      }
    };
    const stop = () => { clearInterval(timer); timer = 0; btn.textContent = 'Play'; light(-1); };
    btn.addEventListener('click', () => {
      if (timer) return stop();
      if (!ac) {
        ac = new AudioContext();
        out = ac.createGain(); out.gain.value = .6; out.connect(ac.destination);
        noise = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      ac.resume();
      step = 0; next = ac.currentTime + .06;
      timer = setInterval(schedule, 30); btn.textContent = 'Stop';
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && timer) stop(); });
    tempo.addEventListener('input', () => { $('#tempoOut').textContent = tempo.value; });
    $('#beatClear').addEventListener('click', () => {
      grid.forEach(r => r.fill(0));
      cells.flat().forEach(b => b.setAttribute('aria-pressed', false));
    });
  }
})();
