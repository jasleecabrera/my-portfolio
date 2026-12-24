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
})();
