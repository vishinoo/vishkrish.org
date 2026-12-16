/* About: the two paintings as loose grains of colour. Grains part around the pointer, a press sends a
   shockwave through them, and swapping paintings makes the same grains travel to their place in the other one.
   Each grain is a point drawn by WebGL and moved here on a spring. */
window.grain = (() => {
  const $ = s => document.querySelector(s), cv = $('.about canvas'), frame = $('.frame'), piece = $('.piece'), button = $('.swap');
  const NAMES = [['Racer', '2023'], ['Belly', '2022']], calm = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = cv.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  let N = 0, n = 0, cell, dpr, side, left, topY, on = false, running = false, last = 0, which = 0, ready = null, pics = [];
  let pos, vel, home, col, goal, size, give, wait, buf = {}, loc = {}, waves = [], clock = 0;
  const hand = { x: -1e4, y: -1e4, vx: 0, vy: 0, in: false };

  const load = () => ready = ready || Promise.all(window.PAINTINGS.map(src => {
    const im = new Image(); im.src = src; return im.decode().then(() => im);
  })).then(p => { pics = p; });

  function colours(im) {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, N, N);
    return g.getImageData(0, 0, N, N).data;
  }
  function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  function setup() {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, `attribute vec2 p; attribute vec3 c; attribute float s; uniform vec2 r; varying vec3 k;
      void main(){ k = c; gl_Position = vec4(p.x / r.x * 2. - 1., 1. - p.y / r.y * 2., 0., 1.); gl_PointSize = s; }`));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, 'precision mediump float; varying vec3 k; void main(){ gl_FragColor = vec4(k, 1.); }'));
    gl.linkProgram(p); gl.useProgram(p);
    for (const a of ['p', 'c', 's']) { loc[a] = gl.getAttribLocation(p, a); buf[a] = gl.createBuffer(); gl.enableVertexAttribArray(loc[a]); }
    loc.r = gl.getUniformLocation(p, 'r');
  }
  const send = (a, data, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf[a]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(loc[a], k, gl.FLOAT, false, 0, 0); };

  function place(data, order) {                       // give every grain a cell and that cell's colour
    for (let i = 0; i < n; i++) {
      const q = order ? order[i] : i, x = q % N, y = (q / N) | 0, j = 1 + (give[i] - 1) * .22;      // a little unevenness, like pigment
      home[i * 2] = left + (x + .5) * cell; home[i * 2 + 1] = topY + (y + .5) * cell;
      for (let k = 0; k < 3; k++) goal[i * 3 + k] = Math.min(1, data[q * 4 + k] / 255 * j);
    }
  }

  function size_() {
    if (!on || !pics.length) return;
    const box = cv.getBoundingClientRect(), f = frame.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(box.width * dpr); cv.height = Math.round(box.height * dpr);
    side = f.width * dpr; N = Math.round(f.width / (f.width < 420 ? 2.9 : 3.9)); n = N * N; cell = side / N;
    left = (f.left - box.left) * dpr; topY = (f.top - box.top) * dpr;
    pos = new Float32Array(n * 2); vel = new Float32Array(n * 2); home = new Float32Array(n * 2);
    col = new Float32Array(n * 3); goal = new Float32Array(n * 3); size = new Float32Array(n); give = new Float32Array(n); wait = new Float32Array(n);
    for (let i = 0; i < n; i++) give[i] = .6 + Math.random() * .8;
    place(colours(pics[which])); col.set(goal); pos.set(home); waves = [];
    if (gl) { gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(loc.r, cv.width, cv.height); }
  }

  function scatter() {                                // a loose cloud, about to come together
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, r = side * Math.sqrt(Math.random()) * .66;
      pos[i * 2] = left + side / 2 + Math.cos(a) * r; pos[i * 2 + 1] = topY + side / 2 + Math.sin(a) * r;
      vel[i * 2] = -Math.sin(a) * r * 2.4; vel[i * 2 + 1] = Math.cos(a) * r * 2.4;
      wait[i] = clock + Math.random() * .22;
    }
  }

  function tick(t) {
    if (!on) { running = false; return; }
    const dt = Math.min(.03, (t - last) / 1000 || .016); last = t; clock += dt;
    const R = side * .13, R2 = R * R, drag = Math.exp(-dt * 12), push = hand.in ? 26000 * dpr : 0;
    hand.vx *= drag; hand.vy *= drag;
    waves = waves.filter(w => (w.r += side * 1.9 * dt) < side * 1.5);
    let busy = waves.length > 0 || hand.in;
    for (let i = 0, a = 0; i < n; i++, a += 2) {
      const x = pos[a], y = pos[a + 1], g = give[i];
      let vx = vel[a], vy = vel[a + 1], hx = home[a] - x, hy = home[a + 1] - y;
      const k = clock < wait[i] ? 0 : 46 * g, f = Math.exp(-dt * (clock < wait[i] ? 2.5 : 8.5));
      vx += hx * k * dt; vy += hy * k * dt;
      if (push) {
        const dx = x - hand.x, dy = y - hand.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) { const d = Math.sqrt(d2) || 1, u = 1 - d / R, e = u * u * push * g * dt / d; vx += dx * e + hand.vx * u * .22 * g; vy += dy * e + hand.vy * u * .22 * g; }
      }
      for (const w of waves) {
        const dx = x - w.x, dy = y - w.y, d = Math.sqrt(dx * dx + dy * dy) || 1, gap = w.r - d;
        if (gap > 0 && gap < side * .09) { const e = 19000 * dpr * g * g * dt * Math.exp(-d / (side * .42)) / d; vx += dx * e - dy * e * .35; vy += dy * e + dx * e * .35; }
      }
      vx *= f; vy *= f;
      vel[a] = vx; vel[a + 1] = vy; pos[a] = x + vx * dt; pos[a + 1] = y + vy * dt;
      const out = Math.min(1, (Math.abs(hx) + Math.abs(hy)) / (cell * 14));
      size[i] = Math.ceil(cell) * (1 - out * .42 * g) + (out < .02 ? .5 : 0);
      if (!busy && (Math.abs(hx) + Math.abs(hy) > .4 || Math.abs(vx) + Math.abs(vy) > 2)) busy = true;
    }
    const m = 1 - Math.exp(-dt * 3.4); for (let i = 0; i < n * 3; i++) col[i] += (goal[i] - col[i]) * m;
    paint(); running = busy; if (busy) requestAnimationFrame(tick);
  }
  function paint() {
    if (!gl) { const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(pics[which], left, topY, side, side); return; }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); send('p', pos, 2); send('c', col, 3); send('s', size, 1); gl.drawArrays(gl.POINTS, 0, n);
  }
  function rest() { pos.set(home); col.set(goal); vel.fill(0); size.fill(Math.ceil(cell) + .5); paint(); }
  function wake() { if (!pics.length || !on || !n) return; if (!gl || calm.matches) return rest(); if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }

  function swap() {
    which = 1 - which;
    piece.textContent = NAMES[which].join(', '); button.textContent = 'Show ' + NAMES[1 - which][0];
    if (!n) return;
    // Dark grains go to dark places and bright ones to bright, so the paint itself seems to move
    const data = colours(pics[which]), lum = new Float32Array(n), want = new Float32Array(n);
    for (let i = 0; i < n; i++) { lum[i] = goal[i * 3] * .5 + goal[i * 3 + 1] * .3 - goal[i * 3 + 2] * .3 + give[i] * .02; want[i] = (data[i * 4] * .5 + data[i * 4 + 1] * .3 - data[i * 4 + 2] * .3) / 255 + Math.random() * .016; }
    const from = Array.from(lum.keys()).sort((a, b) => lum[a] - lum[b]), to = Array.from(want.keys()).sort((a, b) => want[a] - want[b]), order = new Uint32Array(n);
    for (let i = 0; i < n; i++) order[from[i]] = to[i];
    place(data, order);
    for (let i = 0; i < n; i++) { wait[i] = clock + (pos[i * 2 + 1] - topY) / side * .35 + Math.random() * .15; vel[i * 2] += (Math.random() - .5) * 500 * dpr; vel[i * 2 + 1] -= Math.random() * 420 * dpr; }
    wake();
  }

  const about = $('.about');
  const spot = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * dpr, (e.clientY - b.top) * dpr]; };
  about.addEventListener('pointermove', e => {
    if (!n) return; const [x, y] = spot(e);
    if (hand.in) { hand.vx += (x - hand.x) * 6; hand.vy += (y - hand.y) * 6; }
    hand.x = x; hand.y = y; hand.in = !e.target.closest('a, button') && x > left - side * .05 && x < left + side * 1.05 && y > topY - side * .05 && y < topY + side * 1.02; wake();
  });
  const leave = () => { hand.in = false; wake(); };
  about.addEventListener('pointerleave', leave); about.addEventListener('pointercancel', leave);
  about.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });
  about.addEventListener('pointerdown', e => {
    if (!n || e.target.closest('a, button')) return; const [x, y] = spot(e);
    if (x < left || x > left + side || y < topY || y > topY + side) return;
    waves.push({ x, y, r: 0 }); wake();
  });
  button.addEventListener('click', swap);
  if (gl) setup();

  return {
    size() { size_(); wake(); },
    stop() { on = false; hand.in = false; },
    start() { if (on) return; on = true; load().then(() => { if (!on) return; size_(); if (gl && !calm.matches) scatter(); wake(); }); },
  };
})();
