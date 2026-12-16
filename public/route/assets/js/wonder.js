(() => {
  const links = [...document.querySelectorAll('.bar nav a')];
  const sections = links.map(a => document.querySelector(a.hash));
  const progress = document.querySelector('.progress');
  let active;
  function refresh() {
    const end = document.documentElement.scrollHeight - innerHeight;
    const current = scrollY >= end - 2 ? sections.length - 1 :
      sections.reduce((last, el, i) => el.getBoundingClientRect().top <= innerHeight * 0.32 ? i : last, 0);
    if (active !== current) {
      links[active]?.removeAttribute('aria-current');
      links[current].setAttribute('aria-current', 'location');
      active = current;
    }
    progress.style.transform = 'scaleX(' + Math.max(0, Math.min(1, scrollY / (end || 1))) + ')';
  }
  window.addEventListener('scroll', refresh, {passive: true});
  window.addEventListener('resize', refresh);
  window.addEventListener('load', refresh);
  refresh();

  for (const group of document.querySelectorAll('.choices')) {
    const buttons = [...group.querySelectorAll('button')];
    function select(button) {
      for (const b of buttons) {
        b.setAttribute('aria-pressed', String(b === button));
        document.getElementById(b.getAttribute('aria-controls')).hidden = b !== button;
      }
      refresh();
    }
    buttons.forEach(b => b.addEventListener('click', () => select(b)));
    select(buttons[0]);
  }

  const viewer = document.querySelector('dialog');
  if (!viewer.showModal) return;
  const zoom = viewer.querySelector('.zoom');
  const photo = viewer.querySelector('img');
  const viewport = viewer.querySelector('div');
  function setZoom(on) {
    viewer.classList.toggle('zoomed', on);
    zoom.textContent = on ? 'Fit image' : 'Zoom in';
    viewport.scrollTo(0, 0);
  }
  zoom.addEventListener('click', () => setZoom(!viewer.classList.contains('zoomed')));
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  for (const link of document.querySelectorAll('a.expand')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      photo.src = link.href;
      photo.alt = link.querySelector('img').alt;
      viewer.querySelector('p').textContent = photo.alt;
      viewer.showModal();
      setZoom(innerWidth < 720 && !!link.closest('.story'));
    });
  }
})();
