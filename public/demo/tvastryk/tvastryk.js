/* Tvåstryk – påhittad målerifirma i Malmö. Demosida av Nordvy UF.
   Inget här skickas någonstans: offertformuläret och räknaren körs bara i webbläsaren.
   html.still = stilla läge (prefers-reduced-motion eller ?utan-rorelse), html.film = inspelningsläge (?film). */
(() => {
  'use strict';
  const d = document;
  const root = d.documentElement;
  const STILL = root.classList.contains('still');
  const FILM = root.classList.contains('film');
  const $ = (s, el = d) => el.querySelector(s);
  const $$ = (s, el = d) => [...el.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeIO = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const kr = (n) => `${Math.round(n).toLocaleString('sv-SE')}\u00a0kr`;
  const STEP_MAX = 1 / 20; // lärdom 16: räkna egen tid per bild, högst 1/20 s, så att inspelning inte hoppar

  /* ---------- Meny på mobil ---------- */
  const menuBtn = $('#menuBtn');
  const nav = $('#nav');
  const setMenu = (open) => { nav.classList.toggle('is-open', open); menuBtn.setAttribute('aria-expanded', String(open)); menuBtn.textContent = open ? 'Stäng' : 'Meny'; };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); } });

  /* ---------- Heron målas: två strykningar per band ----------
     Rubriken och knapparna finns i HTML. Här läggs lager ovanpå: .c1 (första strykningen, halvtäckande)
     skalas ner uppifrån, .c2 (andra strykningen, en kopia av innehållet i vitt på Hamnblå) skjuts upp nerifrån.
     Allt är transform, så inget i sidan flyttar sig. När sista bandet är klart får heron klassen is-done
     och ser likadan ut utan lagren. */
  const hero = $('#hero');
  const heroIn = $('.hero-in', hero);
  const roller = $('#roller');
  const again = $('#paintAgain');
  // Var sleeven sitter i rollerbilden (560 × 755 px): vänster 11, höger 504, mitt i höjdled 118.
  const SLEEVE = { cx: 257.5 / 560, w: 493 / 560, cy: 118.5 / 755, h: 189 / 755 };
  let paintRun = 0;

  const REST = { x: 0.79, y: 0.31, r: -12 }; // samma som .roller.rest i CSS
  function finishPaint(coats, keepRoller) {
    hero.classList.add('is-done');
    if (!keepRoller) hero.classList.remove('is-painting');
    requestAnimationFrame(() => coats && coats.remove());
  }

  async function paint(delayMs) {
    const run = ++paintRun;
    const old = $('.coats', hero);
    if (old) old.remove();
    hero.classList.remove('is-done');
    const W = hero.clientWidth;
    const H = hero.clientHeight;
    const n = W >= 1100 ? 5 : W >= 700 ? 4 : 3;
    const bw = W / n;
    const coats = d.createElement('div');
    coats.className = 'coats';
    coats.setAttribute('aria-hidden', 'true');
    coats.inert = true;
    const bands = [];
    for (let i = 0; i < n; i++) {
      const x0 = Math.round(i * bw);
      const x1 = i === n - 1 ? W : Math.round((i + 1) * bw);
      const c1 = d.createElement('div');
      c1.className = 'c1';
      c1.style.left = `${x0}px`;
      c1.style.width = `${x1 - x0 + 1}px`;
      const c2 = d.createElement('div');
      c2.className = 'c2';
      c2.style.left = `${x0}px`;
      c2.style.width = `${x1 - x0 + 1}px`;
      const c2in = d.createElement('div');
      c2in.className = 'c2in';
      c2in.style.left = `${-x0}px`;
      c2in.style.width = `${W}px`;
      c2in.style.height = `${H}px`;
      const clone = heroIn.cloneNode(true);
      $$('[id]', clone).forEach((el) => el.removeAttribute('id'));
      c2in.appendChild(clone);
      c2.appendChild(c2in);
      coats.append(c1, c2);
      bands.push({ c1, c2, c2in, cx: (x0 + x1) / 2 });
    }
    hero.appendChild(coats);

    const rw = (bw / SLEEVE.w) * 1.06;
    const rh = rw * (755 / 560);
    roller.style.setProperty('--rw', `${rw}px`);
    const sleeveH = SLEEVE.h * rh;
    const over = sleeveH * 0.6;
    const total = n >= 5 ? 2.6 : 2.4; // sekunder för hela målningen
    const strokeT = total / (2 * n);

    try { await roller.decode(); } catch (e) { /* bilden kan saknas, målningen fungerar ändå */ }
    await new Promise((r) => setTimeout(r, delayMs));
    if (run !== paintRun) return;

    const setRoller = (x, y, tilt) => {
      roller.style.transform = `translate3d(${x - SLEEVE.cx * rw}px,${y - SLEEVE.cy * rh}px,0) rotate(${tilt}deg)`;
    };
    let t = 0;
    let last = performance.now();
    const rest = W >= 1000;
    let finished = false;
    roller.classList.remove('rest');
    setRoller(bands[0].cx, -over, 0);
    hero.classList.add('is-painting'); // rollern syns först när den står på startplatsen

    const frame = (now) => {
      if (run !== paintRun) return;
      t += Math.min((now - last) / 1000, STEP_MAX);
      last = now;
      const k = t / strokeT; // vilken strykning vi är på
      const s = Math.floor(k);
      if (s >= 2 * n) {
        const end = t - 2 * n * strokeT;
        if (rest) {
          // På dator lägger sig rollern till vila till höger (samma läge som .roller.rest i CSS).
          if (!finished) { finished = true; finishPaint(coats, true); }
          const q = easeIO(clamp(end / 0.75));
          setRoller(lerp(bands[n - 1].cx, W * REST.x, q), lerp(-over, H * REST.y, q), lerp(-2.5, REST.r, q));
          if (q >= 1) { roller.style.transform = ''; roller.classList.add('rest'); return; }
          requestAnimationFrame(frame);
          return;
        }
        // På mobil lämnar rollern uppåt, sedan är heron färdigmålad.
        const out = clamp(end / 0.35);
        setRoller(bands[n - 1].cx + out * 40, lerp(-over, -rh * 1.2, easeOut(out)), -4 * out);
        if (out >= 1) { finishPaint(coats); return; }
        requestAnimationFrame(frame);
        return;
      }
      const i = Math.floor(s / 2);
      const down = s % 2 === 0;
      const p = easeIO(k - s);
      const b = bands[i];
      // band före i är klara, band efter i orörda
      for (let j = 0; j < n; j++) {
        const bj = bands[j];
        if (j < i) { bj.c1.style.transform = 'scaleY(1)'; bj.c2.style.transform = 'translate3d(0,0,0)'; bj.c2in.style.transform = 'translate3d(0,0,0)'; }
      }
      let y;
      if (down) {
        y = lerp(-over, H + over, p);
        b.c1.style.transform = `scaleY(${clamp(y / H)})`;
      } else {
        b.c1.style.transform = 'scaleY(1)';
        y = lerp(H + over, -over, p);
        const top = clamp(y, 0, H);
        b.c2.style.transform = `translate3d(0,${top}px,0)`;
        b.c2in.style.transform = `translate3d(0,${-top}px,0)`;
      }
      const prevX = i === 0 ? b.cx : bands[i - 1].cx;
      const x = down ? lerp(prevX, b.cx, easeOut(clamp((k - s) / 0.3))) : b.cx;
      setRoller(x, y, down ? 2.5 : -2.5);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame((now) => { last = now; frame(now); });
  }

  if (STILL) {
    hero.classList.add('is-done');
    roller.classList.add('rest');
  } else {
    const startDelay = FILM ? 700 : 40;
    const go = () => paint(startDelay);
    if (d.fonts && d.fonts.ready) Promise.race([d.fonts.ready, new Promise((r) => setTimeout(r, 500))]).then(go);
    else go();
    again.addEventListener('click', () => paint(120));
    let lastW = innerWidth;
    addEventListener('resize', () => {
      if (Math.abs(innerWidth - lastW) < 2) return;
      lastW = innerWidth;
      if (!roller.classList.contains('rest') && hero.classList.contains('is-painting')) { paintRun++; roller.style.transform = ''; roller.classList.add('rest'); finishPaint($('.coats', hero)); }
    });
  }

  /* ---------- Prova kulör: före/efter-reglage och kulörer ---------- */
  // Kulörnamnen är påhittade för demon (inga riktiga tillverkares koder).
  const KULORER = [
    { n: 'Hamnblå', c: '#2440C8', t: 'Klar, mättad blå. Vår egen favorit.' },
    { n: 'Natt', c: '#26355F', t: 'Mörk blå för en vägg som ska kännas djup.' },
    { n: 'Pildammsgrön', c: '#8FAE89', t: 'Dämpad salvia. Lugn i ett sovrum.' },
    { n: 'Ärtskida', c: '#B5BF78', t: 'Ljus gulgrön som gillar morgonsol.' },
    { n: 'Möllegul', c: '#E3B04B', t: 'Varm ockra som tål grått Malmöljus.' },
    { n: 'Slottsrosa', c: '#DDA59A', t: 'Rosa med lera i, inte söt.' },
    { n: 'Ribersborg', c: '#E6D7BD', t: 'Sandvit, varmare än vitt.' },
    { n: 'Kockumsgrå', c: '#7D868F', t: 'Kall stålgrå. Snygg mot trägolv.' },
  ];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const rgb = (a) => `rgb(${a.map((v) => Math.round(clamp(v, 0, 255))).join(',')})`;
  const trySec = $('#prova');
  const stage = $('#baStage');
  const handle = $('#baHandle');
  const swGrid = $('#swGrid');
  const swNow = $('#swNow');

  function setKulor(k) {
    const c = hex(k.c);
    // Väggen i fotot är ljusgrå, så kulören lyfts lite innan den multipliceras mot fotot.
    stage.style.setProperty('--wall', rgb(c.map((v) => v / 0.9 + 6)));
    const tint = c.map((v, i) => lerp(v, [250, 250, 247][i], 0.8));
    trySec.style.setProperty('--tint', rgb(tint));
    swNow.innerHTML = `<strong>${k.n}.</strong> ${k.t}`;
  }
  KULORER.forEach((k, i) => {
    const lab = d.createElement('label');
    lab.className = 'sw-o';
    lab.innerHTML = `<input type="radio" name="kulor" value="${i}"${i === 0 ? ' checked' : ''}><span class="sw-c" style="--c:${k.c}"></span><span class="sw-n">${k.n}</span>`;
    swGrid.appendChild(lab);
  });
  swGrid.addEventListener('change', (e) => {
    const k = KULORER[Number(e.target.value)];
    if (!k) return;
    setKulor(k);
    if (pos > 70) animatePos(pos, 30, 0.7);
  });
  setKulor(KULORER[0]);

  let pos = 50;
  let touched = false;
  function setPos(p) {
    pos = clamp(p, 0, 100);
    stage.style.setProperty('--p', `${pos}%`);
    handle.setAttribute('aria-valuenow', String(Math.round(pos)));
    handle.setAttribute('aria-valuetext', pos > 98 ? 'Inget målat, bara före' : pos < 2 ? 'Allt målat, bara efter' : `Gränsen ${Math.round(pos)} procent från vänster, ${Math.round(100 - pos)} procent målat`);
  }
  let animRun = 0;
  function animatePos(from, to, dur) {
    if (STILL) { setPos(to); return; }
    const run = ++animRun;
    let t = 0;
    let last = performance.now();
    const step = (now) => {
      if (run !== animRun) return;
      t += Math.min((now - last) / 1000, STEP_MAX);
      last = now;
      const p = clamp(t / dur);
      setPos(lerp(from, to, easeIO(p)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame((now) => { last = now; step(now); });
  }
  const fromEvent = (e) => {
    const r = stage.getBoundingClientRect();
    return ((e.clientX - r.left) / r.width) * 100;
  };
  let dragging = false;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true;
    touched = true;
    animRun++;
    stage.setPointerCapture(e.pointerId);
    handle.classList.add('is-drag');
    setPos(fromEvent(e));
  });
  stage.addEventListener('pointermove', (e) => { if (dragging) setPos(fromEvent(e)); });
  const endDrag = () => { dragging = false; handle.classList.remove('is-drag'); };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  handle.addEventListener('keydown', (e) => {
    const map = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -20, PageUp: 20 };
    let p = null;
    if (e.key in map) p = pos + map[e.key];
    else if (e.key === 'Home') p = 0;
    else if (e.key === 'End') p = 100;
    if (p === null) return;
    e.preventDefault();
    touched = true;
    animRun++;
    setPos(p);
  });
  setPos(50);
  // Första gången verktyget syns glider handtaget en gång, så att man ser att det går att dra.
  if (!STILL && 'IntersectionObserver' in window) {
    setPos(94);
    const io = new IntersectionObserver((ents) => {
      if (!ents.some((en) => en.isIntersecting)) return;
      io.disconnect();
      if (!touched) setTimeout(() => { if (!touched) animatePos(94, 42, 1.5); }, 250);
    }, { threshold: 0.6 });
    io.observe(stage);
  }

  /* ---------- Prislistan kommer fram rad för rad ---------- */
  const list = $('[data-list]');
  if (!STILL && 'IntersectionObserver' in window && list.getBoundingClientRect().top > innerHeight) {
    $$('li', list).forEach((li, i) => { li.style.transitionDelay = `${i * 70}ms`; });
    list.classList.add('is-armed');
    const io = new IntersectionObserver((ents) => {
      if (!ents.some((en) => en.isIntersecting)) return;
      io.disconnect();
      list.classList.add('is-in');
      setTimeout(() => list.classList.remove('is-armed'), 50);
    }, { threshold: 0.15 });
    io.observe(list);
  }

  /* ---------- Så går det till: linjen rullas fram med scrollen ---------- */
  const rollLine = $('#rollLine');
  const stList = $('.st-list');
  if (!STILL) {
    let ticking = false;
    const upd = () => {
      ticking = false;
      const r = stList.getBoundingClientRect();
      const p = clamp((innerHeight * 0.92 - r.top) / (r.height * 0.75 + innerHeight * 0.2));
      rollLine.style.setProperty('--prog', p.toFixed(4));
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
  }

  /* ---------- ROT-räknaren ----------
     Regler kontrollerade på skatteverket.se 2026-12-15:
     - "Så fungerar rotavdraget" (skatteverket.se/privat/fastigheterochbostad/rotarbeteochrutarbete/safungerarrotavdraget…):
       högst 30 procent av arbetskostnaden, rotavdraget högst 50 000 kr per person och år,
       rot och rut tillsammans högst 75 000 kr per person och år.
     - Bara arbetskostnaden ger avdrag (inte material, resor, maskiner m.m.).
     - "Ger arbetet rätt till rotavdrag?": målning, tapetsering och fasad i småhus ger avdrag.
       I bostadsrätt bara arbete inne i lägenheten.
     Exemplet är förenklat. Skatteverket avgör avdraget. */
  const ROT_ANDEL = 0.3;
  const ROT_TAK = 50000;
  const rArb = $('#rArb'); const rArbR = $('#rArbR');
  const rMat = $('#rMat'); const rMatR = $('#rMatR');
  const oRot = $('#oRot'); const oPay = $('#oPay'); const oSum = $('#oSum');
  const bPay = $('#bPay'); const bRot = $('#bRot');
  const parse = (v) => Number(String(v).replace(/[^\d]/g, '')) || 0;
  const shown = { rot: 12000, pay: 34000 };
  let numRun = 0;
  function showNums(rot, pay) {
    const run = ++numRun;
    const from = { ...shown };
    if (STILL) { shown.rot = rot; shown.pay = pay; oRot.textContent = kr(rot); oPay.textContent = kr(pay); return; }
    let t = 0;
    let last = performance.now();
    const step = (now) => {
      if (run !== numRun) return;
      t += Math.min((now - last) / 1000, STEP_MAX);
      last = now;
      const p = easeOut(clamp(t / 0.6));
      shown.rot = lerp(from.rot, rot, p);
      shown.pay = lerp(from.pay, pay, p);
      oRot.textContent = kr(shown.rot);
      oPay.textContent = kr(shown.pay);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame((now) => { last = now; step(now); });
  }
  function calc() {
    const arb = Math.min(parse(rArb.value), 2000000);
    const mat = Math.min(parse(rMat.value), 2000000);
    const pers = Number($('input[name="pers"]:checked').value);
    const rot = Math.min(Math.round(arb * ROT_ANDEL), ROT_TAK * pers);
    const pay = arb + mat - rot;
    showNums(rot, pay);
    bPay.style.flexGrow = String(pay);
    bRot.style.flexGrow = String(rot);
    const capped = arb * ROT_ANDEL > ROT_TAK * pers;
    oSum.textContent = `Totalt ${kr(arb + mat)}, varav arbete ${kr(arb)}.${capped ? ` Avdraget har nått taket på ${kr(ROT_TAK * pers)}.` : ''}`;
  }
  const pair = (txt, rng) => {
    rng.addEventListener('input', () => { txt.value = Number(rng.value).toLocaleString('sv-SE'); calc(); });
    txt.addEventListener('input', () => { const v = parse(txt.value); rng.value = String(Math.min(v, Number(rng.max))); calc(); });
    txt.addEventListener('blur', () => { txt.value = parse(txt.value).toLocaleString('sv-SE'); });
  };
  pair(rArb, rArbR);
  pair(rMat, rMatR);
  $('#rotForm').addEventListener('change', (e) => { if (e.target.name === 'pers') calc(); });
  $('#rotForm').addEventListener('submit', (e) => e.preventDefault());
  calc();

  /* ---------- Offertförfrågan i fyra steg (demo: inget skickas) ---------- */
  const qf = $('#qf');
  const panes = $$('.qf-pane', qf);
  const next = $('#qfNext');
  const back = $('#qfBack');
  const bar = $('#qfBar');
  const stepTxt = $('#qfStep');
  const done = $('#qfDone');
  const navBox = $('#qfNav');
  let step = 1;
  const vt = (fn) => { if (!STILL && d.startViewTransition) d.startViewTransition(fn); else fn(); };
  const setErr = (id, msg, field) => {
    const el = $(`#${id}`);
    el.textContent = msg;
    if (field) { field.classList.toggle('is-bad', !!msg); field.setAttribute('aria-invalid', msg ? 'true' : 'false'); }
  };
  function validate(s) {
    if (s === 1) {
      const ok = $$('input[name="vad"]:checked', qf).length > 0;
      setErr('qWhatErr', ok ? '' : 'Välj minst en sak som ska målas.');
      return ok ? null : $('input[name="vad"]', qf);
    }
    if (s === 2) {
      const ok = !!$('input[name="storlek"]:checked', qf);
      setErr('qSizeErr', ok ? '' : 'Välj ungefär hur stort jobbet är.');
      return ok ? null : $('input[name="storlek"]', qf);
    }
    if (s === 3) {
      const ok = !!$('input[name="nar"]:checked', qf);
      setErr('qWhenErr', ok ? '' : 'Välj när du vill att vi börjar.');
      return ok ? null : $('input[name="nar"]', qf);
    }
    if (s === 4) {
      const name = $('#qName'); const con = $('#qContact');
      let first = null;
      if (!name.value.trim()) { setErr('qNameErr', 'Skriv ditt namn.', name); first = first || name; } else setErr('qNameErr', '', name);
      const v = con.value.trim();
      const isMail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
      const isTel = v.replace(/[^\d]/g, '').length >= 7 && !/[a-zåäö@]/i.test(v);
      if (!v) { setErr('qContactErr', 'Skriv ett telefonnummer eller en e-postadress.', con); first = first || con; }
      else if (v.includes('@') && !isMail) { setErr('qContactErr', 'E-postadressen ser inte rätt ut. Kontrollera den.', con); first = first || con; }
      else if (!isMail && !isTel) { setErr('qContactErr', 'Skriv ett telefonnummer med minst sju siffror, eller en e-postadress.', con); first = first || con; }
      else setErr('qContactErr', '', con);
      return first;
    }
    return null;
  }
  function show(s) {
    step = s;
    panes.forEach((p) => { p.hidden = Number(p.dataset.step) !== s; });
    bar.style.transform = `scaleX(${s / 4})`;
    stepTxt.textContent = `Steg ${s} av 4`;
    back.hidden = s === 1;
    next.textContent = s === 4 ? 'Skicka förfrågan' : 'Nästa';
  }
  function focusPane() {
    const lg = $(`.qf-pane[data-step="${step}"] .qf-h`, qf);
    lg.setAttribute('tabindex', '-1');
    lg.focus({ preventScroll: true });
    const top = qf.getBoundingClientRect().top;
    if (top < 60 || top > innerHeight * 0.6) qf.scrollIntoView({ block: 'start', behavior: STILL ? 'auto' : 'smooth' });
  }
  qf.addEventListener('change', (e) => {
    if (e.target.name === 'vad') setErr('qWhatErr', '');
    if (e.target.name === 'storlek') setErr('qSizeErr', '');
    if (e.target.name === 'nar') setErr('qWhenErr', '');
    const c = e.target.closest('.chips'); if (c) c.classList.toggle('is-bad', false);
  });
  ['qName', 'qContact'].forEach((id) => $(`#${id}`).addEventListener('input', (e) => { if (e.target.classList.contains('is-bad')) validate(4); }));
  // Nästa är en submit-knapp, så Enter i ett fält tar också nästa steg.
  function goNext() {
    const bad = validate(step);
    $$('.chips', qf).forEach((c) => c.classList.toggle('is-bad', !!bad && c.contains(bad)));
    if (bad) { bad.focus(); return; }
    if (step < 4) { vt(() => show(step + 1)); focusPane(); return; }
    finish();
  }
  back.addEventListener('click', () => { vt(() => show(step - 1)); focusPane(); });
  qf.addEventListener('submit', (e) => { e.preventDefault(); goNext(); });

  const pics = $('#qPics');
  const thumbs = $('#qThumbs');
  const picsN = $('#qPicsN');
  const setPicsN = (n) => { picsN.textContent = n ? `${n} ${n === 1 ? 'bild vald' : 'bilder valda'}` : 'Inga bilder valda'; };
  pics.addEventListener('change', () => {
    thumbs.querySelectorAll('img').forEach((im) => URL.revokeObjectURL(im.src));
    thumbs.textContent = '';
    setPicsN(Math.min(pics.files.length, 8));
    [...pics.files].slice(0, 8).forEach((f, i) => {
      if (!f.type.startsWith('image/')) return;
      const im = d.createElement('img');
      im.src = URL.createObjectURL(f);
      im.alt = `Vald bild ${i + 1}`;
      im.width = 76; im.height = 76;
      thumbs.appendChild(im);
    });
  });

  function finish() {
    const vals = (n) => $$(`input[name="${n}"]:checked`, qf).map((i) => i.value).join(', ');
    const rows = [
      ['Måla', vals('vad')],
      ['Storlek', vals('storlek') + ($('#qArea').value.trim() ? `, ca ${parse($('#qArea').value)} m²` : '')],
      ['Start', vals('nar')],
      ['Bostad', vals('bostad') || 'Inte angivet'],
      ['Bilder', `${thumbs.querySelectorAll('img').length} st`],
      ['Namn', $('#qName').value.trim()],
      ['Kontakt', $('#qContact').value.trim()],
      ['Ort', $('#qPlace').value.trim() || 'Inte angivet'],
    ];
    const sum = $('#qfSum');
    sum.textContent = '';
    rows.forEach(([k, v]) => {
      const dt = d.createElement('dt'); dt.textContent = k;
      const dd = d.createElement('dd'); dd.textContent = v;
      sum.append(dt, dd);
    });
    $('#qfDemo').textContent = 'Demo – inget skickas. På en riktig sida hade förfrågan gått till firman, och du hade fått ett svar inom två arbetsdagar.';
    vt(() => {
      panes.forEach((p) => { p.hidden = true; });
      navBox.hidden = true;
      stepTxt.textContent = 'Klart';
      bar.style.transform = 'scaleX(1)';
      done.hidden = false;
    });
    setTimeout(() => { done.focus({ preventScroll: true }); qf.scrollIntoView({ block: 'start', behavior: STILL ? 'auto' : 'smooth' }); }, STILL ? 0 : 360);
  }
  $('#qfReset').addEventListener('click', () => {
    qf.reset();
    thumbs.querySelectorAll('img').forEach((im) => URL.revokeObjectURL(im.src));
    thumbs.textContent = '';
    setPicsN(0);
    done.hidden = true;
    navBox.hidden = false;
    show(1);
    focusPane();
  });
  show(1);
})();
