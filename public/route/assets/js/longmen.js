(() => {
  const bar = document.querySelector('.bar');
  const sections = [...bar.querySelectorAll('nav a')].map(link => [link,document.querySelector(link.hash)]);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function updateBar() {
    const active = sections.filter(([,el]) => el.getBoundingClientRect().top <= bar.offsetHeight + innerHeight * .2).pop();
    sections.forEach(([a]) => {
      if (a === active?.[0]) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll',updateBar,{passive:true});
  window.addEventListener('resize',updateBar);
  updateBar();

  const film = document.querySelector('video');
  const play = document.querySelector('.play');
  const screen = document.querySelector('.screen');
  function cover() {
    screen.classList.add('paused');
    play.hidden = false;
    film.controls = false;
  }
  function showControls() {
    screen.classList.remove('paused');
    play.hidden = true;
    film.controls = true;
  }
  play.onclick = () => {
    showControls();
    film.focus({preventScroll:true});
    film.play().catch(showControls);
  };
  film.addEventListener('play',showControls);
  film.addEventListener('error',showControls);
  if (!film.error && film.paused && !film.currentTime) cover();

  const locations = document.querySelectorAll('.route-layout button');
  const ledger = [...document.querySelectorAll('.ledger button')];
  function selectStop(index) {
    for (const el of locations) el.setAttribute('aria-pressed',String(Number(el.dataset.index) === index));
    const label = index === ledger.length - 1 ? 'Final balance' : 'After stop ' + (index + 1);
    document.querySelector('.balance span').textContent = label;
    document.querySelector('.balance strong').textContent = ledger[index].dataset.balance + ' pts';
  }
  locations.forEach(el=>el.addEventListener('click',()=>selectStop(+el.dataset.index)));
  selectStop(ledger.length-1);

  const links = [...document.querySelectorAll('.phone-nav a')];
  function screenFor(hash) {
    const selected = links.find(a => a.hash === hash) || links[0];
    for (const link of links) {
      const current = link === selected;
      document.querySelector(link.hash).hidden = !current;
      link.setAttribute('aria-controls', link.hash.slice(1));
      if (current) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    }
  }
  links.forEach(a => a.addEventListener('click',e=>{
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    screenFor(a.hash);
    document.querySelector(a.hash+' .phone').scrollTop = 0;
    history.replaceState(null,'',a.hash);
  }));
  screenFor(location.hash);
  window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#ui-')) screenFor(location.hash)});

  // Mouse dragging supplements native touch scrolling and keyboard navigation.
  document.querySelectorAll('.gallery').forEach(gallery => {
    const track = gallery.querySelector('.track');
    const slides = [...track.children];
    const controls = document.createElement('div');
    controls.className = 'pager';
    controls.innerHTML = '<output></output><button type="button" aria-label="Previous image">←</button><button type="button" aria-label="Next image">→</button>';
    gallery.append(controls);
    const [prev,next] = controls.querySelectorAll('button');
    const counter = controls.querySelector('output');
    const pad = x => String(x).padStart(2, '0');
    let index = 0, drag = null, suppress = false;
    const step = () => slides[1].offsetLeft - slides[0].offsetLeft;
    const visibleCount = () => Math.max(1, Math.floor((track.clientWidth + 2 - slides[0].offsetWidth) / step()) + 1);
    function update() {
      const visible = visibleCount();
      const end = slides.length - visible;
      const atEnd = track.scrollWidth - track.clientWidth - track.scrollLeft < 2;
      index = atEnd ? end : Math.max(0, Math.min(end - 1, Math.round(track.scrollLeft / step())));
      const label = pad(index + 1) + (visible > 1 ? '–' + pad(index + visible) : '') + ' / ' + pad(slides.length);
      if (counter.value !== label) counter.value = label;
      prev.disabled = index === 0;
      next.disabled = index + visible >= slides.length;
    }
    function go(i) {
      const left = i >= slides.length - visibleCount() ? track.scrollWidth : step() * i;
      track.scrollTo({left,behavior:reduce.matches ? 'instant' : 'smooth'});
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
      if (e.pointerType === 'mouse' && e.button === 0) drag = {x:e.clientX, start:track.scrollLeft, index, id:e.pointerId};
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
      const target = drag.index + Math.sign(delta) * Math.max(Math.round(Math.abs(delta) / step()),Math.abs(delta) > 40 ? 1 : 0);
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
  document.querySelectorAll('.expand,[data-large]').forEach(link => {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const original = link.querySelector('img');
      preview.alt = original?.alt || link.textContent;
      preview.classList.toggle('phone-art', !!link.closest('.screens'));
      preview.src = link.href;
      preview.style.setProperty('--natural', (original?.getAttribute('width') || 1300)+'px');
      canvas.classList.remove('big');
      zoom.textContent = 'Zoom in';
      dialog.showModal();
    });
  });
})();
