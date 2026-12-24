/* Everything below the claw machine that answers to a tap, a drag or a hover. The project pages use the first part.
   With reduced motion on, things still work but do not move around. */
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (n, a, b) => Math.min(b, Math.max(a, n)), any = a => a[Math.random() * a.length | 0];
  const move = (el, frames, o) => calm ? null : el.animate(frames, { duration: 600, easing: 'ease-out', ...o });
  const once = (el, fn, o) => new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { io.disconnect(); fn(); } }, { threshold: .5, ...o }).observe(el);
  const middle = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  /* A burst of stars and balls */
  function burst([x, y], n = 16, reach = 150) {
    if (calm) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i'), a = Math.random() * Math.PI * 2, d = reach * (.4 + Math.random() * .8), dx = Math.cos(a) * d, dy = Math.sin(a) * d - reach * .5;
      s.className = 'party'; s.textContent = i % 3 ? '★' : '●'; s.style.color = any(['#FFC93C', '#FF7565', '#fff', '#6CC6FA', '#5FD777', '#2F6BF0']); s.style.fontSize = 12 + Math.random() * 18 + 'px'; s.ariaHidden = 'true'; document.body.append(s);
      s.animate([{ transform: `translate(${x}px, ${y}px) scale(.3)` }, { transform: `translate(${x + dx * .8}px, ${y + dy}px) rotate(${dx * 2}deg)`, opacity: 1, offset: .45, easing: 'ease-in' }, { transform: `translate(${x + dx}px, ${y + dy + reach * 1.5}px) rotate(${dx * 4}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 600, easing: 'ease-out' }).onfinish = () => s.remove();
    }
  }

  /* Headings: every word hops */
  $$('h2:not(.sr), .big, .cover h1').forEach(h => {
    const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), texts = []; while (walk.nextNode()) texts.push(walk.currentNode);
    texts.forEach(t => t.replaceWith(...t.data.split(/(\s+)/).filter(Boolean).map(p => { if (/^\s+$/.test(p)) return ' '; const s = document.createElement('span'); s.className = 'w'; s.textContent = p; return s; })));
    const hop = w => { if (!w.getAnimations().length) move(w, [{ transform: 'none' }, { transform: 'translateY(-.22em) rotate(-4deg)', offset: .35 }, { transform: 'translateY(.05em) rotate(2deg)', offset: .7 }, { transform: 'none' }], { duration: 520 }); };
    $$('.w', h).forEach(w => { w.addEventListener('pointerenter', () => hop(w)); w.addEventListener('click', () => hop(w)); });
    once(h, () => $$('.w', h).forEach((w, i) => move(w, [{ transform: 'translateY(.45em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: i * 55, fill: 'backwards', easing: 'cubic-bezier(.2, .8, .2, 1)' })), { threshold: .3 });
  });

  /* Cats */
  $$('.cat').forEach(cat => {
    const img = $('img', cat);
    cat.addEventListener('click', () => {
      cat.querySelector('.bubble')?.remove(); const b = document.createElement('span'); b.className = 'bubble'; b.textContent = any(['meow!', 'purrr', 'mew?', 'hire my human!']); cat.append(b); setTimeout(() => b.remove(), 1700);
      move(b, [{ scale: 0 }, { scale: 1.12, offset: .6 }, { scale: 1 }], { duration: 280 });
      move(img, [{ transform: 'none' }, { transform: 'scale(1.08, .88)', offset: .15 }, { transform: 'translateY(-17%) scale(.95, 1.07) rotate(-5deg)', offset: .45 }, { transform: 'scale(1.07, .92)', offset: .8 }, { transform: 'none' }], { duration: 640 });
    });
  });

  /* Pictures lean toward the cursor */
  if (!calm) $$('.formats .shot, .pages .shot').forEach(s => {
    s.style.transition = 'transform .25s ease-out';
    s.addEventListener('pointermove', e => { const r = s.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5, k = Math.min(1, 420 / r.width); s.style.transform = `perspective(900px) rotateX(${-y * 13 * k}deg) rotateY(${x * 15 * k}deg) scale(1.02)`; });
    for (const n of ['pointerleave', 'pointercancel']) s.addEventListener(n, () => { s.style.transform = ''; });
  });

  /* Hanging posters: drag the rail and they swing */
  $$('.row').forEach(row => {
    const shots = $$('.shot', row).map((el, i) => ({ el, a: 0, v: 0, k: 40 + i % 3 * 9 })); let x = row.scrollLeft, on = false, last = 0, from = null, slide = 0;
    const step = t => {
      const dt = Math.min(.03, (t - last) / 1000); last = t; let busy = false;
      if (from === null && Math.abs(slide) > .5) { row.scrollLeft -= slide; slide *= .94; busy = true; }
      for (const s of shots) { s.v += (-s.a * s.k - s.v * 2.2) * dt; s.a = clamp(s.a + s.v * dt, -13, 13); s.el.style.transform = `rotate(${s.a}deg)`; if (Math.abs(s.a) + Math.abs(s.v) > .1) busy = true; }
      if (busy) requestAnimationFrame(step); else on = false;
    };
    const go = () => { if (on || calm) return; on = true; last = performance.now(); requestAnimationFrame(step); };
    row.addEventListener('scroll', () => { const d = row.scrollLeft - x; x = row.scrollLeft; for (const s of shots) s.v = clamp(s.v + d * .9, -70, 70); go(); }, { passive: true });
    shots.forEach(s => s.el.addEventListener('pointerenter', () => { if (from === null) { s.v += 28; go(); } }));
    row.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { from = e.clientX; slide = 0; } });
    addEventListener('pointermove', e => { if (from === null) return; if (!row.classList.contains('drag') && Math.abs(e.clientX - from) < 6) return; row.classList.add('drag'); slide = e.clientX - from; row.scrollLeft -= slide; from = e.clientX; });
    addEventListener('pointerup', () => { if (from === null) return; from = null; if (row.classList.contains('drag')) { setTimeout(() => row.classList.remove('drag')); go(); } });
    row.addEventListener('dragstart', e => e.preventDefault());
    once(row, () => { for (const s of shots) s.v = 45; go(); });
  });

  /* Project pages: the capsule in the cover opens, and a tap closes it */
  {
    const c = $('.cover .capsule'); if (c) { if (!calm) { c.classList.remove('open'); setTimeout(() => c.classList.add('open'), 500); } c.addEventListener('click', () => { if (c.classList.toggle('open')) burst(middle(c), 26, 220); }); }
  }

  /* ---------- From here on: the home page only ---------- */
  if (!$('.hero')) return;

  /* About: duck into the capsule, close it, pop out again */
  const hello = $('.hello'), words = ['hello', 'kumusta', 'sale!', 'joke lang', 'tara!']; let said = 0;
  $('.tap').addEventListener('click', e => {
    const who = $('.who img'), lid = $('.unboxed .lid'); if (who.getAnimations().some(a => a.id === 'pop')) return;
    const say = () => { hello.textContent = words[++said % words.length]; };
    if (calm) { say(); return; }
    who.animate([{}, { transform: 'translateY(105%)', offset: .28 }, { transform: 'translateY(105%)', offset: .55, easing: 'cubic-bezier(.2, 1.500, .4, 1)' }, {}], { duration: 1700, easing: 'ease-in', id: 'pop' });
    lid.animate([{}, { translate: '0 0', rotate: '0deg', offset: .32 }, { translate: '0 0', rotate: '0deg', offset: .52, easing: 'cubic-bezier(.2, 1.400, .4, 1)' }, {}], { duration: 1700, easing: 'ease-in' });
    move($('.unboxed'), [{ transform: 'none' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'none' }], { delay: 560, duration: 380 });
    move(hello, [{ scale: 1 }, { scale: 0, offset: .15 }, { scale: 0, offset: .75 }, { scale: 1.15, offset: .9 }, { scale: 1 }], { duration: 1700 });
    setTimeout(() => { say(); const [x, y] = middle($('.unboxed')); burst([x, y], 26, 230); }, 960);
  });

  /* The ID card swings on its slot */
  {
    const pass = $('.pass'); let a = 0, v = 0, grab = null, on = false, last = 0;
    const step = t => { const dt = Math.min(.03, (t - last) / 1000); last = t; if (grab) { v = (clamp((grab.now - grab.x) * -.12, -24, 24) - a) * 14; } else v += (-a * 70 - v * 2.6) * dt; a += v * dt; pass.style.transform = `rotate(${a}deg)`; if (grab || Math.abs(a) + Math.abs(v) > .15) requestAnimationFrame(step); else { on = false; pass.style.transform = ''; } };
    const go = () => { if (on || calm) return; on = true; last = performance.now(); requestAnimationFrame(step); };
    pass.addEventListener('pointerdown', e => { grab = { x: e.clientX, now: e.clientX }; pass.setPointerCapture(e.pointerId); go(); });
    pass.addEventListener('pointermove', e => { if (grab) grab.now = e.clientX; });
    for (const n of ['pointerup', 'pointercancel']) pass.addEventListener(n, () => { if (grab && Math.abs(grab.now - grab.x) < 5) v = 130; grab = null; go(); });
    once(pass, () => { v = 90; go(); });
  }

  /* Tickets: punch the star */
  const punches = $$('.punch'), tally = $('#punched');
  punches.forEach(b => b.addEventListener('click', () => {
    const now = b.ariaPressed !== 'true'; b.ariaPressed = now; const n = punches.filter(p => p.ariaPressed === 'true').length;
    if (now) burst(middle(b), 12, 90);
    move(b.parentElement, [{ transform: 'none' }, { transform: 'translateX(-7px) rotate(-.6deg)' }, { transform: 'translateX(6px) rotate(.5deg)' }, { transform: 'none' }], { duration: 300 });
    tally.textContent = n === punches.length ? 'Card full. Your reward: one free email to me.' : n ? `${n} of ${punches.length} punched.` : 'My loyalty card. Punch all 4 stars.';
    if (n === punches.length && now) { burst([innerWidth / 2, innerHeight / 2], 60, 360); punches.forEach((p, i) => setTimeout(() => move(p.parentElement, [{ transform: 'none' }, { transform: 'scale(1.03) rotate(-1deg)' }, { transform: 'none' }], { duration: 420 }), i * 110)); }
  }));

  /* Scoreboard: the years spin like a counter */
  const spin = (el, real, ms) => { if (calm || el.dataset.spin) return; el.dataset.spin = 1; const t0 = performance.now(); (function f(t) { const k = (t - t0) / ms; if (k >= 1) { el.textContent = real; delete el.dataset.spin; return; } el.textContent = [...real].map((c, i) => /\d/.test(c) && i / real.length > k - .15 ? Math.random() * 10 | 0 : c).join(''); requestAnimationFrame(f); })(t0); };
  $$('.board li').forEach((li, i) => { const b = $('b', li), real = b.textContent, go = () => spin(b, real, 550); li.addEventListener('pointerenter', go); li.addEventListener('click', () => { $$('.board li').forEach(o => o.classList.toggle('hit', o === li && !li.classList.contains('hit'))); go(); }); once(li, () => setTimeout(go, i * 90)); });
  $$('.stats').forEach(s => $$('dd', s).forEach((d, i) => { const real = d.textContent, go = () => spin(d, real, 900 + i * 250); once(d, go); d.parentElement.addEventListener('pointerenter', go); d.parentElement.addEventListener('click', go); }));
  $$('.screen').forEach(s => { const at = e => { const r = s.getBoundingClientRect(); s.style.setProperty('--mx', e.clientX - r.left + 'px'); s.style.setProperty('--my', e.clientY - r.top + 'px'); s.style.setProperty('--on', 1); }; s.addEventListener('pointermove', at); s.addEventListener('pointerdown', at); for (const n of ['pointerleave', 'pointercancel']) s.addEventListener(n, () => s.style.setProperty('--on', 0)); });

  /* Coins: collect all five */
  const coins = $$('.coin'), score = $('#coins');
  const flip = (c, up = 34, d = 0) => move($('img', c), [{ transform: 'none' }, { transform: `translateY(-${up}px) rotateY(540deg)`, offset: .5, easing: 'ease-in' }, { transform: 'rotateY(1080deg)' }], { duration: 900, delay: d });
  coins.forEach((c, i) => {
    c.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !$('img', c).getAnimations().length) flip(c, 12); });
    c.addEventListener('click', () => {
      const fresh = c.ariaPressed !== 'true'; c.ariaPressed = 'true'; flip(c, 60); burst(middle(c), fresh ? 14 : 5, 100);
      if (!fresh) return; const n = coins.filter(o => o.ariaPressed === 'true').length;
      score.innerHTML = `${n === coins.length ? 'All collected' : 'Tap the coins'} <b>${n}/${coins.length}</b>`; move(score, [{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], { duration: 260 });
      if (n === coins.length) { burst([innerWidth / 2, innerHeight * .4], 70, 380); coins.forEach((o, k) => flip(o, 80, 300 + k * 110)); }
    });
    once(c, () => flip(c, 24, i * 120), { threshold: 1 });
  });

  /* The slider shows itself once, and the claw swings as you drag */
  {
    const split = $('.split'), input = $('input', split), claws = $$('img', split); let used = false, a = 0, v = 0, was = 50, on = false, last = 0;
    claws.forEach(c => { c.style.transformOrigin = '50% 0'; });
    const swing = t => { const dt = Math.min(.03, (t - last) / 1000); last = t; v += (-a * 30 - v * 1.7) * dt; a += v * dt; claws.forEach(c => { c.style.transform = `rotate(${a}deg)`; }); if (Math.abs(a) + Math.abs(v) > .08) requestAnimationFrame(swing); else on = false; };
    const kick = () => { v = clamp(v - (input.value - was) * 1.1, -40, 40); was = +input.value; if (!on && !calm) { on = true; last = performance.now(); requestAnimationFrame(swing); } };
    input.addEventListener('input', e => { if (e.isTrusted) used = true; kick(); }); input.addEventListener('pointerdown', () => { used = true; });
    if (!calm) once(split, () => { const t0 = performance.now(); (function f(t) { const k = clamp((t - t0) / 2400, 0, 1); if (used) return; input.value = 50 + Math.sin(k * Math.PI * 2) * 26 * (1 - k * .3); split.style.setProperty('--cut', input.value + '%'); kick(); if (k < 1) requestAnimationFrame(f); })(t0); });
  }

  /* The moving sign: drag it, and it speeds up as you scroll */
  {
    const band = $('.band'), runs = band.getAnimations({ subtree: true }), wide = band.firstElementChild.offsetWidth; let boost = 0, from = null, on = false, y = scrollY;
    runs.forEach(r => { r.currentTime = 40000 * 500; });
    const ease = () => { boost *= .94; runs.forEach(r => { r.playbackRate = from === null ? 1 + boost : 0; }); if (Math.abs(boost) > .05) requestAnimationFrame(ease); else { on = false; runs.forEach(r => { r.playbackRate = from === null ? 1 : 0; }); } };
    const push = () => { if (!on && runs.length) { on = true; requestAnimationFrame(ease); } };
    addEventListener('scroll', () => { boost = clamp(boost + (scrollY - y) * .03, -14, 14); y = scrollY; push(); }, { passive: true });
    let dx = 0; band.addEventListener('pointerdown', e => { from = e.clientX; dx = 0; band.setPointerCapture(e.pointerId); runs.forEach(r => { r.playbackRate = 0; }); });
    band.addEventListener('pointermove', e => { if (from === null) return; dx = e.clientX - from; from = e.clientX; runs.forEach(r => { r.currentTime -= dx / wide * 40000; }); });
    for (const n of ['pointerup', 'pointercancel']) band.addEventListener(n, () => { from = null; boost = clamp(-dx * 1.6, -30, 30); push(); });
  }

  /* Capsules open by themselves on phones, when they reach the middle of the screen */
  if (matchMedia('(hover: none)').matches) { const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('open', e.isIntersecting)), { rootMargin: '-28% 0px -30%' }); $$('.work li a').forEach(a => io.observe(a)); }
  $$('.work li a').forEach(a => a.addEventListener('click', () => { $('.capsule', a).style.viewTransitionName = 'capsule'; })); /* the capsule flies into the project page */
  $$('.bit').forEach(b => b.addEventListener('click', () => { if (b.getAnimations().some(a => a.id === 'gone') || calm) return; burst(middle(b), 18, 130); b.animate([{ scale: 1.25 }, { scale: 0, offset: .08 }, { scale: 0, offset: .7 }, { scale: 1.2, offset: .88 }, { scale: 1 }], { duration: 1900, id: 'gone' }); }));

  /* Feedback, translated: one at a time */
  {
    const box = $('#translator'), items = $$('dl > div', box); let at = 0; box.classList.add('on'); items[0].classList.add('now');
    $('.again', box).addEventListener('click', () => {
      items[at].classList.remove('now'); at = (at + 1) % items.length; const it = items[at]; it.classList.add('now');
      move($('dt', it), [{ transform: 'translateY(26px) scale(.94) rotate(-2deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.2, 1.300, .4, 1)' });
      const dd = $('dd', it), words = dd.textContent.split(' ').map(t => { const s = document.createElement('span'); s.textContent = t; return s; });
      dd.replaceChildren(...words.flatMap((w, i) => i ? [' ', w] : [w])); words.forEach((w, i) => move(w, [{ opacity: 0 }, { opacity: 1 }], { duration: 60, delay: 380 + i * 65, fill: 'backwards' }));
    });
  }

  /* The visit report. It only counts inside this tab. */
  {
    const box = $('#report'), out = k => $(`[data-k=${k}]`, box), steps = $$('.funnel li', box); let secs = 0, seen = 0, taps = 0, cats = 0;
    const light = i => { const li = steps[i]; if (li.classList.contains('lit')) return; li.classList.add('lit'); const s = $('span', li); s.textContent = s.dataset.yes; move(li, [{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], { duration: 380 }); };
    const show = () => { out('time').textContent = `${secs / 60 | 0}:${String(secs % 60).padStart(2, '0')}`; out('seen').textContent = seen + '%'; out('taps').textContent = taps; out('cats').textContent = cats; };
    const look = () => { seen = Math.max(seen, Math.min(100, Math.round((scrollY + innerHeight) / document.documentElement.scrollHeight * 100))); if (seen >= 40) light(1); show(); };
    setInterval(() => { if (!document.hidden) { secs++; show(); } }, 1000); addEventListener('scroll', look, { passive: true }); look();
    document.addEventListener('pet', () => { cats++; show(); });
    document.addEventListener('click', e => {
      const t = e.target; if (!t.closest('button, a, input, #home, .tools li, .pass, .board li, .bit, .w, .stats div')) return;
      taps++; if (t.closest('.cat')) cats++; light(2); if (t.closest('.press, .links a')) light(3); show();
    }, true);
  }

  /* Contact: the joystick walks the cat across the screen */
  {
    const joy = $('.joy'), ball = $('i', joy), cat = $('.contact .cat'), desk = $('.contact .screen'); let lean = 0, x = 0, held = null, on = false, last = 0, feet = 0;
    const step = t => {
      const dt = Math.min(.04, (t - last) / 1000); last = t; const r = desk.getBoundingClientRect(), c = cat.getBoundingClientRect(), base = c.left - x, d = lean * dt * 520;
      x = clamp(x + d, r.left + 14 - base, r.right - c.width - 14 - base); feet += Math.abs(d) * .045;
      cat.style.translate = `${x}px ${-Math.abs(Math.sin(feet)) * 13 * Math.min(1, Math.abs(lean) * 2)}px`; cat.style.rotate = Math.sin(feet) * 5 * Math.abs(lean) + 'deg';
      if (lean) requestAnimationFrame(step); else { on = false; cat.style.rotate = ''; cat.style.translate = `${x}px 0`; }
    };
    const set = v => { lean = v; ball.style.setProperty('--lean', v); if (v && !on) { on = true; last = performance.now(); requestAnimationFrame(step); } };
    joy.addEventListener('pointerdown', e => { held = joy.getBoundingClientRect(); joy.setPointerCapture(e.pointerId); set(clamp((e.clientX - held.left - held.width / 2) / 40, -1, 1)); });
    joy.addEventListener('pointermove', e => { if (held) set(clamp((e.clientX - held.left - held.width / 2) / 40, -1, 1)); });
    for (const n of ['pointerup', 'pointercancel']) joy.addEventListener(n, () => { held = null; set(0); });
    joy.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); set(d); } }); joy.addEventListener('keyup', () => set(0)); joy.addEventListener('blur', () => set(0));
    addEventListener('resize', () => { x = 0; cat.style.translate = ''; });
    $('.press').addEventListener('click', () => burst(middle($('.press i')), 34, 240));
  }
})();
