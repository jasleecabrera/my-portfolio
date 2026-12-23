(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  $('#year').textContent = new Date().getFullYear();

  /* Entrance: once per visit, and not when a link goes straight to a section */
  const gate = $('#gate'), main = $('main'), seen = () => { try { return sessionStorage.getItem('in'); } catch { return null; } };
  if (!seen() && !location.hash) {
    gate.hidden = false; main.inert = true; document.documentElement.classList.add('locked'); $('#enter').focus({ focusVisible: false });
    const enter = () => {
      if (!main.inert) return;
      try { sessionStorage.setItem('in', 1); } catch {}
      main.inert = false; document.documentElement.classList.remove('locked'); gate.classList.add('gone'); setTimeout(() => gate.remove(), 900);
    };
    $('#enter').addEventListener('click', enter);
    addEventListener('keydown', e => { if (e.key === 'Escape') enter(); });
  } else gate.remove();

  /* Draw frames and lines on the home canvas */
  const home = $('#home'), ink = $('#ink'), NS = 'http://www.w3.org/2000/svg';
  let kit = 'box';
  $$('[data-kit]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.kit === 'clear') { ink.replaceChildren(); return; }
    kit = b.dataset.kit; $$('[data-kit][aria-pressed]').forEach(x => x.setAttribute('aria-pressed', x === b));
  }));
  home.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('a, button')) return;
    const at = ev => { const r = home.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    const [x, y] = at(e), el = document.createElementNS(NS, kit === 'pen' ? 'path' : 'rect'); let d = `M${x} ${y}`;
    ink.append(el); home.setPointerCapture(e.pointerId);
    const move = ev => {
      const [a, b] = at(ev);
      if (kit === 'pen') { d += `L${a} ${b}`; el.setAttribute('d', d); return; }
      for (const [k, v] of Object.entries({ x: Math.min(x, a), y: Math.min(y, b), width: Math.abs(a - x), height: Math.abs(b - y) })) el.setAttribute(k, v);
    };
    const end = () => { home.removeEventListener('pointermove', move); ['pointerup', 'pointercancel'].forEach(t => home.removeEventListener(t, end)); };
    home.addEventListener('pointermove', move); ['pointerup', 'pointercancel'].forEach(t => home.addEventListener(t, end));
  });

  /* Marks the current section on the side */
  const links = $$('.dots a'), spots = links.map(a => $(a.getAttribute('href')));
  const mark = () => { let n = 0; spots.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .5) n = i; }); links.forEach((a, i) => a.classList.toggle('on', i === n)); };
  addEventListener('scroll', mark, { passive: true }); mark();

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
})();
