(() => {
  const all = (root, selector) => Array.from(root.querySelectorAll(selector));

  for (const group of all(document, '.switcher')) {
    const buttons = all(group, '.tabs button');
    const panels = all(group, '.panel');
    buttons.forEach((button, index) => {
      button.addEventListener('click', () => {
        buttons.forEach((item, i) => item.setAttribute('aria-pressed', String(i === index)));
        panels.forEach((panel, i) => { panel.hidden = i !== index; });
      });
    });
  }

  const links = all(document, 'nav a');
  const sections = links.map(link => document.querySelector(link.hash));
  function markSection() {
    const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    const active = bottom ? sections.length - 1 : sections.findLastIndex(section =>
      section.getBoundingClientRect().top <= window.innerHeight * .35);
    links.forEach((link, index) => {
      link.classList.toggle('active', index === active);
      if (index === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', markSection, {passive: true});
  window.addEventListener('resize', markSection);
  window.addEventListener('load', markSection);

  const dialog = document.querySelector('dialog');
  const frame = dialog.querySelector('.canvas');
  const art = frame.querySelector('img');
  const zoom = dialog.querySelector('.zoom');
  const count = dialog.querySelector('.count');
  let group, index;
  function setZoom(big) {
    frame.classList.toggle('big', big);
    zoom.textContent = big ? '−' : '＋';
    zoom.setAttribute('aria-label', big ? 'Zoom out' : 'Zoom in');
    const original = group[index];
    const fit = Math.min(frame.clientWidth, frame.clientHeight * original.width / original.height);
    frame.style.setProperty('--zoom-width', Math.max(fit * 2.4, Math.min(original.width, frame.clientWidth * 3.5)) + 'px');
    frame.scrollTo((frame.scrollWidth - frame.clientWidth) / 2, big ? (frame.scrollHeight - frame.clientHeight) / 2 : 0);
  }
  function show(next) {
    index = (next + group.length) % group.length;
    const image = group[index];
    art.src = image.src;
    art.alt = image.alt;
    art.width = image.width;
    art.height = image.height;
    dialog.querySelector('#label').textContent = image.alt;
    count.textContent = (index + 1) + ' / ' + group.length;
    dialog.querySelector('.controls').hidden = group.length < 2;
    setZoom(false);
  }
  for (const button of all(document, '.view')) {
    button.addEventListener('click', () => {
      const area = button.closest('.pages, .switcher, .grid, .stickers, .exhibit, section');
      group = all(area, '.view img');
      dialog.showModal();
      show(group.indexOf(button.querySelector('img')));
      dialog.querySelector('.close').focus();
    });
  }
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.querySelector('.prev').onclick = () => show(index - 1);
  dialog.querySelector('.next').onclick = () => show(index + 1);
  zoom.onclick = frame.onclick = () => setZoom(!frame.classList.contains('big'));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  document.querySelector('a[href="#boards"]')?.addEventListener('click', () => {
    document.querySelector('#boards details').open = true;
  });
})();
