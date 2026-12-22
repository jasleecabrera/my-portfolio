/* Shared behaviour. Each block runs only on pages that contain its element. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ARROWS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  const G = window.Glass;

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

  /* Wraps each word so the glass can bend it */
  $$('[data-split]').forEach(el => {
    el.setAttribute('aria-label', el.textContent);
    const words = el.textContent.trim().split(/\s+/).map(w => { const s = document.createElement('span'); s.dataset.ink = ''; s.style.display = 'inline-block'; s.textContent = w; return s; });
    el.replaceChildren(...words.flatMap((w, i) => i ? [' ', w] : [w]));
  });

  /* Fits headlines to the width of their container, whatever they say */
  const roots = $$('[data-fit]');
  function fitText() {
    roots.forEach(el => {
      const host = el.closest('section, main, a, .sel.studio-stage') || document.body, cs = getComputedStyle(host);
      const room = (el.closest('.studio-stage') || host).clientWidth - (el.closest('.studio-stage') ? 0 : parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight));
      el.style.fontSize = '100px';
      const probe = document.createRange(); probe.selectNodeContents(el);
      const parts = $$('span', el), stacked = parts.length > 1 && getComputedStyle(parts[0]).display === 'block';
      const wide = stacked ? Math.max(...parts.map(p => p.offsetWidth)) : parts.length ? parts[parts.length - 1].offsetLeft + parts[parts.length - 1].offsetWidth - parts[0].offsetLeft : el.scrollWidth;
      el.style.fontSize = Math.min(100 * room * +el.dataset.fit / wide, innerHeight * (+el.dataset.max || 1) * (stacked ? .8 : 1)) + 'px';
    });
    G.touch();
  }
  fitText();
  addEventListener('resize', fitText);
  /* Headline sizes settle after the font loads, so go to the linked section then */
  document.fonts.ready.then(() => {
    fitText();
    const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (target && scrollY < 10) target.scrollIntoView({ behavior: 'instant' });
  });

  /* ---------- Home: turn and resize the name ---------- */
  const nameFrame = $('#nameFrame');
  if (nameFrame) {
    let r = -7, k = 1;
    const set = (a, b) => {
      r = clamp(a, -40, 40); k = clamp(b, .45, 1.15);
      nameFrame.style.setProperty('--r', r.toFixed(2) + 'deg'); nameFrame.style.setProperty('--s', k.toFixed(3));
      G.touch();
    };
    $$('.h', nameFrame).forEach(h => {
      drag(h, e => {
        const b = nameFrame.parentElement.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        const at = ev => [Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI, Math.hypot(ev.clientX - cx, ev.clientY - cy)];
        const [a0, d0] = at(e), r0 = r, k0 = k;
        return ev => { const [a, d] = at(ev); let t = a - a0; if (t > 180) t -= 360; if (t < -180) t += 360; set(r0 + t, k0 * d / d0); };
      });
      h.addEventListener('keydown', e => {
        const d = ARROWS[e.key];
        if (!d) return;
        e.preventDefault(); set(r + d[0] * 2, k - d[1] * .04);
      });
    });
  }

  /* ---------- Melt, Drop, Shuffle ---------- */
  const KINDS = ['ball', 'jack', 'star', 'ring', 'play', 'cursor', 'slab', 'drop'];
  $$('[data-tool]').forEach(b => {
    const group = b.dataset.for ? $(b.dataset.for) : b.closest('[data-group]');
    b.addEventListener('click', () => {
      const m = b.dataset.tool;
      if (m === 'shuffle') {
        G.groups.get(group).items.forEach(o => {
          const others = KINDS.filter(v => v !== o.shape);
          o.shape = others[Math.floor(Math.random() * others.length)]; o.wy += 9; o.pulse = .6;
        });
        return;
      }
      const on = b.getAttribute('aria-pressed') !== 'true';
      $$('[data-tool][aria-pressed]').forEach(x => x.setAttribute('aria-pressed', on && x === b));
      G.mode(group, on ? m : 'free');
    });
  });

  /* ---------- Home: scenes follow the scroll ---------- */
  const scenes = $$('.scene');
  if (scenes.length) {
    let queued = false;
    const follow = () => {
      queued = false;
      const vh = innerHeight;
      scenes.forEach(s => {
        const b = s.getBoundingClientRect();
        if (b.bottom < 0 || b.top > vh || !b.height) return;
        s.style.setProperty('--p', (calm ? 1 : clamp((vh * .75 - b.top) / (vh * .8), 0, 1)).toFixed(4));
      });
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(follow); } };
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); follow();
    const filter = $('#filter');
    segment(filter, b => {
      scenes.forEach(s => { s.hidden = b.dataset.filter !== 'all' && s.dataset.kind !== b.dataset.filter; });
      follow(); G.touch();
    });
    $$('[data-go]').forEach(a => a.addEventListener('click', () => $('[data-filter="' + a.dataset.go + '"]', filter).click()));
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
    const saved = new Set(), hues = ['#FFD400', '#FF4A1C', '#7FA2FF', '#FFFFFF', '#1557FF', '#FFB199'];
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
    const sec = $('#skills'), o = $('.mx').glass, from = [21, 87, 255], to = [255, 74, 28];
    const set = () => {
      const m = mix.value / 100;
      sec.style.setProperty('--m', m); o.morph = m;
      o.color = from.map((v, i) => (v + (to[i] - v) * m) / 255);
    };
    mix.addEventListener('input', () => { set(); o.wy += .12; });
    set();
  }

  /* ---------- Playground: glass studio ---------- */
  const stage = $('#stage');
  if (stage) {
    const word = $('#studioWord'), input = $('#studioInput');
    let picked = $('.t1').glass;
    const mark = () => {
      $$('#shapes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.shapeTo === picked.shape));
      $$('#colours button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === picked.hex));
    };
    G.list.forEach(o => { o.hex = o.el.dataset.color; });
    G.groups.get(stage).items.forEach(o => o.el.addEventListener('pointerdown', () => { picked = o; mark(); }));
    $$('#shapes button').forEach(b => b.addEventListener('click', () => { picked.shape = b.dataset.shapeTo; picked.pulse = .5; picked.wy += 5; mark(); }));
    $$('#colours button').forEach(b => b.addEventListener('click', () => { picked.hex = b.dataset.c; G.color(picked, picked.hex); picked.pulse = .5; mark(); }));
    input.addEventListener('input', () => { word.textContent = input.value || ' '; fitText(); });
    $$('[data-glass]').forEach(r => r.addEventListener('input', () => { G.set[r.dataset.glass] = r.dataset.glass === 'melt' ? +r.value : r.value / 100; }));
    $('#studioSave').addEventListener('click', () => {
      const a = document.createElement('a');
      a.download = 'glass.png'; a.href = G.snapshot(stage); a.click();
    });
    mark();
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
    const tempo = $('#tempo'), btn = $('#beatPlay'), dots = $$('#beatStage .spot').map(e => e.glass);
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
        if (i >= 0 && grid[r][i]) { dots[r].pulse = 1; dots[r].wy += r % 2 ? 3 : -3; dots[r].wx += 2; }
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
