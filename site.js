/* Shared behaviour. Each block runs only on pages that contain its element. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ARROWS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  const E = window.Emoji;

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

  /* Wraps each word so headlines can stack on small screens */
  $$('[data-split]').forEach(el => {
    el.setAttribute('aria-label', el.textContent);
    const words = el.textContent.trim().split(/\s+/).map(w => { const s = document.createElement('span'); s.className = 'word'; s.style.display = 'inline-block'; s.textContent = w; return s; });
    el.replaceChildren(...words.flatMap((w, i) => i ? [' ', w] : [w]));
  });

  /* Fits headlines to the width of their container, whatever they say */
  const roots = $$('[data-fit]');
  function fitText() {
    roots.forEach(el => {
      const host = el.closest('section, main, a') || document.body, cs = getComputedStyle(host);
      const room = host.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      el.style.fontSize = '100px';
      const probe = document.createRange(); probe.selectNodeContents(el);
      const parts = $$('span', el), stacked = parts.length > 1 && getComputedStyle(parts[0]).display === 'block';
      const wide = stacked ? Math.max(...parts.map(p => p.offsetWidth)) : parts.length ? parts[parts.length - 1].offsetLeft + parts[parts.length - 1].offsetWidth - parts[0].offsetLeft : el.scrollWidth;
      el.style.fontSize = Math.min(100 * room * +el.dataset.fit / wide, innerHeight * (+el.dataset.max || 1) * (stacked ? .8 : 1)) + 'px';
    });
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

  /* ---------- Gather, Drop, Shuffle ---------- */
  $$('[data-tool]').forEach(b => {
    const group = b.closest('[data-group]');
    b.addEventListener('click', () => {
      const m = b.dataset.tool;
      if (m === 'shuffle') {
        E.groups.get(group).items.forEach(o => {
          const others = E.KINDS.filter(k => k !== o.kind);
          E.kind(o, others[Math.floor(Math.random() * others.length)]); o.wy += 11;
        });
        return;
      }
      const on = b.getAttribute('aria-pressed') !== 'true';
      $$('[data-tool][aria-pressed]').forEach(x => x.setAttribute('aria-pressed', on && x === b));
      E.mode(group, on ? m : 'free');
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
  }

  /* ---------- Artwork viewer ---------- */
  const viewer = $('#viewer');
  if (viewer) {
    const pieces = $$('.piece'), img = $('#viewImg');
    let at = 0;
    const show = i => {
      at = (i + pieces.length) % pieces.length;
      const from = $('img', pieces[at]);
      img.src = from.src; img.alt = from.alt;
      $('#viewCap').replaceChildren(...[...$('.cap', pieces[at]).children].map(c => c.cloneNode(true)));
      $('#viewNum').textContent = `${at + 1} of ${pieces.length}`;
    };
    pieces.forEach((b, i) => b.addEventListener('click', () => { show(i); viewer.showModal(); }));
    $$('[data-step]', viewer).forEach(b => b.addEventListener('click', () => show(at + +b.dataset.step)));
    $('#viewClose').addEventListener('click', () => viewer.close());
    viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
    viewer.addEventListener('close', () => pieces[at].focus({ preventScroll: false }));
    viewer.addEventListener('keydown', e => { const a = ARROWS[e.key]; if (a && a[0]) { e.preventDefault(); show(at + a[0]); } });
    /* Swipe */
    let x0 = null;
    img.addEventListener('pointerdown', e => { x0 = e.clientX; img.setPointerCapture(e.pointerId); });
    img.addEventListener('pointerup', e => { const dx = e.clientX - x0; if (x0 !== null && Math.abs(dx) > 40) show(at - Math.sign(dx)); x0 = null; });
  }

  /* ---------- Brochures: turn the pages ---------- */
  $$('[data-book]').forEach(sec => {
    const book = $('.book', sec), leaves = $$('.leaf', book), last = leaves.length, pages = last * 2;
    const [back, forth] = ['-1', '1'].map(v => $(`[data-turn="${v}"]`, sec));
    let open = 0;
    const place = () => {
      leaves.forEach((l, i) => { l.style.setProperty('--t', i < open ? 1 : 0); l.style.zIndex = i < open ? i + 1 : last - i; });
      book.style.setProperty('--shift', open === 0 ? '-25%' : open === last ? '25%' : '0%');
      back.disabled = open === 0; forth.disabled = open === last;
      $('.book-num', sec).textContent = open === 0 ? 'Front cover' : open === last ? 'Back cover' : `Pages ${open * 2} and ${open * 2 + 1} of ${pages}`;
    };
    const turn = v => {
      const to = clamp(open + v, 0, last);
      if (to === open) return;
      const leaf = leaves[Math.min(open, to)];
      open = to; place(); leaf.style.zIndex = 99;
      setTimeout(place, calm ? 0 : 720);
    };
    [back, forth].forEach(b => b.addEventListener('click', () => turn(+b.dataset.turn)));
    drag(book, e => {
      const box = book.getBoundingClientRect(), x = e.clientX, mid = open === 0 ? box.left + box.width / 2 : open === last ? box.right - box.width / 2 : box.left + box.width / 2;
      const v = x >= mid ? 1 : -1, leaf = leaves[v > 0 ? open : open - 1];
      let k = 0, far = false;
      if (!leaf) return () => {};
      const done = ev => {
        ['pointerup', 'pointercancel'].forEach(t => book.removeEventListener(t, done));
        leaf.classList.remove('held');
        if (ev.type === 'pointerup' && (!far || k > .3)) turn(v); else place();
      };
      ['pointerup', 'pointercancel'].forEach(t => book.addEventListener(t, done));
      return ev => {
        const dx = (x - ev.clientX) * v;
        if (Math.abs(dx) < 6 && !far) return;
        far = true; k = clamp(dx / box.width, 0, 1);
        leaf.classList.add('held'); leaf.style.zIndex = 99; leaf.style.setProperty('--t', v > 0 ? k : 1 - k);
      };
    });
    place();
  });

  /* ---------- Campaigns: one idea in every format ---------- */
  $$('[data-formats]').forEach(sec => {
    const stage = $('.format-stage', sec), box = $('.format', sec), imgs = $$('img', box), buttons = $$('.seg button', sec);
    let at = 0;
    const fit = () => {
      const im = imgs[at], w = +im.getAttribute('width'), h = +im.getAttribute('height'), k = Math.min((stage.clientWidth - 14) / w, (Math.min(innerHeight * .68, 680) - 14) / h);
      box.style.width = w * k + 'px'; box.style.height = h * k + 'px';
      imgs.forEach((m, i) => { m.classList.toggle('on', i === at); m.setAttribute('aria-hidden', i !== at); });
    };
    segment($('.seg', sec), b => { at = buttons.indexOf(b); fit(); });
    addEventListener('resize', fit); fit();
  });

  /* ---------- About: mixer ---------- */
  const mix = $('#mix');
  if (mix) {
    const sec = $('#skills'), o = $('.mx').emoji, path = ['like', 'care', 'wow', 'haha', 'love'];
    const set = () => {
      const m = mix.value / 100;
      sec.style.setProperty('--m', m);
      const k = path[Math.min(path.length - 1, Math.floor(m * path.length))];
      if (k !== o.kind) { E.kind(o, k); o.wy += 8; }
    };
    mix.addEventListener('input', () => { set(); o.wy += .12; });
    set();
  }
})();
