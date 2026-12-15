/* Sump – påhittat kafferosteri i Malmö. Demosida av Nordvy UF.
   Inget här skickas någonstans: korgen sparas bara i webbläsaren och formuläret är en demo.
   html.still = stilla läge (prefers-reduced-motion eller ?utan-rorelse), sätts i <head>. */
(() => {
  'use strict';
  const d = document;
  const root = d.documentElement;
  const STILL = root.classList.contains('still');
  const $ = (s, el = d) => el.querySelector(s);
  const $$ = (s, el = d) => [...el.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const kr = (n) => `${n.toLocaleString('sv-SE')} kr`;

  /* ---------- Data (påhittat för demon) ---------- */
  const ROAST = ['#9AA36B', '#C9A35F', '#9A6238', '#5E3820', '#2E1A10'];
  const BEANS = [
    { id: 'guji', origin: 'Etiopien', lab: '#3F4A86', labt: '#F4EDE3', name: 'Guji', from: 'Etiopien, naturell process', notes: 'Blåbär, jasmin, bergamott', roast: 1, roastName: 'Ljusrost', p: [169, 589], taste: { Syra: 5, Sötma: 3, Fyllighet: 2 } },
    { id: 'huila', origin: 'Colombia', lab: '#B3302A', labt: '#FFFFFF', name: 'Huila', from: 'Colombia, tvättad', notes: 'Röda vinbär, rörsocker, mjölkchoklad', roast: 2, roastName: 'Ljus till medium', p: [149, 519], taste: { Syra: 4, Sötma: 4, Fyllighet: 3 } },
    { id: 'cerrado', origin: 'Brasilien', lab: '#D9A55E', labt: '#150D0A', name: 'Cerrado', from: 'Brasilien, naturell process', notes: 'Hasselnöt, mörk choklad, kola', roast: 3, roastName: 'Mellanrost', p: [129, 449], taste: { Syra: 2, Sötma: 4, Fyllighet: 4 } },
    { id: 'sumpen', origin: 'Espresso', lab: '#150D0A', labt: '#F4EDE3', name: 'Sumpen', from: 'Husets espresso, Brasilien och Colombia', notes: 'Kakao, torkade körsbär, farinsocker', roast: 4, roastName: 'Mellanmörk', p: [139, 479], taste: { Syra: 2, Sötma: 3, Fyllighet: 5 } },
  ];
  const SIZES = ['250 g', '1 kg'];
  const byId = Object.fromEntries(BEANS.map((b) => [b.id, b]));

  /* ---------- Öppet nu och senaste rostning (svensk tid) ---------- */
  const HOURS = { 0: [10, 16], 1: [7.5, 18], 2: [7.5, 18], 3: [7.5, 18], 4: [7.5, 18], 5: [7.5, 18], 6: [9, 17] };
  const DAYS = ['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag'];
  const hm = (h) => (h % 1 ? `${Math.floor(h)}.${String(Math.round((h % 1) * 60)).padStart(2, '0')}` : `${h}`);
  let fmt;
  function stockholmNow() {
    fmt = fmt || new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Stockholm', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
    const parts = fmt.formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t).value;
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
    return { day, h: Number(get('hour')) + Number(get('minute')) / 60 };
  }
  function updateLive() {
    const { day, h } = stockholmNow();
    const [o, c] = HOURS[day];
    let text, open = false;
    if (h >= o && h < c) { text = `Öppet nu, stänger ${hm(c)}`; open = true; }
    else if (h < o) text = `Stängt nu, öppnar ${hm(o)} i dag`;
    else { const n = (day + 1) % 7; text = `Stängt nu, öppnar i morgon ${hm(HOURS[n][0])}`; }
    $('#liveText').textContent = `Kaféet: ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
    $('#live').classList.toggle('closed', !open);
    const now = $('#cafeNow');
    now.textContent = text; now.classList.toggle('closed', !open);
    $$('.hours tr').forEach((tr) => tr.classList.toggle('today', Number(tr.dataset.d) === day));
    // Rostdagar: tisdag (2) och torsdag (4). Nyrostat finns i hyllan från klockan 12.
    let back = 0;
    for (; back < 7; back++) { const dd = (day - back + 7) % 7; if ((dd === 2 || dd === 4) && (back > 0 || h >= 12)) break; }
    const dd = (day - back + 7) % 7;
    $('#roastDay').textContent = back === 0 ? 'i dag' : back === 1 ? 'i går' : `i ${DAYS[dd].replace(/dag$/, 'dags')}`;
  }
  updateLive();
  setInterval(updateLive, 60000);

  /* ---------- Sidhuvudet får bakgrund efter heron ---------- */
  const top = $('#top');
  const lightSecs = $$('.quiz, .shop, .contact');
  let storyLite = false;
  const onHead = () => {
    top.classList.toggle('solid', scrollY > 40);
    const y = top.offsetHeight / 2;
    const under = (el) => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom > y; };
    top.classList.toggle('lite', lightSecs.some(under) || (storyLite && under($('#resan'))));
  };

  /* ---------- Menyn i mobilen ---------- */
  const menuBtn = $('#menuBtn'), nav = $('#nav');
  const setMenu = (open) => { menuBtn.setAttribute('aria-expanded', String(open)); menuBtn.textContent = open ? 'Stäng' : 'Meny'; nav.classList.toggle('open', open); };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuBtn.focus(); } });

  /* ---------- Hero: gröna bönor rostas när sidan laddas ----------
     Bönorna sprängs ut från rubriken, byter färg medan temperaturen stiger och hoppar till vid första knäcket.
     Färgerna följer temperaturen som i en riktig rostare: grönt, gult, kanel, brunt och mörkt. */
  const cv = $('#beans');
  const hero = cv.parentElement;
  const ctx = cv.getContext('2d');
  const STAGES = [
    { l: '#c3c793', m: '#949a62', d: '#5a6036', k: '#d6d8b0' },
    { l: '#dcc07f', m: '#b48f4f', d: '#6f5329', k: '#5a4120' },
    { l: '#c58b55', m: '#93592b', d: '#552f14', k: '#2e1708' },
    { l: '#94613b', m: '#5c341e', d: '#26130a', k: '#140702' },
    { l: '#6f4329', m: '#3e2213', d: '#170b05', k: '#0c0401' },
  ];
  const STAGE_AT = [130, 165, 196, 205]; // °C där bönan går över till nästa färg
  function sprite(size, col, front, soft) {
    // soft: ritas litet och förstoras, så blir bönan mjukt suddig (fungerar i alla webbläsare).
    const S = soft ? Math.round(size / soft) : size;
    const c = d.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d');
    x.translate(S / 2, S / 2);
    const rx = S * 0.3, ry = S * 0.4;
    const g = x.createRadialGradient(-rx * 0.35, -ry * 0.4, 0, 0, 0, ry * 1.15);
    g.addColorStop(0, col.l); g.addColorStop(0.55, col.m); g.addColorStop(1, col.d);
    x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); x.fillStyle = g; x.fill();
    if (front) {
      const crease = () => { x.beginPath(); x.moveTo(rx * 0.04, -ry * 0.88); x.bezierCurveTo(-rx * 0.42, -ry * 0.28, rx * 0.42, ry * 0.28, -rx * 0.04, ry * 0.88); };
      x.lineCap = 'round';
      crease(); x.strokeStyle = col.k; x.lineWidth = S * 0.05; x.stroke();
      x.save(); x.translate(S * 0.022, S * 0.006); crease(); x.strokeStyle = 'rgba(255,214,170,.16)'; x.lineWidth = S * 0.016; x.stroke(); x.restore();
    }
    const h = x.createRadialGradient(-rx * 0.38, -ry * 0.42, 0, -rx * 0.38, -ry * 0.42, ry * 0.55);
    h.addColorStop(0, `rgba(255,230,200,${front ? 0.22 : 0.32})`); h.addColorStop(1, 'rgba(255,230,200,0)');
    x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); x.fillStyle = h; x.fill();
    x.lineWidth = S * 0.012; x.strokeStyle = 'rgba(0,0,0,.35)'; x.stroke();
    if (!soft) return c;
    const big = d.createElement('canvas');
    big.width = big.height = size;
    const bx = big.getContext('2d');
    bx.imageSmoothingEnabled = true; bx.imageSmoothingQuality = 'high';
    bx.drawImage(c, 0, 0, size, size);
    return big;
  }
  const SPR = { sharp: [], far: [], near: [] };
  // Bönbilderna ritas en i taget mellan bildrutorna, så att inget långt steg blockerar sidan. Gröna först.
  const JOBS = [];
  const KIND = { sharp: [128, 0], far: [96, 3.2], near: [192, 4.5] };
  (STILL ? [4, 3, 2, 1, 0] : [0, 1, 2, 3, 4]).forEach((s) => ['sharp', 'far', 'near'].forEach((k) => JOBS.push(() => {
    const [size, soft] = KIND[k];
    SPR[k][s] = [sprite(size, STAGES[s], true, soft), sprite(size, STAGES[s], false, soft)];
  })));
  const makeSprites = (done) => {
    const step = () => { const t = performance.now(); while (JOBS.length && performance.now() - t < 8) JOBS.shift()(); if (JOBS.length) setTimeout(step, 0); else done(); };
    step();
  };

  let W = 0, H = 0, DPR = 1, beans = [], chaff = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  function makeBeans() {
    const small = W < 760;
    const n = { far: small ? 10 : 34, sharp: small ? 26 : 34, near: small ? 1 : 4 };
    beans = [];
    for (const kind of ['far', 'sharp', 'near']) {
      for (let i = 0; i < n[kind]; i++) {
        const z = kind === 'far' ? rnd(0.3, 0.45) : kind === 'sharp' ? rnd(0.6, 0.95) : rnd(1.3, 1.6);
        const size = (kind === 'far' ? rnd(20, 34) : kind === 'sharp' ? rnd(44, 84) : rnd(150, 230)) * (small ? (kind === 'sharp' ? 0.95 : 0.72) : 1);
        // Bönorna i mitten håller sig lite åt höger, så att rubriken till vänster får luft.
        let x = rnd(0, 1);
        if (kind !== 'far' && !small && x < 0.45 && Math.random() < 0.55) x = rnd(0.48, 1);
        if (kind === 'near') x = small ? rnd(0.7, 1.05) : rnd(0.58, 1.02);
        beans.push({
          kind, z, size, x: x * W, y: rnd(-0.1, 1.05) * H, final: Math.random() < 0.65 ? 3 : 4, jit: rnd(-7, 7),
          vy: (10 + 34 * z) * rnd(0.8, 1.2), sway: rnd(0, Math.PI * 2), rot: rnd(0, Math.PI * 2), vr: rnd(-0.6, 0.6),
          flip: rnd(0, Math.PI * 2), vf: rnd(0.4, 1.4) * (Math.random() < 0.5 ? -1 : 1), dx: 0, dy: 0, popT: -1,
        });
      }
    }
    beans.forEach((b) => { const a = Math.atan2(b.y - H * 0.5, b.x - W * 0.5); b.dx = Math.cos(a); b.dy = Math.sin(a); b.delay = rnd(0, 0.25); });
    beans.sort((a, b) => a.z - b.z);
  }
  function resize() {
    const r = hero.getBoundingClientRect();
    if (Math.abs(r.width - W) < 2 && Math.abs(r.height - H) < 120 && beans.length) { return; }
    DPR = Math.min(r.width < 760 ? 1.5 : 2, devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    makeBeans();
    if (STILL) draw(0, 0);
  }
  let mx = 0.5, my = 0.5, smx = 0.5, smy = 0.5;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth; my = e.clientY / innerHeight; } }, { passive: true });
  // ?film: rostningen väntar en stund på grönt, så att en inspelning hinner med från början, och demofliken döljs.
  const FILM = /[?&]film(=|&|$)/.test(location.search);
  if (FILM) root.classList.add('film');
  // Nästan rak kurva: varje färg (grönt, gult, kanel, brunt) syns i ungefär en sekund.
  const INTRO = 1.9, R0 = FILM ? 0.7 : 0.45, RDUR = 4.2;
  const heroTemp = (t) => (STILL ? 210 : 95 + 115 * (1 - Math.pow(1 - clamp((t - R0) / RDUR), 1.15)));
  const hTemp = $('#hTemp'), hState = $('#hState'), again = $('#roastAgain');
  let shownTemp = -1, done = false;
  function readout(temp) {
    const tt = Math.round(temp);
    if (tt === shownTemp) return;
    shownTemp = tt;
    hTemp.textContent = tt;
    hState.textContent = tt >= 210 ? 'Nyrostat' : tt >= 196 ? 'Första knäcket' : tt >= 150 ? 'Rostning' : 'Torkning';
    hState.parentElement.classList.toggle('crack', tt >= 196 && tt < 210);
    if (tt >= 210 && !done) { done = true; again.style.visibility = STILL ? 'hidden' : 'visible'; if (!STILL) { const c = $('.hero-cta .btn-bar'); c.classList.remove('ready'); void c.offsetWidth; c.classList.add('ready'); } }
  }
  if (!STILL) readout(heroTemp(0));
  function draw(t, dt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    smx += (mx - smx) * Math.min(1, dt * 3); smy += (my - smy) * Math.min(1, dt * 3);
    const p = clamp(scrollY / (H || 1), 0, 1.2);
    const blast = Math.pow(p, 1.35);
    const temp = heroTemp(t);
    readout(temp);
    for (const b of beans) {
      if (!STILL) {
        b.y += b.vy * dt * (1 + blast * 2);
        b.rot += b.vr * dt; b.flip += b.vf * dt;
        if (b.y > H + b.size) { b.y = -b.size; b.x = rnd(0, W); }
      }
      const bt = temp + b.jit;
      let stage = 0;
      while (stage < b.final && bt >= STAGE_AT[stage]) stage++;
      // Mjuk övergång: nästa färg tonas in de sista 16 graderna före gränsen.
      const blend = stage < b.final ? clamp((bt - (STAGE_AT[stage] - 16)) / 16) : 0;
      // Första knäcket: bönan hoppar och snurrar till.
      if (!STILL && bt >= 196 && b.popT < 0) { b.popT = t; b.spawn = b.kind === 'sharp'; }
      const pk = b.popT < 0 || STILL ? 0 : clamp((t - b.popT) / 0.5);
      const hop = pk > 0 && pk < 1 ? Math.sin(pk * Math.PI) : 0;
      // Starten: bönorna sprängs ut från mitten av heron.
      const it = STILL ? 1 : ease(clamp((t - b.delay) / INTRO));
      const sx = Math.sin(t * 0.35 + b.sway) * 14 * b.z;
      let x = b.x + sx + (smx - 0.5) * -46 * b.z;
      let y = b.y + (smy - 0.5) * -26 * b.z - hop * 64 * b.z;
      x = lerp(W * 0.42, x, it) + b.dx * blast * W * 0.85 * b.z;
      y = lerp(H * 0.52, y, it) + b.dy * blast * H * 0.85 * b.z;
      // Vid knäcket lossnar silverskinn från bönan: små ljusa flagor som yr uppåt.
      if (b.spawn) { b.spawn = false; for (let k = 0; k < 3; k++) chaff.push({ x, y, vx: rnd(-60, 60), vy: rnd(-150, -70), r: rnd(1.6, 3.6) * (W < 760 ? 1.2 : 1), a: rnd(0, 3), life: 0 }); }
      const spin = (1 - it) * 7 * (b.vr > 0 ? 1 : -1) + hop * 2.2 * (b.vf > 0 ? 1 : -1);
      const cf = Math.cos(b.flip);
      const sy = 0.32 + 0.68 * Math.abs(cf);
      const s = b.size * (1 + blast * 0.6 * b.z) * (0.4 + 0.6 * it) * (1 + hop * 0.38);
      let set = SPR[b.kind][stage];
      if (!set) set = SPR[b.kind].find(Boolean);
      if (!set) continue;
      const img = set[cf > 0 ? 0 : 1];
      const r = b.rot + spin;
      const cs = Math.cos(r), sn = Math.sin(r);
      ctx.globalAlpha = clamp(it * 2.5) * (b.kind === 'near' ? 0.92 : 1);
      ctx.setTransform(cs * DPR, sn * DPR, -sn * sy * DPR, cs * sy * DPR, x * DPR, y * DPR);
      ctx.drawImage(img, -s / 2, -s / 2, s, s);
      const nx = blend > 0 && SPR[b.kind][stage + 1];
      if (nx) { ctx.globalAlpha *= blend; ctx.drawImage(nx[cf > 0 ? 0 : 1], -s / 2, -s / 2, s, s); }
    }
    ctx.globalAlpha = 1;
    if (chaff.length) {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      chaff = chaff.filter((c) => (c.life += dt) < 1.6);
      for (const c of chaff) {
        c.vy += 60 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += dt * 4;
        ctx.globalAlpha = 0.85 * (1 - c.life / 1.6);
        ctx.fillStyle = '#E9D3AE';
        ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r * 1.6, c.r * 0.7, c.a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
  let raf = 0, last = 0, clock = 0, heroOn = true;
  function loop(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    clock += dt;
    draw(clock, dt);
    if (heroOn && !d.hidden) raf = requestAnimationFrame(loop);
  }
  const startLoop = () => { if (!STILL && !raf && heroOn && !d.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
  again.addEventListener('click', () => {
    if (STILL) return;
    clock = 0; done = false; chaff = []; again.style.visibility = 'hidden'; shownTemp = -1;
    beans.forEach((b) => { b.popT = -1; });
    startLoop();
  });
  // Bönan som flyger till korgen får samma bild, men den skapas först vid första köpet.
  window.sumpBean = () => {
    if (!root.style.getPropertyValue('--bean') && SPR.sharp[3]) root.style.setProperty('--bean', `url(${SPR.sharp[3][0].toDataURL()})`);
  };
  // Bönorna startar först när sidan har laddats, så att rubriken syns så snabbt som möjligt.
  function initBeans() {
    makeSprites(() => { if (STILL) draw(0, 0); });
    new IntersectionObserver(([e]) => { heroOn = e.isIntersecting; startLoop(); }).observe(hero);
    d.addEventListener('visibilitychange', startLoop);
    new ResizeObserver(resize).observe(hero);
    resize();
    startLoop();
  }
  if (d.readyState === 'complete') setTimeout(initBeans, 0);
  else addEventListener('load', () => setTimeout(initBeans, 0), { once: true });

  /* ---------- Från bär till kopp ---------- */
  const story = $('#resan');
  const sms = $$('.sm', story), sts = $$('.st', story), rail = $$('.story-rail li', story);
  // Stegen i berättelsen är knappar: de scrollar till steget (eller till stycket när scenen inte är fastlåst).
  $('.story-rail', story)?.addEventListener('click', (e) => {
    const bt = e.target.closest('[data-go]');
    if (!bt) return;
    const k = Number(bt.dataset.go);
    if (!root.classList.contains('js-story')) { $(`.st[data-step="${k}"]`, story).scrollIntoView({ behavior: STILL ? 'auto' : 'smooth' }); return; }
    const top = story.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + ((k + 0.8) / 4) * (story.offsetHeight - innerHeight), behavior: STILL ? 'auto' : 'smooth' });
  });
  const cClip = $('#cClipR'), cDot = $('#cDot');
  const cLine = $('#cLine'), cTemp = $('#cTemp'), cTime = $('#cTime'), cCrack = $('#cCrack');
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const rgb = (c) => `rgb(${c.map(Math.round).join(',')})`;
  // Bakgrunden rostas: bär, råkaffe, sedan gul, kanel, brun och espresso.
  const BG = [[0, '#2A0E0C'], [0.21, '#2A0E0C'], [0.27, '#DCDFCB'], [0.5, '#DCDFCB'], [0.57, '#DAD19F'], [0.64, '#CC9E60'], [0.655, '#8A5634'], [0.72, '#3B2216'], [0.79, '#150D0A'], [1, '#150D0A']].map(([p, c]) => [p, hex(c)]);
  const DARK = hex('#150D0A'), LIGHT = hex('#F4EDE3');
  function bgAt(p) {
    for (let i = 1; i < BG.length; i++) {
      if (p <= BG[i][0]) { const [p0, c0] = BG[i - 1], [p1, c1] = BG[i]; const t = clamp((p - p0) / (p1 - p0 || 1)); return c0.map((v, k) => lerp(v, c1[k], t)); }
    }
    return BG[BG.length - 1][1];
  }
  // Rostkurvan: bönans temperatur (°C) mot tid (minuter). Laddas varm, vänder runt 95 grader och knäcker vid 9:40.
  const CURVE = [[0, 200], [1.33, 95], [5, 150], [7.5, 180], [9.67, 196], [12, 210]];
  const tempAt = (m) => { for (let i = 1; i < CURVE.length; i++) if (m <= CURVE[i][0]) { const [a, ta] = CURVE[i - 1], [b, tb] = CURVE[i]; return lerp(ta, tb, (m - a) / (b - a)); } return 210; };
  // Rubrikerna delas i ord som avtäcks i tur och ordning.
  const words = sts.map((st) => {
    const h = $('.st-h', st);
    if (STILL) return [];
    const ws = h.textContent.trim().split(/\s+/);
    h.setAttribute('aria-label', h.textContent.trim());
    h.innerHTML = ws.map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
    return $$('.w', h);
  });
  let lastStep = -1;
  const cLen = cLine.getTotalLength();
  function storyFrame() {
    if (STILL) return;
    const r = story.getBoundingClientRect();
    const total = story.offsetHeight - innerHeight;
    const P = clamp(-r.top / (total || 1));
    const pre = clamp((innerHeight - r.top) / innerHeight);
    const q = P * 4;
    const step = Math.min(3, Math.floor(q));
    // Bakgrund och textfärg
    const bg = bgAt(P);
    const fg = lum(bg) > 0.2 ? DARK : LIGHT;
    storyLite = fg === DARK;
    let dim = fg.map((v, k) => lerp(v, bg[k], 0.55));
    for (let i = 0; i < 6 && contrast(dim, bg) < 3.2; i++) dim = dim.map((v, k) => lerp(v, fg[k], 0.25));
    const fg2 = fg === DARK ? hex('#3E352E') : hex('#D7CABB');
    story.style.setProperty('--sbg', rgb(bg));
    story.style.setProperty('--sfg', rgb(fg));
    story.style.setProperty('--sfg2', rgb(contrast(fg2, bg) >= 4.6 ? fg2 : fg));
    // Fotona: nästa bild öppnas med en cirkel runt övergången mellan två steg.
    sms.forEach((sm, k) => {
      const open = k === 0 ? 1 : ease(clamp((q - (k - 0.2)) / 0.4));
      sm.style.setProperty('--r', `${(open * 150).toFixed(2)}%`);
      sm.style.setProperty('--s', (1.16 - 0.14 * clamp((q - k + 0.2) / 1.2)).toFixed(4));
    });
    if (step !== lastStep) {
      sts.forEach((st, k) => st.classList.toggle('on', k === step));
      rail.forEach((li, k) => { li.classList.toggle('on', k <= step); const bt = li.firstElementChild; if (bt) bt.setAttribute('aria-current', k === step ? 'step' : 'false'); });
      lastStep = step;
    }
    // Orden i rubriken
    const local = step === 0 ? pre : clamp((q - step) * 4.5);
    const ws = words[step];
    const n = Math.ceil(local * ws.length - 0.001);
    ws.forEach((w, i) => { w.style.color = i < n ? '' : rgb(dim); });
    // Rostkurvan ritas under steg 2
    const c = clamp((q - 2.0) / 0.72);
    cLine.style.setProperty('--draw', (1 - c).toFixed(4));
    const pt = cLine.getPointAtLength(c * cLen);
    cClip.setAttribute('width', pt.x.toFixed(1));
    cDot.setAttribute('cx', pt.x.toFixed(1)); cDot.setAttribute('cy', pt.y.toFixed(1));
    cDot.style.setProperty('--dot', c > 0 && c < 1 ? 1 : c >= 1 ? 1 : 0);
    const mins = c * 12;
    cTemp.textContent = Math.round(c === 0 ? 22 : tempAt(mins));
    cTime.textContent = `${Math.floor(mins)}:${String(Math.floor((mins % 1) * 60)).padStart(2, '0')}`;
    cCrack.style.setProperty('--crack', mins >= 9.67 ? 1 : 0);
  }

  /* ---------- Rosteriets foto rör sig lite långsammare än sidan ---------- */
  const roImg = $('.ro-fig img');
  function roFrame() {
    if (STILL) return;
    const r = roImg.parentElement.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const off = (r.top + r.height / 2 - innerHeight / 2) * -0.06;
    roImg.style.setProperty('--py', `${clamp(off, -40, 40).toFixed(1)}px`);
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; storyFrame(); onHead(); roFrame(); });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  storyFrame(); onHead(); roFrame();

  /* ---------- Korgen ---------- */
  const KEY = 'sump-demo-korg';
  let cart = {};
  try { cart = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { cart = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* privat läge */ } };
  const count = () => Object.values(cart).reduce((a, b) => a + b, 0);
  const lines = () => Object.entries(cart).filter(([, q]) => q > 0).map(([k, q]) => { const [id, s] = k.split('|'); const b = byId[id]; return { k, b, s: Number(s), q, sum: b.p[s] * q }; });
  const cartBtn = $('#cartBtn'), cartCount = $('#cartCount'), dlg = $('#cart'), body = $('#cartBody');
  function bump() { cartBtn.classList.remove('bump'); void cartBtn.offsetWidth; cartBtn.classList.add('bump'); }
  function paintCount() { const n = count(); cartCount.textContent = n; const s = cartCount.nextElementSibling; if (s) s.textContent = n === 1 ? ' vara' : ' varor'; }
  function renderCart(checkout = false) {
    const ls = lines();
    if (!ls.length) { body.innerHTML = '<p class="c-empty">Korgen är tom. Hitta din böna eller välj direkt från listan.</p><div class="c-foot"><a class="btn btn-bar" href="#kaffet" data-close>Till kaffet</a></div>'; return; }
    const sub = ls.reduce((a, l) => a + l.sum, 0);
    const ship = sub >= 400 ? 0 : 49;
    body.innerHTML = `<ul class="c-items">${ls.map((l) => `
      <li class="c-item" data-k="${l.k}">
        <div><h3>${l.b.name}</h3><p>${SIZES[l.s]}, ${l.b.roastName.toLowerCase()}</p></div>
        <p class="c-sum">${kr(l.sum)}</p>
        <div class="qty"><button type="button" data-q="-1" aria-label="En ${l.b.name} färre">−</button><output aria-live="polite">${l.q}</output><button type="button" data-q="1" aria-label="En ${l.b.name} till">+</button></div>
        <button type="button" class="c-rm" data-rm>Ta bort</button>
      </li>`).join('')}</ul>
      <div class="c-foot">
        <p class="c-line"><span>Varor</span><span>${kr(sub)}</span></p>
        <p class="c-line"><span>Frakt</span><span>${ship ? kr(ship) : 'Fri frakt'}</span></p>
        <p class="c-line c-total"><span>Totalt</span><span>${kr(sub + ship)}</span></p>
        ${checkout
          ? '<div class="c-step"><p class="c-step-h">Leverans</p><p>Med posten till ditt ombud, 1–3 vardagar.</p><p class="c-step-h">Betala med</p><div class="c-pay"><button type="button" disabled>Swish</button><button type="button" disabled>Kort</button></div><p class="c-pay-note">Betalningen är avstängd, eftersom det här är en demo.</p></div><div class="c-demo" role="status"><strong>Demo – inga beställningar skickas.</strong>Sump är ett påhittat rosteri. På en riktig sida betalar du här med kort eller Swish, och rosteriet får beställningen direkt.</div>'
          : '<button type="button" class="btn btn-bar" data-checkout>Till kassan</button>'}
      </div>`;
  }
  function vt(fn) { if (!STILL && d.startViewTransition) d.startViewTransition(fn); else fn(); }
  function openCart() { renderCart(); dlg.showModal(); }
  function closeCart() {
    if (STILL) { dlg.close(); return; }
    dlg.classList.add('closing');
    setTimeout(() => { dlg.classList.remove('closing'); dlg.close(); }, 280);
  }
  cartBtn.addEventListener('click', openCart);
  $('#cartClose').addEventListener('click', closeCart);
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeCart(); });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) { closeCart(); return; }
    const li = e.target.closest('.c-item');
    if (e.target.closest('[data-close]')) { closeCart(); return; }
    if (e.target.closest('[data-checkout]')) { vt(() => renderCart(true)); setTimeout(() => { const n = $('.c-demo', body); if (n) { n.tabIndex = -1; n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'end', behavior: STILL ? 'auto' : 'smooth' }); } }, 60); return; }
    if (!li) return;
    const k = li.dataset.k;
    const qb = e.target.closest('[data-q]');
    if (qb) { cart[k] = Math.max(0, (cart[k] || 0) + Number(qb.dataset.q)); if (!cart[k]) delete cart[k]; }
    else if (e.target.closest('[data-rm]')) delete cart[k];
    else return;
    save(); paintCount(); vt(() => renderCart());
  });
  function flyFrom(el) {
    if (STILL) { bump(); return; }
    const a = el.getBoundingClientRect(), b = cartBtn.getBoundingClientRect();
    const x0 = a.left + a.width / 2 - 13, y0 = a.top + a.height / 2 - 13;
    const x1 = b.left + b.width - 26, y1 = b.top + b.height / 2 - 13;
    const peak = Math.min(y0, y1) - 140;
    const f = d.createElement('div');
    window.sumpBean?.();
    f.className = 'fly'; f.innerHTML = '<i></i>';
    d.body.appendChild(f);
    const frames = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = lerp(x0, x1, t);
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * peak + t * t * y1;
      frames.push({ transform: `translate(${x}px,${y}px) rotate(${t * 540}deg) scale(${1 + Math.sin(t * Math.PI) * 0.5 - t * 0.3})` });
    }
    f.animate(frames, { duration: 750, easing: 'cubic-bezier(.4,0,.6,1)' }).finished.then(() => { f.remove(); bump(); });
  }
  function add(id, s, btn) {
    const k = `${id}|${s}`;
    cart[k] = (cart[k] || 0) + 1;
    save();
    flyFrom(btn);
    setTimeout(paintCount, STILL ? 0 : 700);
    const old = btn.textContent;
    btn.classList.add('ok'); btn.textContent = 'I korgen';
    setTimeout(() => { btn.classList.remove('ok'); btn.textContent = old; }, 1600);
  }
  paintCount();

  /* ---------- Kaffet: listan ---------- */
  const roastBar = (lvl) => `<span class="roast" aria-hidden="true">${ROAST.map((c, i) => `<i style="--c:${c}" class="${i <= lvl ? 'on' : ''}"></i>`).join('')}</span>`;
  $('#beansList').innerHTML = BEANS.map((b) => `
    <li class="bean-row" data-id="${b.id}">
      <div class="bag" style="--lab:${b.lab};--labt:${b.labt}" aria-hidden="true"><span class="bag-top"></span><span class="bag-lab"><b>sump.</b><em>${b.name}</em><small>${b.origin}</small><i>${roastBar(b.roast)}</i></span></div>
      <div class="br-name"><h3>${b.name}</h3><p>${b.from}</p></div>
      <p class="br-notes">${b.notes}</p>
      <div class="br-roast">${roastBar(b.roast)}<span>${b.roastName}</span></div>
      <div class="size" role="group" aria-label="Storlek för ${b.name}">${SIZES.map((s, i) => `<button type="button" data-s="${i}" aria-pressed="${i === 0}">${s}</button>`).join('')}</div>
      <p class="br-price" aria-live="polite"><span>${kr(b.p[0])}</span><small>${SIZES[0]}</small></p>
      <button type="button" class="btn btn-bar add" data-add>Lägg i korgen</button>
    </li>`).join('');
  $('#beansList').addEventListener('click', (e) => {
    const row = e.target.closest('.bean-row');
    if (!row) return;
    const b = byId[row.dataset.id];
    const sb = e.target.closest('[data-s]');
    if (sb) {
      $$('[data-s]', row).forEach((x) => x.setAttribute('aria-pressed', String(x === sb)));
      const s = Number(sb.dataset.s);
      $('.br-price span', row).textContent = kr(b.p[s]);
      $('.br-price small', row).textContent = SIZES[s];
      return;
    }
    const ab = e.target.closest('[data-add]');
    if (ab) add(b.id, Number($('[aria-pressed="true"]', row).dataset.s), ab);
  });

  /* ---------- Hitta din böna ---------- */
  const QS = [
    { q: 'Hur dricker du ditt kaffe oftast?', o: [['Bryggt och svart', 'Bryggare, V60 eller pressokanna', { guji: 2, huila: 2 }], ['Som espresso', 'Liten, stark och gärna två', { sumpen: 3, cerrado: 1 }], ['Med mjölk', 'Latte, cappuccino eller en skvätt', { cerrado: 2, sumpen: 2 }]] },
    { q: 'Vilken smak lockar mest?', o: [['Bär och blommor', 'Som te, fruktigt och ljust', { guji: 3 }], ['Choklad och nötter', 'Runt, mjukt och tryggt', { cerrado: 3, sumpen: 1 }], ['Söt frukt och karamell', 'Saftigt, med lite syra', { huila: 3 }]] },
    { q: 'Hur ska det kännas i munnen?', o: [['Lätt och friskt', 'Nästan som ett glas juice', { guji: 2, huila: 1 }], ['Balanserat', 'Inget sticker ut för mycket', { huila: 2, cerrado: 1 }], ['Fylligt och mörkt', 'Tjockt, långt och lite beskt', { sumpen: 3, cerrado: 1 }]] },
  ];
  const qBox = $('#quizQ'), prog = $$('.quiz-prog i');
  let qi = 0, score = {};
  function renderQ() {
    const Q = QS[qi];
    qBox.innerHTML = `<fieldset class="q q-in"><legend><span class="q-n">Fråga ${qi + 1} av 3</span> ${Q.q}</legend><div class="q-opts">${Q.o.map((o, i) => `<button type="button" class="opt" data-v="${i}"><b>${o[0]}</b><span>${o[1]}</span></button>`).join('')}</div></fieldset>`;
    prog.forEach((p, i) => p.classList.toggle('on', i < qi));
  }
  function renderResult() {
    const best = BEANS.slice().sort((a, b) => (score[b.id] || 0) - (score[a.id] || 0))[0];
    prog.forEach((p) => p.classList.add('on'));
    qBox.innerHTML = `<div class="res res-in" tabindex="-1">
      <p class="res-k">Din böna är</p>
      <p class="res-name">${best.name}</p>
      <p class="res-from">${best.from}. ${best.roastName}.</p>
      <p class="res-notes">${best.notes}</p>
      <div class="res-bars">${Object.entries(best.taste).map(([k, v], i) => `<div class="bar-row"><span>${k}</span><span class="bar-track" role="img" aria-label="${k} ${v} av 5"><i class="bar-fill" style="--v:${v};--d:${i}"></i></span></div>`).join('')}</div>
      <div class="res-acts"><button type="button" class="btn btn-bar" data-res-add="${best.id}">Lägg 250 g i korgen, ${kr(best.p[0])}</button><button type="button" class="res-again" data-again>Gör om</button></div>
    </div>`;
    $('.res', qBox).focus({ preventScroll: true });
  }
  qBox.addEventListener('click', (e) => {
    const opt = e.target.closest('.opt');
    if (opt) {
      if (qBox.dataset.busy) return;
      qBox.dataset.busy = '1';
      opt.classList.add('picked');
      Object.entries(QS[qi].o[Number(opt.dataset.v)][2]).forEach(([k, v]) => { score[k] = (score[k] || 0) + v; });
      setTimeout(() => {
        delete qBox.dataset.busy;
        qi++;
        vt(() => { if (qi < QS.length) renderQ(); else renderResult(); });
        if (qi < QS.length) $('.opt', qBox)?.focus({ preventScroll: true });
      }, STILL ? 0 : 420);
      return;
    }
    const ra = e.target.closest('[data-res-add]');
    if (ra) { add(ra.dataset.resAdd, 0, ra); return; }
    if (e.target.closest('[data-again]')) { qi = 0; score = {}; vt(renderQ); $('.opt', qBox)?.focus({ preventScroll: true }); }
  });

  /* ---------- Kontaktformuläret (demo: inget skickas) ---------- */
  const form = $('#form');
  const rules = [
    ['#fName', (v) => (v.trim() ? '' : 'Skriv ditt namn.')],
    ['#fMail', (v) => (!v.trim() ? 'Skriv din e-postadress.' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Adressen ser inte rätt ut. Kontrollera den.')],
    ['#fMsg', (v) => (v.trim() ? '' : 'Skriv vad du undrar.')],
  ];
  const check = (sel, fn) => { const el = $(sel), msg = fn(el.value); el.closest('.field').classList.toggle('bad', !!msg); el.setAttribute('aria-invalid', msg ? 'true' : 'false'); $(`#${el.id}Err`).textContent = msg; return msg; };
  rules.forEach(([sel, fn]) => $(sel).addEventListener('input', () => { if ($(sel).closest('.field').classList.contains('bad')) check(sel, fn); }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = rules.filter(([sel, fn]) => check(sel, fn));
    $('#formOk').textContent = '';
    if (bad.length) {
      const el = $(bad[0][0]);
      el.focus();
      if (!STILL) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
      return;
    }
    form.reset();
    $('#formOk').textContent = 'Tack! Det här är en demo, så meddelandet skickades inte. På en riktig sida hade det kommit fram till kaféet.';
  });
})();
