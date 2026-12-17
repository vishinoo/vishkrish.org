/* One set of plates, four arrangements: tray, grid, focus (one open + dock), away (about).
   Every plate is on springs: each frame it moves from where it is, at the speed it already has,
   towards where the current arrangement wants it. A change can hold plates back so they leave in turn. */
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const body = document.body, stage = $('.stage'), detail = $('.detail'), top = $('.top');
  const nowTitle = $('.now-title'), nowKind = $('.now-kind');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const SECTIONS = $$('[data-filter]').map(a => a.dataset.filter);
  const RAD = Math.PI / 180;

  const works = $$('.work').map(el => ({
    el, id: el.dataset.id, tags: el.dataset.tags.split(' '), tint: el.dataset.tint,
    plate: $('.plate', el), face: $('.face', el), tag: $('.face .tag', el), label: $('.label', el),
    title: $('b', el).textContent, kind: $('.label span', el).textContent, cur: null, to: null, vel: {}, hold: 0, exit: null, flipped: false,
    layers: +el.dataset.layers || 0, live: null, clip: 'live' in el.dataset && el.dataset.clip,
  }));

  /* The About painting is heavy, so it loads after everything else, or straight away when About is opened */
  let painting = null, wantGrain = false;
  const script = src => new Promise((ok, no) => { document.head.append(Object.assign(document.createElement('script'), { src, onload: ok, onerror: no })); });
  const loadGrain = () => painting = painting || script('painting.js').then(() => script('grain.js')).then(() => { if (wantGrain) window.grain.start(); }, () => { painting = null; });
  const grain = on => { wantGrain = on; if (window.grain) on ? window.grain.start() : window.grain.stop(); else if (on) loadGrain(); };

  // Everything behind the first screen: the other covers, then the painting
  let booting = true;
  const arrive = () => {
    if (!booting) return; booting = false; document.documentElement.classList.remove('boot');
    works.forEach(w => { $('img', w.face).loading = 'eager'; }); pills(); wake(); setTimeout(loadGrain, 1500);
  };

  let W, H, small, view = 'tray', layout = 'tray', filter = 'all', shown = works, open = null;
  let rot = 0, snapTimer, hover = null, pressed = null, running = false, last = 0, gridHeight = 0, shownNow = null;
  let om = 9, gathered = 0, gatherTimer, settle = 0, tiltX = 0, tiltY = 0, tx = 0, ty = 0;

  const wrap = (v, n) => ((v % n) + n * 1.5) % n - n / 2;     // signed distance on a loop
  const at = i => shown[((Math.round(i) % shown.length) + shown.length) % shown.length];

  /* ---------- Arrangements ---------- */
  function measure() {
    W = document.documentElement.clientWidth; H = innerHeight; small = W <= 800;
    const maxW = small ? W - 132 : W * .54, maxH = small ? H * .36 : H * .64;
    const n = Math.round(Math.min(maxW, maxH));
    window.scene.size();
    for (const w of works) {
      w.w = w.h = n;
      Object.assign(w.plate.style, { width: n + 'px', height: n + 'px', margin: `${-n / 2}px 0 0 ${-n / 2}px` });
    }
    layoutGrid();
  }

  function layoutGrid() {
    const cols = W > 1500 ? 5 : W > 1100 ? 4 : W > 700 ? 3 : 2, edge = Math.min(32, Math.max(18, W * .022));
    const gap = small ? 16 : 28, cw = (W - edge * 2 - gap * (cols - 1)) / cols, ch = cw, row = ch + (small ? 76 : 92);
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
    const area = small ? W * .48 : Math.min(W * .17, (H - 345) * .43);
    const size = area * .9;
    const tilt = small ? -24 : -17, x = R * Math.sin(a * RAD), z = R * Math.cos(a * RAD);
    const lift = front * (small ? 26 : 34) + (w === hover ? 26 * (1 - front) : 0);
    return {
      x, y: -z * Math.sin(tilt * RAD) - lift - H * (small ? .06 : .125) - (small ? 0 : Math.max(0, 800 - H) * .1),
      z: z * Math.cos(tilt * RAD) - R * .55 + front * 210,
      rx: tilt * (1 - front * .75), ry: a + 58 * (1 - front) - (n > 20 ? 40 : 0) * Math.exp(-4 * (d - 1) ** 2),   // keep the next one off its edge
      s: size / w.w * (1 + front * (small ? .12 : .3)), o: 1,
    };
  }

  // The closed stack everything gathers into between sections
  const deckPose = (w, i) => ({ x: 0, y: -H * (small ? .04 : .07), z: 90 - i * 7, rx: -15, ry: 56, s: (small ? W * .38 : Math.min(W * .155, (H - 300) * .38)) / w.w, o: 1 });

  function focusPose(w, i) {
    if (w === open) {
      const k = window.scene.side;                     // the plate hides here while its scene plays
      return { x: small ? 0 : -W / 4, y: small ? H * (.23 - .5) : 0, z: 2, rx: 0, ry: 0, s: k / w.w * (w === pressed ? .975 : 1), o: 1 };
    }
    const d = wrap(i - shown.indexOf(open), shown.length), step = small ? 50 : 60, wide = small ? W : W / 2;
    const s = (small ? 40 : 48) / w.w * (w === hover ? 1.22 : 1);
    const far = Math.abs(d * step) > wide / 2 - step * .5;
    return { x: d * step + (small ? 0 : W / 4), y: H / 2 - (small ? 44 : 58), z: 0, rx: 0, ry: 0, s, o: far ? 0 : 1 };
  }

  // Where a pose lands on the page, for the colour to pour back into
  function project(p, w) {
    const f = 1500 / (1500 - p.z), x = W / 2 + p.x * f, y = H * .42 + (H * .08 + p.y) * f, r = w.w * p.s * f / 2;
    return { left: x - r, right: x + r, top: y - r, bottom: y + r };
  }

  function pose(w) {
    const i = shown.indexOf(w);
    if (i < 0) return w.exit || { ...w.cur, o: 0 };
    if (view === 'grid') return { x: w.grid.x, y: w.grid.y, z: w === hover ? 30 : 0, rx: 0, ry: 0, s: w.grid.s * (w === pressed ? .965 : 1), o: 1 };
    if (view === 'focus') return focusPose(w, i);
    if (gathered) return deckPose(w, i);
    const p = trayPose(w, i);
    if (view === 'about') { p.z -= 700; p.s *= .8; p.o = 0; return p; }
    if (w === pressed) p.s *= .96;
    if (w === at(rot)) { p.rx += tiltY * -4; p.ry += tiltX * 5; }
    return p;
  }

  /* Let plates go one after another: delay(w, i) in milliseconds, speed is how eager the springs are */
  function release(delay, speed = 8) {
    const now = performance.now();
    om = speed; settle = now + 900;
    if (calm.matches) return works.forEach(w => { w.hold = 0; });
    works.forEach(w => { const i = shown.indexOf(w); w.to = w.to || { ...w.cur }; w.hold = now + (i < 0 ? 0 : delay(w, i)); });
  }
  const fromFront = (w, i) => Math.abs(wrap(i - rot, shown.length));

  /* ---------- Frame loop, asleep when nothing moves ---------- */
  function frame(t) {
    const dt = Math.min(.034, (t - last) / 1000 || .016); last = t;
    const scroll = view === 'grid' ? scrollY : 0, still = calm.matches;
    let moving = false;
    if (t > settle) om += (13 - om) * Math.min(1, dt * 4);
    if (view === 'focus') window.scene.lean(tiltX, tiltY, (tx + 1) / 2 * W, (ty + 1) / 2 * H);
    tiltX += (tx - tiltX) * (1 - Math.exp(-dt * 7)); tiltY += (ty - tiltY) * (1 - Math.exp(-dt * 7));
    if (Math.abs(tx - tiltX) + Math.abs(ty - tiltY) > .004) moving = true;
    const decay = Math.exp(-om * dt);
    for (const w of works) {
      if (t >= w.hold || !w.to) w.to = pose(w); else moving = true;
      const to = w.to, c = w.cur, v = w.vel;
      for (const p in to) {
        const off = p === 'ry' ? -wrap(to.ry - c.ry, 360) : c[p] - to[p], vel = v[p] || 0;
        if (still) { c[p] -= off; v[p] = 0; continue; }
        const tmp = (vel + om * off) * dt, next = (off + tmp) * decay;      // critically damped spring
        v[p] = (vel - om * tmp) * decay; c[p] += next - off;
        const fine = p === 's' || p === 'o' ? .0015 : .06;
        if (Math.abs(next) > fine || Math.abs(v[p]) > fine * 8) moving = true;
      }
      const st = w.plate.style;
      st.transform = `translate3d(${c.x.toFixed(2)}px,${(c.y - scroll).toFixed(2)}px,${c.z.toFixed(2)}px) rotateX(${c.rx.toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg) scale(${Math.max(.001, c.s).toFixed(4)})`;
      st.opacity = Math.max(0, Math.min(1, c.o)).toFixed(3);
      st.visibility = c.o < .01 ? 'hidden' : '';
      // Seen from behind, swap the picture round so it still reads the right way
      const back = Math.cos(c.ry * RAD) < 0;
      if (back !== w.flipped) { w.flipped = back; w.face.style.transform = back ? 'scaleX(-1)' : ''; }
      if (w.tag) w.tag.style.transform = `scale(${Math.min(2.6, 1 / c.s).toFixed(3)})`;
      if (w.live) { w.live.style.setProperty('--mx', tiltX.toFixed(3)); w.live.style.setProperty('--my', tiltY.toFixed(3)); }
      if (view === 'grid' && w.grid && shown.includes(w)) w.label.style.transform = `translate(${(w.grid.lx + c.x - w.grid.x).toFixed(1)}px,${(w.grid.ly + c.y - w.grid.y - scroll).toFixed(1)}px)`;
    }
    top.style.transform = scroll ? `translateY(${-scroll}px)` : '';
    running = moving;
    if (moving) requestAnimationFrame(frame);
  }
  function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

  /* ---------- Covers whose parts float while they are in front ---------- */
  let liveTimer;
  function enliven() {
    clearTimeout(liveTimer);
    const want = view === 'tray' && !gathered ? at(rot) : view === 'grid' ? hover : null;
    works.forEach(w => { if (w.live && w !== want) { const l = w.live; w.live = null; l.classList.remove('on'); setTimeout(() => l.remove(), 500); } });
    if (!want || !(want.layers || want.clip) || want.live || (want.clip && calm.matches)) return;
    liveTimer = setTimeout(() => {
      const l = document.createElement('span'), dir = `images/covers/${want.id}/`;
      l.className = `live ${want.el.dataset.motion || ''}`;
      if (want.clip) {
        const v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, src: want.clip + '.mp4' });
        v.style.objectPosition = want.el.dataset.at + ' 50%'; l.append(v); want.live = l; want.face.querySelector('img').after(l);
        v.addEventListener('playing', () => { if (want.live === l) l.classList.add('on'); }, { once: true }); v.play().catch(() => {}); return;
      }
      for (let i = 0; i <= want.layers; i++) {
        const im = new Image(); im.alt = ''; im.draggable = false; im.src = dir + (i || 'bg') + '.webp'; im.style.setProperty('--i', i); l.append(im);
      }
      want.live = l; want.face.querySelector('img').after(l);
      Promise.all([...l.children].map(im => im.decode())).then(() => requestAnimationFrame(() => { if (want.live === l) l.classList.add('on'); }), () => {});
    }, view === 'grid' ? 60 : 260);
  }

  /* ---------- The front title rolls over in the direction of travel ---------- */
  let lastRoll = 0, lastRot = 0;
  function roll(el, text, dir, quick) {
    const old = el.lastElementChild, line = document.createElement('span');
    line.textContent = text;
    if (!old || quick || calm.matches) return el.replaceChildren(line);
    el.replaceChildren(old, line); old.setAttribute('aria-hidden', 'true');
    const o = { duration: 520, easing: 'cubic-bezier(.2,.9,.2,1)', fill: 'both' };
    old.animate([{}, { transform: `translateY(${-105 * dir}%)` }], o).onfinish = () => old.remove();
    line.animate([{ transform: `translateY(${105 * dir}%)` }, {}], o);
  }
  function caption() {
    const w = (view === 'tray' && hover) || at(rot);
    if (view === 'tray') enliven();
    if (w === shownNow) return;
    const now = performance.now(), dir = rot >= lastRot ? 1 : -1, quick = now - lastRoll < 130;
    shownNow = w; lastRoll = now; lastRot = rot;
    roll(nowTitle, w.title, dir, quick); roll(nowKind, w.kind, dir, quick);
  }

  /* ---------- The highlight slides between controls ---------- */
  function pill(group, el) {
    const p = $('.pill', group), first = !p.style.width;
    if (!el) return;
    if (first) p.style.transition = 'none';
    if (!first && !calm.matches && p.dataset.at !== String(el.offsetLeft)) p.animate([{ scale: '1 1' }, { scale: '1.06 .78', offset: .35 }, { scale: '.98 1.08', offset: .7 }, { scale: '1 1' }], { duration: 560, easing: 'ease-out' });
    p.dataset.at = el.offsetLeft;
    p.style.width = el.offsetWidth + 'px'; p.style.transform = `translateX(${el.offsetLeft}px)`;
    if (first) { p.offsetWidth; p.style.transition = ''; }
    group.scrollTo({ left: el.offsetLeft - (group.clientWidth - el.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
  }
  function pills() {
    pill($('.views'), $('.views [aria-pressed="true"]')); pill($('.filters'), $('.filters [aria-current]'));
  }

  /* ---------- Routing: #all, #finance…, #about, #<work id> ---------- */
  function setFilter(f) {
    const was = shown;
    filter = f; shown = works.filter(w => f === 'all' || w.tags.includes(f));
    rot = 0; hover = null;
    layoutGrid();
    works.forEach(w => {
      const on = shown.includes(w), before = was.includes(w), c = w.cur;
      w.label.classList.toggle('on', on); w.plate.tabIndex = on ? 0 : -1;
      if (!on && before) w.exit = view === 'grid' ? { ...c, s: c.s * .86, o: 0 } : { ...deckPose(w, shown.length), z: -260, o: 0 };
      if (on && !before && c.o < .05) { Object.assign(c, view === 'grid' ? { ...w.grid, s: w.grid.s * .86, z: 0, rx: 0, ry: 0, o: 0 } : { ...deckPose(w, shown.indexOf(w)), o: 0 }); delete c.lx; delete c.ly; delete c.lw; w.vel = {}; }
    });
    if (view === 'grid') release((w, i) => Math.min(i, 16) * 16, 9);
    if (view === 'tray') gather();
  }

  // Close into a deck, then fan the new section out from the front
  function gather() {
    clearTimeout(gatherTimer);
    if (calm.matches) return;
    gathered = 1; body.classList.add('gathering'); release(() => 0, 17); enliven(); wake();
    gatherTimer = setTimeout(() => {
      gathered = 0; body.classList.remove('gathering');
      release((w, i) => fromFront(w, i) * 20, 8); enliven(); wake();
    }, 300);
  }

  function setView(v) {
    const from = view;
    if (v !== view) {
      if (view === 'grid') { works.forEach(w => { w.cur.y -= scrollY; if (w.to) w.to = { ...w.to, y: w.to.y - scrollY }; }); body.style.height = ''; scrollTo(0, 0); }
      view = v; hover = null; pressed = null; body.dataset.view = v;
      if (gathered && v !== 'tray') { clearTimeout(gatherTimer); gathered = 0; body.classList.remove('gathering'); }
      if (v === 'grid') { scrollTo(0, 0); body.style.height = gridHeight + 'px'; release((w, i) => Math.min(i, 20) * 14, 8); }
      else if (v === 'focus') {
        release((w, i) => w === open ? 0 : 40 + fromFront(w, i) * 14, 9);
        if (!calm.matches) open.vel.z = 1500;                             // lifts towards you before it settles
      } else if (v === 'about') release(() => 0, 15);
      else release((w, i) => fromFront(w, i) * (from === 'focus' ? 14 : 10), 8);
    }
    $$('[data-layout]').forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === layout));
    $$('[data-filter]').forEach(a => a.toggleAttribute('aria-current', a.dataset.filter === filter));
    $$('[data-nav]').forEach(a => a.toggleAttribute('aria-current', (a.dataset.nav === 'about') === (v === 'about')));
    $('.bar').dataset.section = filter;
    $('.close').href = '#' + filter;
    grain(v === 'about');
    pills(); caption(); enliven(); wake();
  }

  /* Text for the open work: the old page leaves one way, the new one arrives word by word from the other */
  function write(w, dir) {
    const page = document.createElement('div'), old = $('.page:not(.out)', detail);
    page.className = 'page'; page.style.setProperty('--dir', dir); page.innerHTML = $('.info', w.el).innerHTML;
    const h = $('h2', page), words = h.textContent.split(' ');
    h.replaceChildren(...words.flatMap((t, i) => {
      const o = document.createElement('span'), s = document.createElement('span');
      o.className = 'word'; s.textContent = t; s.style.setProperty('--i', i); o.append(s); return i ? [' ', o] : [o];
    }));
    if (old && !calm.matches) { old.classList.add('out'); old.setAttribute('aria-hidden', 'true'); old.inert = true; old.style.setProperty('--dir', dir); setTimeout(() => old.remove(), 240); }
    else if (old) old.remove();
    detail.append(page); detail.scrollTop = 0;
  }

  function route() {
    const h = decodeURIComponent(location.hash.slice(1)), w = works.find(w => w.id === h), was = open;
    if (w) {
      if (w === was) return;
      if (!shown.includes(w)) setFilter('all');
      const dir = was ? Math.sign(wrap(shown.indexOf(w) - shown.indexOf(was), shown.length)) || 1 : 1;
      open = w; rot = shown.indexOf(w); write(w, dir);
      works.forEach(p => p.el.classList.toggle('away', p === w));
      if (was) {
        window.scene.swap(w.el, dir);
        release((p, i) => p === w || p === was ? 0 : 30 + fromFront(p, i) * 8, 9);
        if (!calm.matches) { w.vel.z = 900; w.vel.ry = -160 * dir; }
      }
      else booting ? window.scene.open(w.el, null, arrive) : window.scene.open(w.el, w.plate.getBoundingClientRect());
      body.style.backgroundColor = w.el.dataset.tint;
      document.title = `${w.title}, Vishnu Krishnamurthy`;
      setView('focus');
      if (!was) detail.focus({ preventScroll: true });
      return;
    }
    if (was) works.forEach(p => p.el.classList.remove('away'));
    open = null; body.style.backgroundColor = ''; document.title = 'Vishnu Krishnamurthy';
    if (h === 'about') { window.scene.close(); return setView('about'); }
    const f = SECTIONS.includes(h) ? h : 'all';
    if (view === 'about' || view === 'focus') setView(layout);
    if (f !== filter) setFilter(f);
    setView(layout);
    if (was) window.scene.close(!shown.includes(was) ? null : layout === 'tray' ? project({ ...trayPose(was, shown.indexOf(was)) }, was) : project({ ...was.grid, z: 0 }, was));
    if (was && shown.includes(was)) was.plate.focus({ preventScroll: true, focusVisible: false });
  }
  const swap = w => { history.replaceState(null, '', '#' + w.id); route(); };
  const step = n => { if (view === 'focus') swap(at(shown.indexOf(open) + n)); else { rot = Math.round(rot) + n; om = Math.min(om, 9); settle = performance.now() + 500; caption(); wake(); } };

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
    const on = e.target.closest('.work');
    if (view === 'focus' && !e.button) window.scene.poke(e.clientX, e.clientY);
    if (on && !e.button) { pressed = works.find(w => w.el === on); wake(); }
    if (e.button || view === 'grid') return;
    drag = { x: e.clientX, rot, id: e.pointerId, v: 0, t: e.timeStamp, px: e.clientX };
  });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { tx = e.clientX / W * 2 - 1; ty = e.clientY / H * 2 - 1; if (view === 'tray' || view === 'focus' || (view === 'grid' && hover)) wake(); }
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 5 && !dragged) { dragged = true; pressed = null; stage.classList.add('dragging'); }
    if (dragged && view === 'tray') {
      drag.v = (e.clientX - drag.px) / Math.max(1, e.timeStamp - drag.t); drag.px = e.clientX; drag.t = e.timeStamp;
      rot = drag.rot - dx / (small ? 46 : 70); hover = null; caption(); wake();
    }
  });
  const drop = e => {
    if (pressed) { pressed = null; wake(); }
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (dragged && view === 'tray') { rot = Math.round(rot - drag.v * 3); caption(); wake(); }
    else if (dragged && view === 'focus' && Math.abs(dx) > 50) step(-Math.sign(dx));
    drag = null; stage.classList.remove('dragging');
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  stage.addEventListener('click', e => { if (dragged) { e.preventDefault(); dragged = false; } }, true);

  works.forEach(w => {
    w.plate.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !drag) { hover = w; caption(); enliven(); wake(); } });
    w.plate.addEventListener('pointerleave', () => { if (hover === w) { hover = null; caption(); enliven(); wake(); } });
    w.plate.addEventListener('focus', () => {
      if (!w.plate.matches(':focus-visible')) return;
      if (view === 'tray') { rot += wrap(shown.indexOf(w) - rot, shown.length); caption(); wake(); }
      if (view === 'grid') scrollTo({ top: w.grid.y + H / 2 - H * .4, behavior: calm.matches ? 'auto' : 'smooth' });
    });
    w.plate.addEventListener('click', e => { if (view === 'focus' && !dragged) { e.preventDefault(); swap(w); } });
  });

  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && !contact.hidden) return closeContact(true);
    if (e.key === 'Escape' && (view === 'focus' || view === 'about')) location.hash = filter;
    if (contact.hidden && (view === 'tray' || view === 'focus') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
  });
  $$('[data-layout]').forEach(b => b.addEventListener('click', () => { layout = b.dataset.layout; setView(layout); }));
  addEventListener('hashchange', route);
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', () => { measure(); pills(); if (window.grain) window.grain.size(); wake(); });

  /* ---------- Bubbles: light follows the pointer across them, and a press spreads from where it landed ---------- */
  const BUBBLES = '.links a, .filters a, .views button, .copy, .contact li a, .close';
  addEventListener('pointermove', e => {
    const b = e.target.closest && e.target.closest(BUBBLES); if (!b) return;
    const r = b.getBoundingClientRect(); b.style.setProperty('--px', e.clientX - r.left + 'px'); b.style.setProperty('--py', e.clientY - r.top + 'px');
  }, { passive: true });
  addEventListener('pointerdown', e => {
    const b = e.target.closest(BUBBLES); if (!b || calm.matches) return;
    const r = b.getBoundingClientRect(), i = document.createElement('i'), n = Math.max(r.width, r.height) * 2.4;
    i.className = 'splash'; Object.assign(i.style, { width: n + 'px', height: n + 'px', left: e.clientX - r.left - n / 2 + 'px', top: e.clientY - r.top - n / 2 + 'px' });
    b.append(i); i.animate([{ transform: 'scale(0)', opacity: .55 }, { transform: 'scale(1)', opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => i.remove();
  });

  /* ---------- Contact: opens out of whichever button was pressed ---------- */
  const contact = $('.contact'), copy = $('.copy'), state = $('.state');
  let opener = null, copied, closing;
  $$('.contact > *, .contact li').forEach((el, i) => el.style.setProperty('--i', i));
  function openContact(from) {
    const b = from.getBoundingClientRect(), below = b.top < H / 2;
    if (closing) { closing.cancel(); closing = null; }
    contact.hidden = false; opener = from; from.setAttribute('aria-expanded', 'true');
    const w = contact.offsetWidth, h = contact.offsetHeight, x = Math.max(12, Math.min(W - w - 12, below ? b.right - w : b.left));
    const y = Math.max(12, Math.min(innerHeight - h - 12, below ? b.bottom + 12 : b.top - h - 12));
    Object.assign(contact.style, { left: x + 'px', top: y + 'px', transformOrigin: `${b.left + b.width / 2 - x}px ${below ? 0 : h}px` });
    contact.classList.remove('in'); contact.offsetWidth; contact.classList.add('in');
    copy.focus({ preventScroll: true, focusVisible: false });
  }
  function closeContact(refocus) {
    if (contact.hidden || closing) return;
    opener.removeAttribute('aria-expanded'); if (refocus) opener.focus();
    closing = contact.animate([{}, { opacity: 0, transform: 'scale(.94)' }], { duration: calm.matches ? 1 : 170, easing: 'ease-in' });
    closing.onfinish = () => { contact.hidden = true; closing = null; };
  }
  $$('[data-contact]').forEach(a => {
    a.setAttribute('aria-haspopup', 'dialog');
    a.addEventListener('click', e => { e.preventDefault(); contact.hidden || closing ? openContact(a) : closeContact(); });
  });
  addEventListener('pointerdown', e => { if (!contact.hidden && !e.target.closest('.contact, [data-contact]')) closeContact(); }, true);
  addEventListener('focusin', e => { if (!contact.hidden && !e.target.closest('.contact, [data-contact]')) closeContact(); });
  copy.addEventListener('click', async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(copy.dataset.copy); }
    catch { getSelection().selectAllChildren($('.address')); ok = document.execCommand('copy'); if (ok) getSelection().removeAllRanges(); }
    roll(state, ok ? 'Copied' : 'Press ⌘C', 1); clearTimeout(copied);
    copied = setTimeout(() => roll(state, 'Copy', -1), 1800);
  });
  state.replaceChildren(Object.assign(document.createElement('span'), { textContent: 'Copy' }));

  /* ---------- Begin: one closed stack that fans out into the tray ---------- */
  measure();
  works.forEach((w, i) => { w.cur = { ...deckPose(w, i), o: calm.matches ? 1 : 0 }; });
  setFilter('all'); route(); wake();
  if (view === 'about') setTimeout(arrive, 1200); else if (view !== 'focus') arrive();
  if (document.fonts) document.fonts.ready.then(pills);
})();
