/* One set of plates, four arrangements: tray, grid, focus (one open + dock), away (about).
   Each frame every plate eases from where it is to where the current arrangement wants it. */
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const body = document.body, stage = $('.stage'), detail = $('.detail'), top = $('.top');
  const nowTitle = $('.now-title'), nowKind = $('.now-kind');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const SECTIONS = $$('[data-filter]').map(a => a.dataset.filter);
  const RAD = Math.PI / 180;

  const works = $$('.work').map(el => ({
    el, id: el.dataset.id, tags: el.dataset.tags.split(' '), ratio: +el.dataset.ratio, tint: el.dataset.tint,
    plate: $('.plate', el), face: $('.plate > *', el), label: $('.label', el),
    title: $('b', el).textContent, kind: $('.label span', el).textContent, cur: null, flipped: false,
  }));

  let W, H, small, view = 'tray', layout = 'tray', filter = 'all', shown = works, open = null;
  let rot = 0, snapTimer, hover = null, running = false, last = 0, gridHeight = 0, shownNow = null;

  const wrap = (v, n) => ((v % n) + n * 1.5) % n - n / 2;     // signed distance on a loop
  const at = i => shown[((Math.round(i) % shown.length) + shown.length) % shown.length];

  /* ---------- Arrangements ---------- */
  function measure() {
    W = document.documentElement.clientWidth; H = innerHeight; small = W <= 800;
    const maxW = small ? W - 36 : W * .54, maxH = small ? H * .33 : H * .62;
    for (const w of works) {
      w.w = Math.min(maxW, maxH * w.ratio); w.h = w.w / w.ratio;
      Object.assign(w.plate.style, { width: w.w + 'px', height: w.h + 'px', margin: `${-w.h / 2}px 0 0 ${-w.w / 2}px` });
      if (w.face.className === 'type') w.face.style.fontSize = w.w * .12 + 'px';
    }
    layoutGrid();
  }

  function layoutGrid() {
    const cols = W > 1500 ? 5 : W > 1100 ? 4 : W > 700 ? 3 : 2, edge = Math.min(32, Math.max(18, W * .022));
    const gap = small ? 16 : 28, cw = (W - edge * 2 - gap * (cols - 1)) / cols, ch = cw * .7, row = ch + (small ? 76 : 92);
    const head = small ? 92 : 132;
    shown.forEach((w, i) => {
      const x = edge + (i % cols) * (cw + gap), y = head + Math.floor(i / cols) * row;
      const s = Math.min(cw / w.w, ch / w.h);
      w.grid = { x: x + w.w * s / 2 - W / 2, y: y + ch - w.h * s / 2 - H / 2, s, lx: x, ly: y + ch + 10, lw: cw };
    });
    gridHeight = head + Math.ceil(shown.length / cols) * row + 90;
    body.style.height = view === 'grid' ? gridHeight + 'px' : '';
  }

  function trayPose(w, i) {
    const n = shown.length, d = wrap(i - rot, n), 
      a = d * 360 / n + (d > 0 ? 25 : 14) * Math.tanh(d * 1.4) * (1 - Math.abs(d) * 2 / n);   // neighbours make room for the front
    const front = Math.exp(-d * d * 1.6);                       // 1 for the work at the front
    const R = small ? W * .6 : Math.min(W * .33, H * .62);
    const area = small ? W * .42 : Math.min(W * .17, (H - 300) * .42);
    const size = Math.min(Math.sqrt(area * area * .8 * w.ratio), area * .82 * w.ratio);
    const tilt = small ? -24 : -17, x = R * Math.sin(a * RAD), z = R * Math.cos(a * RAD);
    const lift = front * (small ? 26 : 34) + (w === hover ? 26 * (1 - front) : 0);
    return {
      x, y: -z * Math.sin(tilt * RAD) - lift - H * (small ? .06 : .125),
      z: z * Math.cos(tilt * RAD) - R * .55 + front * 210,
      rx: tilt * (1 - front * .75), ry: a + 58 * (1 - front) - (n > 20 ? 40 : 0) * Math.exp(-4 * (d - 1) ** 2),   // keep the next one off its edge
      s: size / w.w * (1 + front * (small ? .12 : .3)), o: 1,
    };
  }

  function focusPose(w, i) {
    if (w === open) return { x: small ? 0 : -W * .5 + Math.min(32, W * .022) + W * .27, y: small ? -H * .5 + 92 + H * .165 : -H * .055, z: 0, rx: 0, ry: 0, s: 1, o: 1 };
    const d = wrap(i - shown.indexOf(open), shown.length), step = small ? 50 : 64;
    const s = Math.min((step - 10) / w.w, (small ? 38 : 46) / w.h) * (w === hover ? 1.18 : 1);
    const far = Math.abs(d * step) > W / 2 - step * .5;
    return { x: d * step, y: H / 2 - (small ? 44 : 58), z: 0, rx: 0, ry: 0, s, o: far ? 0 : 1 };
  }

  function pose(w) {
    const i = shown.indexOf(w);
    if (i < 0) return { ...w.cur, y: w.cur.y + (w.cur.o > .02 ? 60 : 0), o: 0 };
    if (view === 'grid') return { x: w.grid.x, y: w.grid.y, z: 0, rx: 0, ry: 0, s: w.grid.s * (w === hover ? 1.03 : 1), o: 1 };
    if (view === 'focus') return focusPose(w, i);
    const p = trayPose(w, i);
    if (view === 'about') { p.z -= 900; p.o = 0; }
    return p;
  }

  /* ---------- Frame loop, asleep when nothing moves ---------- */
  function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
    const scroll = view === 'grid' ? scrollY : 0;
    let moving = false;
    works.forEach((w, i) => {
      const to = pose(w), c = w.cur;
      const k = calm.matches ? 1 : 1 - Math.exp(-dt * (w === open && view === 'focus' ? 7 : 6 + (i % 5) * .9));
      for (const p in to) {
        const gap = p === 'ry' ? wrap(to.ry - c.ry, 360) : to[p] - c[p];
        c[p] += gap * k;
        if (Math.abs(gap) > (p === 's' || p === 'o' ? .002 : .08)) moving = true;
      }
      const st = w.plate.style, hidden = c.o < .01;
      st.transform = `translate3d(${c.x.toFixed(2)}px,${(c.y - scroll).toFixed(2)}px,${c.z.toFixed(2)}px) rotateX(${c.rx.toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg) scale(${c.s.toFixed(4)})`;
      st.opacity = c.o.toFixed(3);
      st.visibility = hidden ? 'hidden' : '';
      // Seen from behind, swap the picture round so it still reads the right way
      const back = Math.cos(c.ry * RAD) < 0;
      if (back !== w.flipped) { w.flipped = back; w.face.style.transform = back ? 'scaleX(-1)' : ''; }
      if (view === 'grid' && w.grid && shown.includes(w)) w.label.style.transform = `translate(${w.grid.lx}px,${w.grid.ly - scroll}px)`;
    });
    top.style.transform = scroll ? `translateY(${-scroll}px)` : '';
    running = moving;
    if (moving) requestAnimationFrame(frame);
  }
  function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

  function caption() {
    const w = (view === 'tray' && hover) || at(rot);
    if (w === shownNow) return;
    shownNow = w; nowTitle.textContent = w.title; nowKind.textContent = w.kind;
  }

  /* ---------- Routing: #all, #finance…, #about, #<work id> ---------- */
  function setFilter(f) {
    filter = f; shown = works.filter(w => f === 'all' || w.tags.includes(f));
    rot = 0; hover = null;
    works.forEach(w => { const on = shown.includes(w); w.label.classList.toggle('on', on); w.plate.tabIndex = on ? 0 : -1; });
    layoutGrid();
  }

  function setView(v) {
    if (v !== view) {
      if (view === 'grid') { works.forEach(w => { w.cur.y -= scrollY; }); body.style.height = ''; scrollTo(0, 0); }
      view = v; hover = null; body.dataset.view = v;
      if (v === 'grid') { scrollTo(0, 0); body.style.height = gridHeight + 'px'; }
    }
    $$('[data-layout]').forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === layout));
    $$('[data-filter]').forEach(a => a.toggleAttribute('aria-current', a.dataset.filter === filter));
    $$('[data-nav]').forEach(a => a.toggleAttribute('aria-current', (a.dataset.nav === 'about') === (v === 'about')));
    $('.close').href = '#' + filter;
    if (v === 'about') mosaic.start();
    caption(); wake();
  }

  function route() {
    const h = decodeURIComponent(location.hash.slice(1)), w = works.find(w => w.id === h), was = open;
    if (w) {
      if (!shown.includes(w)) setFilter('all');
      open = w; rot = shown.indexOf(w);
      detail.innerHTML = $('.info', w.el).innerHTML;
      if (!calm.matches) detail.animate([{ opacity: 0, transform: small ? 'translateY(10px)' : 'translateY(calc(-50% + 14px))' }, {}], { duration: 500, easing: 'cubic-bezier(.22,.8,.24,1)' });
      body.style.backgroundColor = w.tint;
      document.title = `${w.title}, Vishnu Krishnamurthy`;
      setView('focus');
      if (!was) detail.focus({ preventScroll: true });
      return;
    }
    open = null; body.style.backgroundColor = ''; document.title = 'Vishnu Krishnamurthy';
    if (h === 'about') return setView('about');
    const f = SECTIONS.includes(h) ? h : 'all';
    if (f !== filter) setFilter(f);
    setView(layout);
    if (was && shown.includes(was)) was.plate.focus({ preventScroll: true, focusVisible: false });
  }
  const swap = w => { history.replaceState(null, '', '#' + w.id); route(); };
  const step = n => { if (view === 'focus') swap(at(shown.indexOf(open) + n)); else { rot = Math.round(rot) + n; caption(); wake(); } };

  /* ---------- Input ---------- */
  let pushed = 0, cooled = 0;
  addEventListener('wheel', e => {
    if (e.ctrlKey || view === 'grid' || view === 'about') return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (view === 'tray') {
      rot += d / 150; caption(); wake();
      clearTimeout(snapTimer); snapTimer = setTimeout(() => { rot = Math.round(rot); wake(); }, 140);
    } else if (!small && performance.now() > cooled) {
      pushed += d;
      if (Math.abs(pushed) > 60) { step(Math.sign(pushed)); pushed = 0; cooled = performance.now() + 420; }
    }
  }, { passive: true });

  let drag = null, dragged = false;
  stage.addEventListener('pointerdown', e => {
    dragged = false;
    if (e.button || view === 'grid') return;
    drag = { x: e.clientX, rot, id: e.pointerId, v: 0, t: e.timeStamp, px: e.clientX };
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 5 && !dragged) { dragged = true; stage.classList.add('dragging'); }
    if (dragged && view === 'tray') {
      drag.v = (e.clientX - drag.px) / Math.max(1, e.timeStamp - drag.t); drag.px = e.clientX; drag.t = e.timeStamp;
      rot = drag.rot - dx / (small ? 46 : 70); hover = null; caption(); wake();
    }
  });
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (dragged && view === 'tray') { rot = Math.round(rot - drag.v * 3); caption(); wake(); }
    else if (dragged && view === 'focus' && Math.abs(dx) > 50) step(-Math.sign(dx));
    drag = null; stage.classList.remove('dragging');
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  stage.addEventListener('click', e => { if (dragged) { e.preventDefault(); dragged = false; } }, true);

  works.forEach(w => {
    w.plate.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !drag) { hover = w; caption(); wake(); } });
    w.plate.addEventListener('pointerleave', () => { if (hover === w) { hover = null; caption(); wake(); } });
    w.plate.addEventListener('focus', () => {
      if (!w.plate.matches(':focus-visible')) return;
      if (view === 'tray') { rot += wrap(shown.indexOf(w) - rot, shown.length); caption(); wake(); }
      if (view === 'grid') scrollTo({ top: w.grid.y + H / 2 - H * .4 });
    });
    w.plate.addEventListener('click', e => { if (view === 'focus' && !dragged) { e.preventDefault(); swap(w); } });
  });

  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && (view === 'focus' || view === 'about')) location.hash = filter;
    if ((view === 'tray' || view === 'focus') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
  });
  $$('[data-layout]').forEach(b => b.addEventListener('click', () => { layout = b.dataset.layout; setView(layout); }));
  addEventListener('hashchange', route);
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', () => { measure(); mosaic.size(); wake(); });

  /* ---------- About: a painting drawn in characters ---------- */
  const mosaic = (() => {
    const cv = $('.about canvas'), cx = cv.getContext('2d'), { cols, rows, data } = window.MOSAIC;
    const rgb = Uint8Array.from(atob(data), c => c.charCodeAt(0)), GLYPHS = '@8#$%05&3729=+1;:-.';
    const painting = new Image(); let layer, cell, ox, oy, ready = false, spot = null;
    const noise = (x, y) => { const n = Math.sin(x * 12.99 + y * 78.23) * 43758.5; return n - Math.floor(n); };
    function size() {
      if (!ready) return;
      const { width: w, height: h } = cv.parentElement.getBoundingClientRect(), r = Math.min(2, devicePixelRatio || 1);
      cv.width = w * r; cv.height = h * r;
      cell = Math.max(w / cols, h / rows) * r; ox = (cv.width - cols * cell) / 2; oy = (cv.height - rows * cell) * .3;
      layer = document.createElement('canvas'); layer.width = cv.width; layer.height = cv.height;
      const g = layer.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, layer.width, layer.height);
      g.font = `500 ${cell * 1.45}px "Host Grotesk", Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let y = 0, p = 0; y < rows; y++) for (let x = 0; x < cols; x++, p += 3) {
        const R = rgb[p], G = rgb[p + 1], B = rgb[p + 2], light = (R * .3 + G * .59 + B * .11) / 255;
        const px = ox + x * cell, py = oy + y * cell;
        g.fillStyle = `rgba(${R},${G},${B},.34)`; g.fillRect(px, py, cell + .5, cell + .5);
        g.fillStyle = `rgb(${R * .9 | 0},${G * .9 | 0},${B * .9 | 0})`;
        const n = Math.min(GLYPHS.length - 1, Math.floor((light * .85 + noise(x, y) * .15) * GLYPHS.length));
        g.fillText(GLYPHS[n], px + cell / 2, py + cell * .55);
      }
      draw();
    }
    function draw() {
      cx.drawImage(layer, 0, 0);
      if (!spot || !painting.complete) return;
      const r = 15, mx = Math.floor((spot.x - ox) / cell), my = Math.floor((spot.y - oy) / cell);
      cx.save(); cx.beginPath();
      for (let y = my - r; y <= my + r; y++) for (let x = mx - r; x <= mx + r; x++)
        if (Math.hypot(x - mx, y - my) < r * (.62 + noise(x, y) * .38)) cx.rect(Math.floor(ox + x * cell), Math.floor(oy + y * cell), Math.ceil(cell) + 1, Math.ceil(cell) + 1);
      cx.clip(); cx.drawImage(painting, ox, oy, cols * cell, rows * cell); cx.restore();
    }
    cv.addEventListener('pointermove', e => {
      if (!ready) return;
      const b = cv.getBoundingClientRect(), r = cv.width / b.width;
      spot = { x: (e.clientX - b.left) * r, y: (e.clientY - b.top) * r }; requestAnimationFrame(draw);
    });
    cv.addEventListener('pointerleave', () => { spot = null; if (ready) draw(); });
    return { size, start() {
      if (ready) return;
      ready = true; painting.src = 'images/plates/racer.jpg';
      (document.fonts ? document.fonts.ready : Promise.resolve()).then(size);
    } };
  })();

  /* ---------- Begin: one closed stack that fans out into the tray ---------- */
  measure();
  works.forEach((w, i) => { w.cur = { x: 0, y: -H * .06, z: -i * 5, rx: -17, ry: 58, s: .4, o: calm.matches ? 1 : 0 }; });
  setFilter('all'); route(); wake();
})();
