(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  $('#year').textContent = new Date().getFullYear();

  /* Filter the work */
  const buttons = $$('[data-show]'), items = $$('#works li');
  const show = kind => {
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.show === kind));
    items.forEach(li => { li.hidden = kind !== 'all' && li.dataset.kind !== kind; });
  };
  buttons.forEach(b => b.addEventListener('click', () => show(b.dataset.show)));

  /* Links such as /#posters open the matching filter */
  const linked = () => {
    const kind = location.hash.slice(1);
    if (kind !== 'all' && buttons.some(b => b.dataset.show === kind)) { show(kind); $('#work').scrollIntoView(); }
  };
  addEventListener('hashchange', linked); linked();

  /* Image viewer */
  const viewer = $('#viewer'), img = $('#viewImg');
  let files = [], at = 0, opener;
  const go = i => {
    at = (i + files.length) % files.length;
    const f = files[at];
    img.src = f.src; img.alt = f.title;
    $('#viewCap').textContent = f.title + (f.of > 1 ? `, ${f.n} of ${f.of}` : '');
  };
  $$('#works button').forEach(b => b.addEventListener('click', () => {
    opener = b; let start = 0; files = [];
    items.filter(li => !li.hidden).forEach(li => {
      const x = li.querySelector('button'), list = x.dataset.files.split(' ');
      if (x === b) start = files.length;
      list.forEach((src, i) => files.push({ src, title: x.querySelector('b').textContent, n: i + 1, of: list.length }));
    });
    go(start); viewer.showModal();
  }));
  $$('[data-step]').forEach(b => b.addEventListener('click', () => go(at + +b.dataset.step)));
  $('#viewClose').addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => opener.focus());
  viewer.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) go(at + d); });
  let x0 = 0;
  img.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  img.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 40) go(at - Math.sign(d)); });
})();
