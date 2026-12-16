(() => {
  const bar = document.querySelector('.bar');
  const sections = [...bar.querySelectorAll('nav a')].map(link => [link, document.querySelector(link.hash)]);
  const progress = bar.querySelector('i');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function updateBar() {
    const threshold = bar.offsetHeight + innerHeight * 0.18;
    const active = sections.filter(([, section]) => section.getBoundingClientRect().top <= threshold).pop() || sections[0];
    for (const [link] of sections) {
      if (link === active[0]) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    const length = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    progress.style.transform = 'scaleX(' + Math.max(0, Math.min(1, scrollY / length)) + ')';
  }
  window.addEventListener('scroll', updateBar, {passive:true});
  window.addEventListener('resize', updateBar);
  document.addEventListener('toggle', updateBar, true);
  updateBar();

  const ports = document.querySelector('.ports');
  const stops = [...ports.querySelectorAll('a')];
  function selectPort(hash, jump) {
    if (!stops.some(a => a.hash === hash)) return false;
    for (const link of stops) {
      const current = hash === link.hash;
      const scene = document.querySelector(link.hash);
      scene.hidden = !current;
      link.setAttribute('aria-controls', scene.id);
      if (current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    if (jump) ports.scrollIntoView({block:'start'});
    return true;
  }
  if (!selectPort(location.hash, false)) selectPort(stops[0].hash, false);
  else window.addEventListener('load', () => ports.scrollIntoView({behavior:'instant'}), {once:true});
  window.addEventListener('hashchange', () => selectPort(location.hash, true));
  document.querySelectorAll('.waterline a,.ports a').forEach(a => {
    a.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const fromHero = !ports.contains(a);
      selectPort(a.hash, fromHero);
      if (fromHero) stops.find(stop => stop.hash === a.hash).focus({preventScroll:true});
      history.replaceState(null, '', a.hash);
    });
  });

  // Mouse dragging supplements native touch scrolling and keyboard navigation.
  document.querySelectorAll('[data-gallery]').forEach(gallery => {
    const track = gallery.querySelector('.track');
    const slides = [...track.children];
    const controls = document.createElement('div');
    controls.className = 'controls';
    controls.innerHTML = '<output></output><button type="button" aria-label="Previous image">←</button><button type="button" aria-label="Next image">→</button>';
    gallery.querySelector('.gallery-head').append(controls);
    const [prev,next] = controls.querySelectorAll('button');
    const counter = controls.querySelector('output');
    const pad = x => String(x).padStart(2, '0');
    let index = 0, drag = null, suppress = false;
    const step = () => slides[1].offsetLeft - slides[0].offsetLeft;
    const visibleCount = () => Math.max(1, Math.floor((track.clientWidth + 2 - slides[0].offsetWidth) / step()) + 1);
    function update() {
      const visible = visibleCount();
      index = Math.max(0, Math.min(slides.length - visible, Math.round(track.scrollLeft / step())));
      const label = pad(index + 1) + (visible > 1 ? '–' + pad(index + visible) : '') + ' / ' + pad(slides.length);
      if (counter.value !== label) counter.value = label;
      prev.disabled = index === 0;
      next.disabled = index + visible >= slides.length;
    }
    function go(i) {
      track.scrollTo({left:step() * i,behavior:reduce.matches ? 'instant' : 'smooth'});
    }
    prev.onclick = () => go(index - 1);
    next.onclick = () => go(index + 1);
    track.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const current = event.target === track ? index : slides.indexOf(event.target.closest('figure'));
      const i = Math.max(0,Math.min(slides.length - 1,current + (event.key === 'ArrowLeft' ? -1 : 1)));
      if (event.target !== track) slides[i].querySelector('a').focus({preventScroll:true});
      go(i);
    });
    track.addEventListener('scroll', update,{passive:true});
    new ResizeObserver(update).observe(track);
    track.addEventListener('dragstart', e => e.preventDefault());
    track.addEventListener('pointerdown', e => {
      suppress = false;
      if (e.pointerType === 'mouse' && e.button === 0) drag = {x:e.clientX, start:track.scrollLeft, id:e.pointerId};
    });
    track.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = drag.x - e.clientX;
      if (!suppress && Math.abs(dx) < 6) return;
      suppress = true;
      track.setPointerCapture(e.pointerId);
      track.classList.add('drag');
      track.scrollLeft = drag.start + dx;
    });
    function release(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const delta = track.scrollLeft - drag.start;
      const target = Math.round(drag.start / step()) + Math.sign(delta) * Math.max(Math.round(Math.abs(delta) / step()),Math.abs(delta) > 40 ? 1 : 0);
      drag = null;
      if (suppress) {
        track.classList.remove('drag');
        go(target);
      }
    }
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    track.addEventListener('click',e => {
      if (suppress && e.detail) { e.preventDefault(); e.stopPropagation(); }
    },true);
    update();
  });

  const dialog = document.querySelector('dialog');
  if (!dialog.showModal) return;
  const canvas = dialog.querySelector('.canvas');
  const preview = canvas.querySelector('img');
  const zoom = dialog.querySelector('.zoom');
  const label = dialog.querySelector('p');
  dialog.querySelector('.close').onclick = () => dialog.close();
  canvas.onclick = e => { if (e.target === canvas) dialog.close(); };
  function magnify(event) {
    const bounds = preview.getBoundingClientRect();
    const x = event.target === preview ? (event.clientX - bounds.left) / bounds.width : .5;
    const y = event.target === preview ? (event.clientY - bounds.top) / bounds.height : .5;
    const big = canvas.classList.toggle('big');
    zoom.textContent = big ? 'Fit image' : 'Zoom in';
    if (big) {
      canvas.scrollLeft = x * preview.offsetWidth - canvas.clientWidth / 2;
      canvas.scrollTop = y * preview.offsetHeight - canvas.clientHeight / 2;
      canvas.focus({preventScroll:true});
    }
  }
  zoom.onclick = preview.onclick = magnify;
  document.querySelectorAll('.inspect').forEach(link => {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const original = link.querySelector('img');
      label.textContent = preview.alt = original.alt;
      preview.src = link.href;
      preview.style.setProperty('--natural', original.getAttribute('width')+'px');
      canvas.classList.remove('big');
      zoom.textContent = 'Zoom in';
      dialog.showModal();
    });
  });
})();
