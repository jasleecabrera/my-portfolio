(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  $('#year').textContent = new Date().getFullYear();

  /* Coming back from a project page: land right on the work, then turn smooth scrolling on */
  addEventListener('load', () => document.fonts.ready.then(() => { const to = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (to) to.scrollIntoView(); requestAnimationFrame(() => document.documentElement.classList.add('ready')); }));

  /* Pictures open in a pop-up over the page. Close it with the X, a click outside, or Esc. */
  const viewer = $('#viewer'), img = $('#viewImg'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let set = [], at = 0;
  const go = i => {
    at = (i + set.length) % set.length; const m = set[at].querySelector('img'), many = set.length > 1;
    img.src = m.src; img.alt = m.alt; img.style.setProperty('--r', m.getAttribute('width') / m.getAttribute('height')); /* its shape is known before it loads */
    $('#viewCap').textContent = set[at].dataset.title; $('#viewNo').textContent = many ? `${at + 1} of ${set.length}` : ''; $$('.step').forEach(b => { b.hidden = !many; });
  };
  const step = d => { if (set.length < 2) return; go(at + d); if (!calm) img.animate([{ transform: `translateX(${d * 26}px)`, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2, .8, .2, 1)' }); };
  $$('.shot').forEach(b => b.addEventListener('click', () => { set = [...b.parentElement.children].filter(c => c.matches('.shot')); go(set.indexOf(b)); document.body.style.setProperty('--bar', innerWidth - document.documentElement.clientWidth + 'px'); viewer.showModal(); }));
  $$('[data-step]').forEach(b => b.addEventListener('click', () => step(+b.dataset.step)));
  $('#viewClose').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('close', () => set[at].focus());
  viewer.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) step(d); });
  let x0 = 0;
  img.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  img.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 40) step(-Math.sign(d)); });

  /* The menu: hidden over the claw machine and over the top of a project page, there for the rest. It marks the part you are in. */
  const menu = $('.menu'), home = $('#home');
  const peek = () => { const on = scrollY > (home ? home.offsetHeight * .7 : 220); menu.classList.toggle('on', on); menu.inert = !on; };
  addEventListener('scroll', peek, { passive: true }); addEventListener('resize', peek); peek();
  if (home) {
    const links = $$('.menu a[href^="#"]'), io = new IntersectionObserver(es => es.forEach(e => { const a = links.find(l => l.hash === '#' + e.target.id); if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }), { rootMargin: '-45% 0px -54%' });
    for (const l of links) if (l.hash !== '#home') io.observe($(l.hash));
  }

  /* Drag between the wireframe and the finished claw */
  const split = $('.split'); if (!split) return; /* the rest is for the home page */
  const cut = split.querySelector('input');
  cut.addEventListener('input', () => split.style.setProperty('--cut', cut.value + '%'));
})();
