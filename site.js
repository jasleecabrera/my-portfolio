(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  $('#year').textContent = new Date().getFullYear();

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
