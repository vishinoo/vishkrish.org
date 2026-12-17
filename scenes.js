/* An opened work fills half the screen with its own moving colour, and its parts make an entrance.
   One WebGL canvas paints every backdrop. SCENES says which mood and colours each work has, and
   builds whatever floats over it. Works without an entry get a slow field in their picture's colours. */
window.scene = (() => {
  const root = document.querySelector('.scene'), cv = root.querySelector('canvas'), D = window.SCENE_DATA;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = cv.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  const FLOW = 0, GLOW = 1, CURTAIN = 2, CELLS = 3, RINGS = 4, GLOBE = 5, WOOD = 6, ICE = 7;

  /* ---------- Pieces ---------- */
  const node = (cls, html = '', css = {}) => {
    const e = document.createElement('div'); e.className = cls; e.innerHTML = html;
    for (const k in css) e.style.setProperty(k, css[k]); return e;
  };
  // A cover layer that enters from somewhere (x, y in % of the square, r degrees, s scale) around its own centre
  const layer = (id, n, { x = 0, y = 0, r = 0, s = 1, at = '50% 50%', wait = .2, idle = 'drift', z = n } = {}) => {
    const e = node('piece', `<div class="idle ${idle}"><img src="images/covers/${id}/${n}.webp" alt="" draggable="false"></div>`,
      { '--x': x + 'cqw', '--y': y + 'cqw', '--r': r + 'deg', '--s': s, '--at': at, '--wait': wait + 's', '--z': z });
    return e;
  };
  const mark = (id, wait = .12) => node('piece mark', `<img src="images/covers/${id}/mark.webp" alt="" draggable="false">`, { '--y': '5cqw', '--wait': wait + 's' });
  const box = (cls, html, x, y, w, css) => node('spot ' + cls, html, { left: x + '%', top: y + '%', width: w + '%', ...css });

  // A piece of a project's own screenshot, popped out on its own: source box in pixels, then where it lands
  const snip = (src, [sx, sy, sw, sh], x, y, w, r, css, idle = 'drift') => box('snip', `<div class="idle ${idle}"><u style="aspect-ratio:${sw}/${sh};background:url(images/cards/${src}.jpg) ${sx / (1200 - sw) * 100}% ${sy / (750 - sh) * 100}%/${120000 / sw}%"></u></div>`, x, y, w, { rotate: r + 'deg', ...css });

  // Noctus's agents, drawn the way its own site draws them
  const SHAPE = { 0: [368, 288], 1: [320, 336], 3: [320, 320], 5: [312, 332], 7: [336, 312], 9: [272, 376], 11: [304, 332] };
  const FACE = { 0: [308, 180], 1: [320, 220], 2: [332, 196], 4: [324, 192], 7: [344, 144], 9: [348, 184], 11: [256, 256] };
  function agent(s, f, colour, x, y, w, idle, wait) {
    const [sw, sh] = SHAPE[s], k = Math.min(92 / sw, 70 / sh), bw = sw * k, bh = sh * k, by = 98 - bh;
    const [a, b] = FACE[f], fw = a === b ? 40 : 58, fh = fw * b / a;
    return box('agent', `<div class="${idle}"><svg viewBox="0 0 100 100" style="color:${colour}"><use href="#s${s}" x="${(100 - bw) / 2}" y="${by}" width="${bw}" height="${bh}"/><g class="look"><use href="#f${f}" x="${(100 - fw) / 2}" y="${Math.max(1, by - fh * .38)}" width="${fw}" height="${fh}"/></g></svg></div>`,
      x, y, w, { '--x': 50 - x - w / 2 + 'cqw', '--y': 36 - y - w / 2 + 'cqw', '--wait': wait + 's' });
  }
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const film = src => `<video src="${src}.mp4" poster="${src}.jpg" muted loop playsinline preload="auto"></video>`;

  // Oddity covers two leagues: a hardwood half court and a sheet of ice
  const COURT = {
    nba: { mood: WOOD, c: ['#140a05', '#8a4a1c', '#d98a45', '#8f3d12'], speed: 1, warp: 1 },
    nhl: { mood: ICE, c: ['#081a2c', '#2b6b96', '#b9e0f0', '#1d4fa0'], speed: 1, warp: 1 },
  };
  const FLOOR = {
    nba: `<svg viewBox="0 0 500 560" preserveAspectRatio="xMidYMid slice"><g><path d="M0 4H500M170 4V194H330V4M190 4V194M310 4V194"/><circle cx="250" cy="194" r="60"/><path d="M30 4V144A238 238 0 0 0 470 144V4M220 44H280M210 56a40 40 0 0 0 80 0"/><path d="M0 474H500M190 474a60 60 0 0 1 120 0"/></g><circle class="rim" cx="250" cy="56" r="9"/></svg>`,
    nhl: `<svg viewBox="0 0 500 560" preserveAspectRatio="xMidYMid slice"><g class="red"><path d="M0 52H500"/><circle cx="120" cy="180" r="76"/><circle cx="380" cy="180" r="76"/><path d="M60 504H440" stroke-dasharray=".02 .02"/><circle cx="250" cy="560" r="80"/></g><g class="blue"><path d="M0 372H500" style="stroke-width:13"/><path d="M212 52a38 38 0 0 0 76 0"/></g><circle class="dot" cx="120" cy="180" r="6"/><circle class="dot" cx="380" cy="180" r="6"/></svg>`,
  };
  const floor = l => { const e = node('floor ' + l, FLOOR[l]); e.querySelectorAll('g path, g circle').forEach((p, i) => { p.setAttribute('pathLength', 1); p.style.setProperty('--i', i); }); return e; };
  const league = l => [floor(l), ...(l === 'nba'
    ? [layer('oddity', 1, { x: -100, r: -8, at: '32% 50%', z: 2 }), layer('oddity', 2, { x: 100, r: 8, at: '68% 77%', wait: .3, z: 3 }),
      box('ball', '<div><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="#e0742c"/><path d="M2 50H98M50 2V98M17 15C42 34 42 66 17 85M83 15C58 34 58 66 83 85" fill="none" stroke="#3a1606" stroke-width="3.4"/></svg></div><u></u>', 6, 78, 17, { '--wait': '.6s', '--y': '-120cqw', '--z': 5 })]
    : [1, 2].map(i => box('score-card', `<div class="idle drift"><img src="images/covers/oddity/nhl-${i}.webp" alt=""></div>`, i === 1 ? 6.7 : 42.5, i === 1 ? 35 : 61.7, 50.8, { '--x': i === 1 ? '-100cqw' : '100cqw', '--wait': .1 + i * .1 + 's', '--z': i + 1 }))
      .concat(box('puck', '<i></i>', 0, 92, 100, { '--wait': '.5s', '--z': 1 })))];

  let timers = [];
  const every = (ms, f) => { if (!calm.matches) timers.push(setInterval(f, ms)); };
  const after = (ms, f) => timers.push(setTimeout(f, calm.matches ? 0 : ms));
  function count(el, to, ms, wait, show) {
    if (calm.matches) return el.textContent = show(to);
    el.textContent = show(0);
    after(wait, () => { const t0 = performance.now(), go = t => { if (!el.isConnected) return; const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 4; el.textContent = show(to * e); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); });
  }

  /* ---------- Each project: mood, four colours (deep, middle, light, accent), speed, fold, and its entrance ---------- */
  const SCENES = {
    grove: { mood: FLOW, c: ['#04161f', '#17697b', '#69b9ba', '#b98f45'], speed: 1.25, warp: 1.6, build: () => {
      const rings = box('ripples', '<i></i><i></i><i></i>', 72.9, 75.6, 0, { '--wait': '1.1s' });
      after(1100, () => { level = 1; }); every(3600, () => { level = 1; });          // the field answers each press of the ring
      return [mark('grove'), layer('grove', 1, { x: -90, y: 10, r: -38, s: .8, at: '47% 65%', idle: 'hang', wait: .18 }), rings,
        layer('grove', 2, { x: 60, y: -70, r: 300, s: .5, at: '73% 76%', idle: 'hang-back', wait: .42, z: 4 })];
    } },
    noctus: { mood: GLOW, c: ['#0a43c4', '#2f6fe0', '#ccd4e6', '#7fa6f2'], speed: 1.2, warp: 1, build: () => [
      mark('noctus', .5),
      agent(1, 0, '#ff6b4a', -8, 2, 33, 'bob', .55), agent(0, 4, '#ffc23d', 75, 0, 32, 'sway', .63), agent(9, 1, '#22c49a', -9, 42, 31, 'sway', .71),
      agent(7, 7, '#a07bff', -3, 79, 27, 'bob', .87), agent(5, 2, '#0e0f13', 77, 75, 29, 'sway', .95), agent(11, 9, '#ffffff', 27, -3, 21, 'bob', 1.03),
      layer('noctus', 1, { r: -260, s: 0, at: '50% 37%', idle: 'turn', wait: .12, z: 3 }), layer('noctus', 2, { x: -32, y: -20, s: 0, at: '82% 58%', idle: 'hop', wait: .79, z: 4 })] },
    'noctus-v1': { mood: GLOW, c: ['#4b36a8', '#241a52', '#0a0a14', '#8a2f78'], speed: .9, warp: 1, build: () => [mark('noctus-v1'),
      ...[[[22, 199, 283, 206], -5, 40, -6], [[902, 199, 283, 206], 54, 36, 5], [[609, 416, 283, 205], 50, 72, -4], [[902, 416, 283, 205], 0, 77, 4]].map(([at, x, y, r], i) =>       // hired from the marketplace
        snip('noctus-v1', at, x, y, 49, r, { '--x': (25 - x) * 1.1 + 'cqw', '--y': 12 - y + 'cqw', '--r': (i % 2 ? 50 : -50) + 'deg', '--s': 0, '--wait': .3 + i * .12 + 's', '--z': i + 1 }, i % 2 ? 'hang' : 'hang-back'))] },
    'noctus-v2': { mood: GLOW, c: ['#12809b', '#0b3d50', '#050d12', '#1b4fb0'], speed: .9, warp: 1, build: () => [mark('noctus-v2'),       // a goal, and the app assembling itself around it
      snip('noctus-v2', [16, 176, 830, 469], -3, 40, 94, 0, { '--y': '70cqw', '--wait': '.2s', '--z': 1 }), snip('noctus-v2', [884, 73, 296, 364], 70, 43, 34, 0, { '--x': '60cqw', '--wait': '.55s', '--z': 3 }),
      snip('noctus-v2', [501, 399, 324, 186], 48, 77, 54, 0, { '--s': 0, '--y': '-12cqw', '--wait': '.8s', '--z': 4 }), snip('noctus-v2', [17, 660, 828, 84], -6, 88, 50, 0, { '--x': '-70cqw', '--wait': '.68s', '--z': 3 })] },
    tickr: { mood: CURTAIN, c: ['#020403', '#0d6b44', '#5ac88e', '#083524'], speed: 1, warp: 1, build: () => [
      box('chart', '<svg viewBox="0 0 400 200" preserveAspectRatio="none"><path pathLength="1" d="M0 172 28 160 52 168 84 138 108 146 140 112 164 126 196 92 222 104 250 70 276 84 308 48 336 60 366 24 400 8"/></svg>', -12, 22, 124),
      mark('tickr'), layer('tickr', 1, { x: 24, r: 14, s: .8, at: '25% 66%', wait: .5 }), layer('tickr', 2, { x: -24, r: -14, s: .8, at: '71% 66%', wait: .5 }),
      layer('tickr', 3, { y: 90, s: .9, at: '48% 62%', wait: .16 })] },
    // Two analysts race the same sheet. First correct formula wins, then the next rival sits down
    modelcraft: { mood: CELLS, c: ['#f7f3e8', '#efe7d2', '#f2b632', '#d8cfb2'], speed: 1, warp: 1, light: true, build: () => {
      const foes = ['founder', 'oldmoney', 'research', 'banker', 'credit', 'fx', 'valuation', 'pe', 'fund'], text = '=NPV(B2,C4:G4)';
      const seat = (cls, x, wait) => box('seat ' + cls, '<i></i>', x, 0, 47, { '--wait': wait + 's', '--z': 3, top: 'auto', bottom: 0 });
      const you = seat('you', 2, .35), foe = seat('foe', 51, .5), f = box('pixel', '<span></span><i></i>', 14, 0, 72, { '--wait': '.65s', '--z': 4, top: 'auto', bottom: '39cqw' });
      const t = f.firstChild, face = (e, n) => e.firstChild.style.backgroundPositionX = n * 100 / 3 + '%', sit = k => foe.firstChild.style.backgroundImage = `url(images/modelcraft/${foes[k % 9]}.png)`;
      you.firstChild.style.backgroundImage = 'url(images/modelcraft/you.png)'; sit(0); ['you', ...foes].forEach(n => { new Image().src = `images/modelcraft/${n}.png`; });
      let n = 0, k = 0; t.textContent = calm.matches ? text : '';
      after(1100, () => every(110, () => {
        n = (n + 1) % 40; if (!n) sit(++k);
        const won = n >= 20; t.textContent = won ? 'You win' : text.slice(0, n); f.classList.toggle('done', won);
        face(you, won ? 2 : 0); face(foe, won ? 3 : n > 9 ? 1 : 0);
      }));
      return [mark('modelcraft'), you, foe, box('desk', '', -100, 100, 300, { '--wait': '.2s', '--z': 5 }), f];
    } },
    miseo: { mood: FLOW, c: ['#1d0f0a', '#9a4a22', '#f3cf9c', '#c98a2b'], speed: 1.2, warp: 1.9, build: () => [
      box('cookery', film('videos/miseo-grill'), 0, 0, 0),
      ...[['pizza', 'Slice lift', 0, 13, -8], ['sauce', 'From-scratch sauce', 33.5, 3, 1], ['burger', 'Perfect burger', 67, 14, 8]].map(([v, t, x, y, r], i) =>
        box('clip', `<div>${film('videos/miseo-' + v)}<em>${t}</em><b></b></div>`, x, y, 33, { '--r': r * 5 + 'deg', rotate: r + 'deg', '--y': '90cqw', '--wait': .2 + i * .11 + 's', '--i': i, '--z': i === 1 ? 3 : 2 })),
      mark('miseo', .4), layer('miseo', 1, { s: 0, r: -90, at: '15% 84%', wait: .55, idle: 'hop' })] },
    quantai: { mood: FLOW, light: true, c: ['#b9ae99', '#dcd5c6', '#fbf9f4', '#c9b27c'], speed: .7, warp: 1.5, build: () => {
      const s = box('score', `<b>0</b>${[['Momentum', 48, '#3d5070'], ['Quality', 56, '#6b3f86'], ['Value', 49, '#8a6524'], ['Risk', 55, '#3f7a58']].map(([n, v, c], i) => `<p><span>${n}</span><i style="--v:${v}%;--c:${c};--i:${i}"></i><em>${v}</em></p>`).join('')}`, 50, 73, 46, { '--x': '40cqw', '--y': '30cqw', '--wait': '.5s', '--z': 4 });
      count(s.firstChild, 52, 1500, 800, v => Math.round(v));
      return [mark('quantai'), layer('quantai', 1, { y: 75, s: .9, at: '50% 64%' }), s];
    } },
    // The bear and a friend in front of the day's sums, which write themselves out in crayon and then change
    kippo: { mood: FLOW, light: true, c: ['#f8efd6', '#eef5dd', '#fffdf6', '#a6dfa2'], speed: .7, warp: 1.5, build: () => {
      const pal = (n, x, y, w, i) => box('pal', `<div class="idle"><img src="images/kippo/${n}.webp" alt="" draggable="false">${n === 'bear' ? '<img class="smile" src="images/kippo/bear-smile.webp" alt="" draggable="false">' : ''}</div>`, x, y, w, { '--y': '40cqw', '--s': .2, '--wait': .2 + i * .16 + 's', '--i': i * 3, '--z': 5 - i });
      const bear = pal('bear', 5, 41, 62, 0), friend = pal('yellow', 63, 53, 31, 1);
      every(3600, () => { bear.classList.add('glad'); timers.push(setTimeout(() => bear.classList.remove('glad'), 900)); });
      const sums = [['2 + 2 = 4', '5 + 8 = 13', '6 + 9 = 15'], ['7 \u00d7 8 = 56', '9 \u00d7 6 = 54', '4 \u00d7 12 = 48'], ['\u00bd + \u00bc = \u00be', '\u00be \u2212 \u00bd = \u00bc', '\u2153 + \u2153 = \u2154'], ['12 \u00f7 3 = 4', '45 \u00f7 9 = 5', '36 \u00f7 6 = 6'], ['10 \u2212 4 = 6', '20 \u2212 7 = 13', '15 \u2212 8 = 7'], ['a\u00b2 + b\u00b2 = c\u00b2', '3\u00b2 + 4\u00b2 = 5\u00b2', 'area = l \u00d7 w'], ['3, 6, 9, 12', '2, 4, 8, 16', '1, 1, 2, 3, 5'], ['\u25b3 + \u25a1 = 7', '\u25cb \u00d7 2 = 10', '5 + \u25a1 = 9']];
      const spots = [[-3, -8, 8.5, -7, '#3b8fe0'], [58, -10, 8, 6, '#ee7fc8'], [68, 33, 7.5, 8, '#f0863a'], [-7, 33, 7, -5, '#8f83dc'], [-4, 94, 8.5, 5, '#ff6f69'], [54, 101, 8.5, -5, '#35b34a'], [42, 91, 6, 4, '#2fb3ae'], [12, 106, 6.5, -4, '#e0a515']];
      return [...spots.map(([x, y, size, turn, c], i) => {
        const e = box(y < 0 ? 'sum high' : 'sum', '<b></b>', x, y, 0, { '--size': size + 'cqw', '--turn': turn + 'deg', '--c': c, '--i': i }), t = e.firstChild; let k = 0; t.textContent = sums[i][0];
        after(5200 + i * 650, () => { const next = () => { t.classList.add('rub'); timers.push(setTimeout(() => { t.textContent = sums[i][++k % 3]; t.classList.remove('rub'); t.style.animation = 'none'; t.offsetWidth; t.style.animation = ''; }, 420)); }; if (!calm.matches) next(); every(7800, next); });
        return e;
      }), mark('kippo'), bear, friend];
    } },
    joblin: { mood: GLOW, c: ['#5b8cff', '#2b5fe8', '#1239a8', '#39c0e0'], speed: 1.3, warp: 1, build: () => [
      ...times(9, i => box('sheet', '<i></i><i></i><i></i><i></i>', (i * 37) % 100 - 5, 104, 11 + i % 3 * 3, { '--i': i, '--tilt': (i * 53 % 50 - 25) + 'deg' })),
      mark('joblin'), layer('joblin', 1, { y: 85, s: .9, at: '50% 90%', idle: 'wave', wait: .22 })] },
    'panoptes-ems': { mood: RINGS, c: ['#040506', '#3a0f10', '#e5544f', '#7a1d1b'], speed: 1, warp: 1, sweep: 1, build: () => [
      mark('panoptes-ems'), layer('panoptes-ems', 1, { x: -100, at: '48% 58%' }), box('ping', '<i></i><i></i>', 48.3, 58, 0, { '--wait': '.9s', '--z': 2 }), layer('panoptes-ems', 2, { x: 80, y: 30, at: '68% 78%', wait: .42, z: 3 })] },
    'open-lbo-dcf-studio': { mood: CELLS, c: ['#2a21a0', '#4a3fd6', '#b7b0ff', '#8a5cf0'], speed: .8, warp: 1, build: () => {
      const yrs = [3, 4, 5, 6], xs = [1.5, 2, 2.5, 3, 3.5], irr = (m, n) => (m ** (1 / n) - 1) * 100;
      const t = box('heat', '<span></span>' + yrs.map(n => `<span>Yr ${n}</span>`).join('') + xs.map((m, r) => `<span>${m.toFixed(1)}x</span>` + yrs.map((n, c) => { const v = irr(m, n), hit = m === 3 && n === 5; return `<b class="${hit ? 'hit' : ''}" style="--o:${Math.min(.34, v / 150).toFixed(2)};--i:${r + c}">${v.toFixed(1)}</b>`; }).join('')).join(''), 8.3, 40, 83.4, { '--y': '70cqw' });
      const b = box('irr', 'IRR<strong></strong>', 65, 21.5, 28, { '--s': 0, '--wait': '.8s', '--z': 4 });
      count(b.lastChild, irr(3, 5), 1400, 900, v => v.toFixed(1) + '%');
      return [mark('open-lbo-dcf-studio'), t, b];
    } },
    nook: { mood: FLOW, c: ['#27363f', '#465d68', '#7f9a85', '#587a68'], speed: .6, warp: 1.3, build: () => [
      mark('nook'), layer('nook', 1, { y: -90, r: -14, at: '36% 70%', idle: 'hang' }), layer('nook', 2, { y: -70, r: 16, at: '70% 41%', wait: .36, idle: 'hang-back' }), layer('nook', 3, { y: -100, r: 50, at: '76% 72%', wait: .5, idle: 'hang' }),
      ...times(3, i => box('zed', 'z', 90 + i * 2, 60, 6, { '--i': i, '--z': 6 }))] },
    rally: { mood: FLOW, c: ['#1a2a20', '#35503f', '#8da38f', '#a0733c'], speed: .8, warp: 1.5, build: () => {
      const r = box('room', '<em>The Late Library</em><strong>18:42</strong><i><u></u></i><small>5 studying</small>', 9, 34, 82, { '--y': '75cqw', '--wait': '.18s' });
      let left = 18 * 60 + 42; const bar = r.querySelector('u'), draw = () => { r.querySelector('strong').textContent = `${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`; bar.style.width = 100 - left / 2700 * 100 + '%'; };
      draw(); every(1000, () => { left = left ? left - 1 : 2700; draw(); });
      const m = node('piece wordmark', 'Rally', { '--y': '8cqw', '--wait': '.1s' });
      return [m, r, layer('rally', 2, { s: 0, r: -20, at: '78% 32%', wait: .75, idle: 'hop', z: 4 })];
    } },
    bloom: { mood: GLOBE, c: ['#000000', '#16305e', '#9cc4ff', '#2d62b0'], speed: 1, warp: 1, build: () => [mark('bloom', .3)] },
    oddity: { ...COURT.nba, build: () => [mark('oddity'), ...league('nba')], knob: true },
    'poker-bot': { mood: RINGS, c: ['#05261a', '#17694a', '#6fe3a5', '#0f4d36'], speed: .6, warp: 1, build: () => [
      ...times(38, i => box('suit', ['\u2660', '\u2665', '\u2663', '\u2666'][i % 4] + '\uFE0E', (i * 47 + i * i * 3) % 124 - 14, -62, 0, { '--i': i, '--size': 6 + (i * 7) % 13 + 'cqw', '--turn': (i % 2 ? 1 : -1) * (120 + i * 31 % 200) + 'deg', '--c': i % 4 % 2 ? '#ff5a5f' : '#03150e' })),
      mark('poker-bot'), layer('poker-bot', 1, { x: 90, y: -80, r: 340, at: '38% 51%', wait: .2 }), layer('poker-bot', 2, { x: 80, y: -90, r: 420, at: '63% 52%', wait: .42 }), layer('poker-bot', 3, { y: 45, at: '50% 81%', wait: .66 })] },
  };

  /* ---------- Backdrop shader. FLOW is the field from the Grove app, colour for colour ---------- */
  const FRAG = `precision highp float;
uniform vec2 uMid,uBox,uHand;uniform float uT,uLevel,uMix,uDir,uGrain;uniform vec3 uPoke;uniform vec3 A[4],B[4];uniform vec4 uA,uB;uniform sampler2D uMap;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*noise(p);p=m*p;a*=.5;}return v;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec3 flow(vec2 uv,float t,vec3 a,vec3 b,vec3 c,vec3 d,float w){
 vec2 p=rot(.5)*uv;p=vec2(p.x*.38+t*.1,p.y*1.5)*1.6;
 vec2 q=vec2(fbm(p*1.1+vec2(0.,t*.12)),fbm(p*1.1+vec2(5.2,1.3)-t*.10));
 vec2 r=vec2(fbm(p+w*q+vec2(1.7,9.2)+t*.15),fbm(p+w*q+vec2(8.3,2.8)-t*.13));
 float f=fbm(p+w*r);vec3 o=mix(a,b,smoothstep(.18,.62,f));o=mix(o,d,smoothstep(.35,.75,r.y)*.7);o=mix(o,c,smoothstep(.45,.95,length(q))*.9);
 return o*(1.-.32*dot(uv,uv));}
vec3 glow(vec2 uv,float t,vec3 a,vec3 b,vec3 c,vec3 d){
 vec2 w=uv+.34*(vec2(fbm(uv*1.4+t*.16),fbm(uv*1.4+7.-t*.13))-.5);
 float e=length(w-vec2(-.06+.16*sin(t*.42),.08+.13*cos(t*.35))),g=length(w-vec2(.55*cos(t*.27+.6),.6*sin(t*.31+.9)));
 vec3 o=mix(a,b,smoothstep(.12,.5,e));o=mix(o,c,smoothstep(.42,1.02,e));return mix(o,d,.75*(1.-smoothstep(0.,.62,g)));}
vec3 curtain(vec2 uv,float t,vec3 a,vec3 b,vec3 c,vec3 d){
 float x=uv.x*1.5+.5*fbm(vec2(uv.x*1.6+t*.12,uv.y*.5+t*.1)),k=noise(vec2(x*5.+t*.35,t*.22))*.65+noise(vec2(x*13.-t*.3,3.+t*.3))*.35;
 float h=smoothstep(.62,-.62,uv.y-.75*(k-.5));vec3 o=mix(a,d,h);o=mix(o,b,smoothstep(.3,.8,k)*h);return o+c*pow(k,3.5)*h*h*.95;}
vec3 cells(vec2 uv,float t,vec3 a,vec3 b,vec3 c,vec3 d){
 vec2 g=rot(-.1)*uv*vec2(4.6,9.)+vec2(t*.16,t*.07),i=floor(g),f=abs(fract(g)-.5);float s=hash(i),on=pow(max(0.,sin(t*.9+s*40.)),14.)*step(.62,s);
 vec3 o=mix(a,b,smoothstep(.2,.75,fbm(uv*1.5+t*.12)));o=mix(o,d,.5*smoothstep(.5,.85,fbm(uv*1.2-t*.1+4.)));
 o=mix(o,c,on*.34);return o+vec3(.09)*max(smoothstep(.485,.5,f.x),smoothstep(.47,.5,f.y));}
vec3 rings(vec2 uv,float t,vec3 a,vec3 b,vec3 c,vec3 d,float sweep){
 float r=length(uv+.05*vec2(sin(t*.5),cos(t*.4))),w=r+.16*(fbm(uv*2.2+t*.15)-.5);vec3 o=mix(b,a,smoothstep(.05,.8,w));
 o=mix(o,d,.6*smoothstep(.55,1.,fbm(uv*1.6-t*.14)+.2));float l=abs(fract(r*4.2-t*.22)-.5);o+=c*smoothstep(.47,.5,l)*.2*smoothstep(1.2,.2,r);
 float k=fract(-atan(uv.y,uv.x)/6.2832-t*.13);return o+c*pow(k,7.)*.42*sweep*smoothstep(1.3,0.,r);}
vec3 globe(vec2 uv,float t,vec3 b,vec3 c,vec3 d){
 vec2 p=(uv-vec2(0.,-.5))/.62;float r=dot(p,p);vec2 s=uv*46.;float n=hash(floor(s));
 vec3 o=vec3(step(.965,n)*smoothstep(.32,.0,length(fract(s)-.5))*(.35+.5*sin(t*1.5+n*90.)));
 o+=b*.9*smoothstep(.75,.0,length(uv-vec2(0.,-.5))-.25)+d*pow(max(0.,1.-abs(sqrt(r)-1.)*3.2),3.)*.9;
 if(r<1.){float z=sqrt(1.-r),la=.5,y=p.y*cos(la)+z*sin(la),zz=z*cos(la)-p.y*sin(la);
  vec2 m=vec2(atan(p.x,zz)/6.2832+.27+t*.018,acos(clamp(y,-1.,1.))/3.14159);
  vec3 e=texture2D(uMap,m,-8.).rgb*1.7;float rim=pow(1.-z,3.);o=mix(o,e*(.35+.8*z)+rim*c*.8,smoothstep(1.,.985,r));}
 return o;}
vec3 wood(vec2 uv,float t,vec3 a,vec3 b,vec3 c){
 float x=uv.x*11.,i=floor(x),f=fract(x),y=uv.y*1.7+hash(vec2(i,3.))*5.,h=hash(vec2(i,floor(y))),g=noise(vec2(uv.x*120.,uv.y*5.+h*40.));
 vec3 o=mix(b,c,h*.5+g*.32);o*=1.-.4*smoothstep(.045,0.,min(f,1.-f))-.35*smoothstep(.02,0.,min(fract(y),1.-fract(y)));
 vec2 l=uv-vec2(.2*sin(t*.35),-.1+.12*cos(t*.28));return mix(a,o,.22+.85*exp(-2.1*dot(l,l)));}
vec3 ice(vec2 uv,float t,vec3 a,vec3 b,vec3 c){
 vec2 l=uv-vec2(.2*sin(t*.3),-.14+.1*cos(t*.26));float p=exp(-1.9*dot(l,l));vec3 o=mix(a,mix(b,c,smoothstep(.35,.95,p+.4*(fbm(uv*3.+t*.05)-.5))),.25+.8*p);
 for(int i=0;i<3;i++){float k=float(i);vec2 q=rot(k*1.1+.4)*uv*vec2(2.2,75.)+k*9.;o+=c*.16*smoothstep(.035,0.,abs(noise(q)-.5))*noise(q*.4)*p;}return o;}
vec3 pick(vec4 m,vec2 uv,vec3 a,vec3 b,vec3 c,vec3 d){float t=uT*m.y+40.;
 if(m.x<.5)return flow(uv,t,a,b,c,d,m.z);if(m.x<1.5)return glow(uv,t,a,b,c,d);if(m.x<2.5)return curtain(uv,t,a,b,c,d);
 if(m.x<3.5)return cells(uv,t,a,b,c,d);if(m.x<4.5)return rings(uv,t,a,b,c,d,m.w);if(m.x>6.5)return ice(uv,t,a,b,c);if(m.x>5.5)return wood(uv,t,a,b,c);return globe(uv,t,b,c,d);}
void main(){vec2 uv=(gl_FragCoord.xy-uMid)/min(uBox.x,uBox.y);
 vec2 k=uv-uPoke.xy;float l=max(length(k),.001),ag=uPoke.z;vec2 push=k/l*.05*sin(26.*l-ag*13.)*exp(-7.*abs(l-ag*.75))*exp(-ag*1.5);
 vec2 h=uv-uHand;vec2 v=uv+push+h*.1*exp(-7.*dot(h,h));
 vec3 o;if(uMix>=1.)o=pick(uA,v,A[0],A[1],A[2],A[3]);else{
  float x=(gl_FragCoord.x-uMid.x)/uBox.x*uDir+.5,e=uMix*1.5-.25+.13*sin(uv.y*3.5+uT*1.5)+.22*(noise(uv*3.+uT*.6)-.5),m=smoothstep(e,e-.14,1.-x);
  o=m>.999?pick(uA,v,A[0],A[1],A[2],A[3]):m<.001?pick(uB,v,B[0],B[1],B[2],B[3]):mix(pick(uB,v,B[0],B[1],B[2],B[3]),pick(uA,v,A[0],A[1],A[2],A[3]),m);}
 o+=A[2]*.16*uLevel+A[2]*.5*exp(-9.*abs(l-ag*.75))*exp(-ag*2.6)*step(.0001,ag);
 gl_FragColor=vec4(clamp(o+(hash(gl_FragCoord.xy+fract(uGrain)*61.)-.5)*.035,0.,1.),1.);}`;

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  let U = {}, now = null, was = null, on = false, running = false, photo = null, level = 0, mixAt = -9, dir = 1, start = performance.now(), poked = null, hx = 9, hy = 9, box_, dpr, propsEl = null, W, H, small, ended;
  if (gl) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'p'), 2, gl.FLOAT, false, 0, 0);
    for (const n of ['uMid', 'uBox', 'uHand', 'uT', 'uLevel', 'uMix', 'uDir', 'uGrain', 'uPoke', 'A', 'B', 'uA', 'uB']) U[n] = gl.getUniformLocation(p, n);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
    const im = new Image(); im.onload = () => {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (on) tick(performance.now(), true);
    }; im.src = D.earth;
  }

  function size() {
    W = document.documentElement.clientWidth; H = innerHeight; small = W <= 800;
    box_ = small ? { w: W, h: Math.round(H * .46) } : { w: Math.round(W / 2), h: H };
    root.style.setProperty('--side', Math.min(box_.w * (small ? .8 : .86), box_.h * (small ? .8 : .8)) + 'px');
    root.style.setProperty('--w', box_.w + 'px'); root.style.setProperty('--h', box_.h + 'px');
    res();
  }
  function res() {                                   // soft fields can be drawn small; the globe has detail worth keeping
    if (!now) return; dpr = now.mood === GLOBE || (was && was.mood === GLOBE && mixing()) ? Math.min(1.5, devicePixelRatio || 1) : now.mood >= CELLS ? 1 : .6;
    const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; if (gl) gl.viewport(0, 0, w, h); }
  }
  const mixing = () => performance.now() - mixAt < 1100;

  function tick(t, once) {
    if (!on) { running = false; return; }
    if (!mixing() && was) { was = null; res(); }
    level *= .965;
    if (gl) {
      const s = (t - start) / 1000, k = was ? (t - mixAt) / 1100 : 1, flat = n => new Float32Array(n.c.flatMap(rgb));
      gl.uniform2f(U.uMid, box_.w / 2 * dpr, (H - box_.h / 2) * dpr); gl.uniform2f(U.uBox, box_.w * dpr, box_.h * dpr);
      gl.uniform2f(U.uHand, hx, hy); gl.uniform1f(U.uT, calm.matches ? 0 : s); gl.uniform1f(U.uGrain, calm.matches ? 0 : s); gl.uniform1f(U.uLevel, level);
      gl.uniform1f(U.uMix, was ? k * k * (3 - 2 * k) : 1); gl.uniform1f(U.uDir, dir);
      const a = poked ? (t - poked.t) / 1000 : 0; if (a > 4) poked = null;
      gl.uniform3f(U.uPoke, poked ? poked.x : 0, poked ? poked.y : 0, poked ? Math.max(.001, a) : 0);
      const b = was || now; now.flat = now.flat || flat(now); b.flat = b.flat || flat(b);
      gl.uniform3fv(U.A, now.flat); gl.uniform3fv(U.B, b.flat);
      gl.uniform4f(U.uA, now.mood, now.speed, now.warp, now.sweep || 0); gl.uniform4f(U.uB, b.mood, b.speed, b.warp, b.sweep || 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (calm.matches || once === true) { running = false; if (once === true && !calm.matches) run(); return; }
    requestAnimationFrame(tick);
  }
  function run() { if (!running) { running = true; requestAnimationFrame(tick); } }

  // Buttons take the project's colours, deepened until white text reads on them
  function deepen(h) {
    let c = rgb(h); const lin = v => v <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, lum = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
    while (lum(c) > .16) c = c.map(v => v * .94); return `rgb(${c.map(v => Math.round(v * 255)).join(' ')})`;
  }

  const dim = h => '#' + rgb(h).map(v => Math.round(v * 150).toString(16).padStart(2, '0')).join('');

  function dress(el) {                               // set the scene for a work without moving the curtain
    const s = SCENES[el.dataset.id] || { mood: FLOW, c: el.dataset.palette.split(' ').map((h, i) => i === 2 ? dim(h) : h), speed: .9, warp: 1.5 };
    now = s; const [a, b, , d] = s.c, st = document.body.style;
    st.setProperty('--a', deepen(b)); st.setProperty('--b', deepen(d)); st.setProperty('--c', deepen(a));
    document.body.dataset.tone = s.light ? 'light' : 'dark';
    root.style.backgroundImage = `linear-gradient(120deg, ${s.c[0]}, ${s.c[1]})`;
    timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers = []; level = 0;
    if (s.light === undefined && 'light' in el.dataset) document.body.dataset.tone = 'light';
    const p = node('props'); if (s.build) p.append(...s.build());
    p.style.setProperty('--dir', dir); root.append(p); propsEl = p;
    if (el.dataset.photo) {                          // essays and paintings: the picture itself takes the whole side
      const c = el.dataset.clip; photo = node('photo', c ? film(c) : `<img src="${el.dataset.photo}" alt="">`, { '--at': el.dataset.at });
      photo.classList.toggle('film', !!c); root.insertBefore(photo, p);
    }
    if (!calm.matches) root.querySelectorAll('video').forEach(v => { v.muted = true; v.play().catch(() => {}); });
    knob.hidden = !s.knob; if (s.knob) pickLeague('nba', true);
  }
  function wipe(e, d, out) {                         // pictures are drawn across like a curtain
    const gone = d > 0 ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)', before = d > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)';
    return e.animate(out ? [{ clipPath: 'inset(0)' }, { clipPath: gone }] : [{ clipPath: before }, { clipPath: 'inset(0)' }], { duration: 800, easing: 'cubic-bezier(.72,0,.12,1)', fill: 'both' });
  }
  function strike(d) {                               // clear the old props away
    const p = propsEl, f = photo; propsEl = photo = null;
    if (f) { if (calm.matches) f.remove(); else if (d) wipe(f, d, true).onfinish = () => f.remove(); else setTimeout(() => f.remove(), 640); }
    if (!p) return;
    if (calm.matches) return p.remove();
    p.animate([{}, { opacity: 0, transform: `translate(${-14 * d}%, 0) scale(.94)` }], { duration: 300, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' }).onfinish = () => p.remove();
  }

  /* Oddity's league switch sits over the court, outside the decorative layer so it can be reached by keyboard */
  const knob = document.createElement('div');
  knob.className = 'knob'; knob.hidden = true; knob.setAttribute('role', 'group'); knob.setAttribute('aria-label', 'League');
  knob.innerHTML = '<i></i><button type="button" data-league="nba">NBA</button><button type="button" data-league="nhl">NHL</button>';
  root.after(knob);
  function pickLeague(l, quiet) {
    if (knob.dataset.on === l && !quiet) return;
    knob.dataset.on = l; knob.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.league === l));
    if (quiet) return;
    const p = propsEl, old = [...p.children].filter(e => !e.classList.contains('mark')), d = l === 'nhl' ? 1 : -1;
    old.forEach(e => { if (calm.matches) return e.remove(); e.animate([{}, { opacity: 0, translate: `${-30 * d}cqw 0` }], { duration: 320, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' }).onfinish = () => e.remove(); });
    p.append(...league(l));
    dir = d; was = calm.matches ? null : now; mixAt = performance.now(); now = COURT[l]; res(); run();
    const st = document.body.style, c = now.c; st.setProperty('--a', deepen(c[1])); st.setProperty('--b', deepen(c[3])); st.setProperty('--c', deepen(c[0]));
  }
  knob.addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickLeague(b.dataset.league); });

  const cut = (r, round) => `inset(${r.top}px ${W - r.right}px ${H - r.bottom}px ${r.left}px round ${round}px)`;
  const full = () => cut({ left: 0, top: 0, right: box_.w, bottom: box_.h }, 0);
  let move;

  const symbols = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  symbols.setAttribute('width', 0); symbols.setAttribute('height', 0); symbols.style.position = 'absolute'; symbols.innerHTML = D.shapes + D.faces;
  let fonts = false, reveal = null;

  return {
    size() { size(); if (on) { root.style.clipPath = full(); tick(performance.now(), calm.matches); } },
    has: id => !!SCENES[id],
    get side() { return parseFloat(root.style.getPropertyValue('--side')); },
    open(el, from, ready) {
      if (!fonts) { fonts = true; document.body.append(symbols); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Gochi+Hand&family=Geist+Mono:wght@500&family=IBM+Plex+Mono:wght@500&family=Instrument+Serif&family=Inter:wght@500&display=swap'; document.head.append(l); }
      clearTimeout(ended); strike(1); dir = 1; was = null; mixAt = -9999; dress(el); size(); on = true; root.classList.add('on'); run();
      if (move) move.cancel(); root.style.clipPath = full();
      if (!calm.matches && from) move = root.animate([{ clipPath: cut(from, 8) }, { clipPath: full() }], { duration: 820, easing: 'cubic-bezier(.72,0,.12,1)' });
      if (!ready) return;
      // Arrived by link: the colour moves at once, and the artwork makes its entrance together when it has loaded
      const art = [...propsEl.querySelectorAll('img')]; if (photo) art.push(photo.querySelector('img') || Object.assign(new Image(), { src: photo.querySelector('video').poster }));
      root.classList.add('waiting'); reveal = () => { reveal = null; root.classList.remove('waiting'); if (photo && !calm.matches) wipe(photo, 1); ready(); };
      const go = () => { if (reveal) reveal(); };
      Promise.allSettled(art.map(i => i.decode())).then(go); setTimeout(go, 4000);
    },
    swap(el, d) {
      if (reveal) reveal();
      const covered = !!photo || 'photo' in el.dataset; strike(d); dir = d; was = calm.matches || covered ? null : now; mixAt = performance.now(); dress(el); res(); run();
      if (photo && !calm.matches) wipe(photo, d);
    },
    close(to) {                                      // pour back into the plate, or fade
      if (reveal) reveal();
      if (!on) return; knob.hidden = true; delete document.body.dataset.tone; ['--a', '--b', '--c'].forEach(v => document.body.style.removeProperty(v));
      strike(0); timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers = [];
      const end = () => { on = false; root.classList.remove('on'); };
      if (calm.matches) return end();
      if (move) move.cancel();
      move = root.animate(to ? [{ clipPath: full() }, { clipPath: cut(to, 8), opacity: 1, offset: .86 }, { clipPath: cut(to, 8), opacity: 0 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: to ? 640 : 260, easing: to ? 'cubic-bezier(.6,0,.15,1)' : 'ease', fill: 'forwards' });
      const m = move; ended = setTimeout(() => { end(); m.cancel(); }, to ? 640 : 260);
    },
    lean(x, y, cx, cy) {
      if (!on) return; root.style.setProperty('--mx', x.toFixed(3)); root.style.setProperty('--my', y.toFixed(3));
      const m = Math.min(box_.w, box_.h); hx = (cx - box_.w / 2) / m; hy = (box_.h / 2 - cy) / m;
    },
    poke(cx, cy) {                                   // a tap sends a ripple through the colour, and agents jump
      if (!on || cx > box_.w || cy > box_.h) return;
      const m = Math.min(box_.w, box_.h); poked = { x: (cx - box_.w / 2) / m, y: (box_.h / 2 - cy) / m, t: performance.now() }; level = Math.max(level, .5);
      if (calm.matches) { poked = null; return; }
      if (photo) { const o = node('drop'); o.style.left = cx + 'px'; o.style.top = cy + 'px'; photo.append(o); setTimeout(() => o.remove(), 900); }
      root.querySelectorAll('.pal').forEach(a => { const b = a.getBoundingClientRect(); if (cx > b.left && cx < b.right && cy > b.top && cy < b.bottom) a.animate([{}, { scale: '1.1 .84', offset: .18 }, { translate: '0 -9cqw', scale: '.95 1.08', rotate: '8deg', offset: .5 }, { scale: '1.07 .9', offset: .82 }, {}], { duration: 720, easing: 'ease-out' }); });
      root.querySelectorAll('.agent').forEach(a => { const b = a.getBoundingClientRect(); if (cx > b.left && cx < b.right && cy > b.top && cy < b.bottom) a.querySelector('svg').animate([{}, { transform: 'scale(1.12,.82)', offset: .18 }, { transform: 'translateY(-34%) scale(.94,1.1) rotate(10deg)', offset: .5 }, { transform: 'scale(1.1,.86)', offset: .82 }, {}], { duration: 720, easing: 'ease-out' }); });
    },
  };
})();
