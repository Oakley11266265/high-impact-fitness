/* High Impact Fitness, concept v1 (ZEK Agency) */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  const fx = hasGsap && !reduced;
  if (fx) root.classList.add('fx');
  if (new URLSearchParams(location.search).has('slots')) root.classList.add('show-slots');
  if (hasGsap) {
    gsap.registerPlugin(ScrollTrigger);
    if (window.SplitText) gsap.registerPlugin(SplitText);
    ScrollTrigger.config({ ignoreMobileResize: true });
  }

  /* Barcodes */
  $$('svg.barcode').forEach((svg, n) => {
    let x = 11 + n * 7, pos = 0, out = '';
    const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
    while (pos < 160) {
      const w = 1 + Math.floor(rnd() * 3.2);
      if (pos + w > 160) break;
      out += `<rect x="${pos}" y="0" width="${w}" height="56"/>`;
      pos += w + 1 + Math.floor(rnd() * 2.5);
    }
    svg.innerHTML = out;
  });

  /* Live clock, gym time */
  const clockEls = $$('[data-clock]');
  const clockFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
  let clockFrozen = false;
  const tick = () => {
    const t = clockFmt.format(new Date()).replace(/\s/g, ' ');
    clockEls.forEach(el => { if (el.textContent !== t) el.textContent = t; });
  };
  tick();
  setInterval(() => { if (!clockFrozen) tick(); }, 10000);

  /* Smooth scroll */
  let lenis = null;
  if (fx && window.Lenis) {
    lenis = new Lenis({ lerp: 0.11 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const scrollToEl = (el, offset = 84) => {
    if (lenis) return lenis.scrollTo(el === 0 ? 0 : el, { offset: -offset, duration: 1.2 });
    const y = el === 0 ? 0 : el.getBoundingClientRect().top + scrollY - offset;
    scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  };

  /* Nav + mobile sheet */
  const navEl = $('.nav'), menuBtn = $('.nav__menu'), sheet = $('#sheet');
  let sheetOpen = false;
  const setInert = on => ['main', '.foot', '.dock'].forEach(s => { const el = $(s); if (el) el.inert = on; });
  function openSheet() {
    sheet.hidden = false; sheetOpen = true;
    menuBtn.setAttribute('aria-expanded', 'true'); menuBtn.textContent = 'Close';
    setInert(true); root.classList.add('no-scroll'); lenis && lenis.stop();
    navEl.classList.remove('is-hidden');
    const first = $('a', sheet); first && first.focus();
    if (fx) gsap.from($$('nav a, .cta, .sheet__foot', sheet), { y: 24, opacity: 0, duration: .5, stagger: .04, ease: 'power3.out' });
  }
  function closeSheet(returnFocus = true) {
    if (!sheetOpen) return;
    sheet.hidden = true; sheetOpen = false;
    menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.textContent = 'Menu';
    setInert(false); root.classList.remove('no-scroll'); lenis && lenis.start();
    if (returnFocus) menuBtn.focus();
  }
  menuBtn.addEventListener('click', () => (sheetOpen ? closeSheet() : openSheet()));
  addEventListener('keydown', e => { if (e.key === 'Escape' && sheetOpen) closeSheet(); });
  matchMedia('(min-width: 1024px)').addEventListener('change', e => e.matches && closeSheet(false));

  let lastY = 0;
  const onScrollY = y => {
    if (Math.abs(y - lastY) < 4) return;
    const hide = y > lastY && y > 260 && !sheetOpen && !navEl.contains(document.activeElement);
    navEl.classList.toggle('is-hidden', hide);
    lastY = y;
  };
  if (lenis) lenis.on('scroll', ({ scroll }) => onScrollY(scroll));
  else addEventListener('scroll', () => onScrollY(scrollY), { passive: true });

  /* In-page links */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    const hash = a.getAttribute('href');
    if (hash.length < 2) return;
    const target = hash === '#top' ? null : document.getElementById(hash.slice(1));
    if (hash !== '#top' && !target) return;
    e.preventDefault();
    if (a.dataset.plan) choosePlan(a.dataset.plan);
    closeSheet(false);
    scrollToEl(target || 0);
    history.pushState(null, '', hash);
    const f = target || $('#top');
    if (!f.hasAttribute('tabindex')) f.setAttribute('tabindex', '-1');
    f.focus({ preventScroll: true });
  });

  /* Background videos: lazy load, play only on screen, one global pause */
  const videos = $$('video.loop');
  let userPaused = reduced;
  const onScreen = new Set();
  const sync = v => {
    if (!userPaused && onScreen.has(v) && v.currentSrc) { const p = v.play(); p && p.catch(() => {}); }
    else v.pause();
  };
  const loadIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const v = e.target;
    if (v.dataset.src) { v.src = v.dataset.src; v.removeAttribute('data-src'); v.load(); }
    loadIO.unobserve(v);
  }), { rootMargin: '150% 0px' });
  const playIO = new IntersectionObserver(es => es.forEach(e => {
    e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target);
    sync(e.target);
  }), { threshold: 0.08 });
  videos.forEach(v => { loadIO.observe(v); playIO.observe(v); v.addEventListener('loadeddata', () => sync(v)); });
  const toggles = $$('.loop-toggle');
  const setToggles = () => toggles.forEach(b => {
    b.dataset.state = userPaused ? 'paused' : 'playing';
    b.setAttribute('aria-label', userPaused ? 'Play background videos' : 'Pause background videos');
  });
  toggles.forEach(b => b.addEventListener('click', () => { userPaused = !userPaused; setToggles(); videos.forEach(sync); }));
  setToggles();

  /* How it works: phone follows the steps */
  (() => {
    const phone = $('.phone'), steps = $$('.step');
    if (!phone || !steps.length) return;
    const set = n => { phone.dataset.screen = n; steps.forEach(s => s.classList.toggle('is-on', s.dataset.screen === String(n))); };
    set(1);
    const desk = matchMedia('(min-width: 1024px)');
    /* The step nearest the middle of the screen is lit, phone and text together.
       While the section is still inside the hero doorway it is always step 1. */
    const inner = $('.indoors__in');
    const pick = () => {
      if (!desk.matches) return;
      let best = steps[0];
      if (!(inner && inner.classList.contains('is-held'))) {
        let near = Infinity;
        steps.forEach(s => {
          const r = s.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - innerHeight / 2);
          if (d < near) { near = d; best = s; }
        });
      }
      if (phone.dataset.screen !== best.dataset.screen) set(best.dataset.screen);
    };
    let asked = false;
    const ask = () => { if (!asked) { asked = true; requestAnimationFrame(() => { asked = false; pick(); }); } };
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    document.addEventListener('doorway', ask); /* sent when the section leaves the doorway */
    let timer = null, seen = false;
    const play = () => {
      clearInterval(timer); timer = null;
      const held = inner && inner.classList.contains('is-held');
      if (held && !desk.matches) set(1); /* small screens: start at step 1 once through the doors */
      if (seen && !held && !desk.matches && !reduced) timer = setInterval(() => set((Number(phone.dataset.screen) % 3) + 1), 2600);
    };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; play(); }, { threshold: 0.4 }).observe(phone);
    document.addEventListener('doorway', play);
  })();

  /* ---------- Booking ---------- */
  const CLUB = 'a0RkeHArRTdyczR2NUF4NzJ4R2tFdz09';
  const product = id => `https://highimpactfitness.virtuagym.com/webshop/product?id=${id}&club=${CLUB}`;
  const PLANS = {
    week:    { name: 'Week pass', id: '7817ea6e5637fa5098a56c00d5d9af17c472', price: 15, kind: 'once', per: 'one time' },
    monthly: { name: 'Monthly', id: '462f85d9eab85512186bb6e0d234d496978a', price: 35, kind: 'monthly', per: 'a month' },
    duo:     { name: 'Duo', id: 'f7e181dd7a31033ea75c555da39cad97a4b4', price: 49, kind: 'monthly', per: 'a month for two' },
    m3:      { name: '3-month prepay', id: '4d1ea7a7fb89234a5615a01fcffc7a525428', price: 94, kind: 'term', months: 3, per: 'for 3 months' },
    m6:      { name: '6-month prepay', id: '5e6f9c4ae0c59084d49dad3b900e7163384e', price: 178, kind: 'term', months: 6, per: 'for 6 months' },
    m12:     { name: '12-month prepay', id: '717b8ab5f5dc0ba1c432e189a7626d1db69e', price: 336, kind: 'term', months: 12, per: 'for 12 months' }
  };
  const form = $('.bform');
  const fsteps = $$('.bstep', form);
  const prog = $$('.progress button');
  const btnNext = $('[data-next]', form), btnBack = $('[data-back]', form), payLink = $('[data-pay]', form);
  const nextLabel = $('[data-next-label]', form), termsBox = $('[data-terms]', form);
  const customBox = $('[data-custom]', form), dateIn = $('#start-date'), dateErr = $('#start-err');
  const startNote = $('[data-start-note]', form), checksEl = $('[data-checks]', form);
  const afterEl = $('[data-after]', form), duoNote = $('[data-duo-note]', form);
  const T = k => $(`[data-t="${k}"]`);
  let step = 1, reached = 1, summary = { a: '', b: '' };

  const D0 = new Date(); D0.setHours(0, 0, 0, 0);
  const daysIn = d => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const addMonths = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth() + n, 1); x.setDate(Math.min(d.getDate(), daysIn(x))); return x; };
  const same = (a, b) => a.getTime() === b.getTime();
  const fDay = d => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const fShort = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const fLong = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const money = n => '$' + n.toFixed(2);
  const whole = n => '$' + (Math.round(n * 100) % 100 ? n.toFixed(2) : Math.round(n));

  const tomorrow = addDays(D0, 1);
  const monday = addDays(D0, ((8 - D0.getDay()) % 7) || 7);
  const firstOf = new Date(D0.getFullYear(), D0.getMonth() + 1, 1);
  const STARTS = { today: D0, tomorrow, monday, first: firstOf };
  const chip = v => $(`input[name="start"][value="${v}"]`, form);
  chip('monday').nextElementSibling.textContent = fDay(monday);
  chip('first').nextElementSibling.textContent = fDay(firstOf);
  if (same(monday, tomorrow)) chip('monday').closest('label').hidden = true;
  if (same(firstOf, tomorrow)) chip('first').closest('label').hidden = true;
  dateIn.min = iso(D0); dateIn.max = iso(addDays(D0, 90));

  const val = n => (form.querySelector(`input[name="${n}"]:checked`) || {}).value;
  function current() {
    const planKey = val('plan') || 'monthly';
    const key = planKey === 'prepay' ? (val('term') || 'm12') : planKey;
    const sKey = val('start') || 'today';
    let s = STARTS[sKey] || null;
    if (sKey === 'custom') { s = dateIn.value ? new Date(dateIn.value + 'T00:00:00') : null; if (s && (isNaN(s) || s < D0)) s = null; }
    return { planKey, key, p: PLANS[key], sKey, s };
  }
  function quote({ p, s }) {
    const start = s || D0;
    const q = { first: p.price, firstNote: '', then: '', save: 0, cover: '', startText: same(start, D0) ? `today, ${fShort(start)}` : fDay(start) };
    if (p.kind === 'once') {
      q.firstNote = 'one time'; q.then = 'Nothing. It doesn’t renew.';
      q.cover = `${fDay(start)} to ${fDay(addDays(start, 6))}`;
    } else if (p.kind === 'monthly') {
      const dim = daysIn(start), d = start.getDate();
      if (d === 1) q.firstNote = 'full month of ' + start.toLocaleDateString('en-US', { month: 'long' });
      else {
        q.first = Math.round(p.price * (dim - d + 1) / dim * 100) / 100;
        q.firstNote = `${fShort(start)} to ${fShort(new Date(start.getFullYear(), start.getMonth(), dim))}`;
      }
      q.then = `${whole(p.price)} on the 1st of each month`;
    } else {
      const end = addDays(addMonths(start, p.months), -1);
      q.firstNote = `${p.months} months up front`; q.cover = `${fLong(start)} to ${fLong(end)}`;
      q.then = `Covered to ${fLong(end)}`; q.save = 35 * p.months - p.price;
    }
    return q;
  }
  function render() {
    const c = current(), q = quote(c), p = c.p;
    T('plan').textContent = p.name;
    T('price').textContent = whole(p.price);
    T('per').textContent = p.per;
    T('start').textContent = c.s ? (same(c.s, D0) ? 'Today, ' + fShort(c.s) : fDay(c.s)) : 'Pick a date';
    T('first').innerHTML = `${money(q.first)}<small>${q.firstNote}</small>`;
    T('then').textContent = q.then;
    $('[data-row="save"]').hidden = !q.save;
    T('save').textContent = q.save ? `${whole(q.save)} vs monthly` : '';
    termsBox.hidden = c.planKey !== 'prepay';
    customBox.hidden = c.sKey !== 'custom';
    payLink.href = product(p.id);
    duoNote.hidden = c.key !== 'duo';

    if (!c.s) startNote.textContent = 'Pick a start date to see your first charge.';
    else if (p.kind === 'once') startNote.textContent = `Your 7 days run ${q.cover}.`;
    else if (p.kind === 'term') startNote.textContent = `Your ${p.months} months run ${q.cover}.`;
    else if (c.s.getDate() === 1) startNote.textContent = `Your first charge is ${whole(p.price)} for the ${q.firstNote}. Then ${q.then}.`;
    else startNote.textContent = `Starting ${q.startText}, your first charge is about ${money(q.first)} for ${q.firstNote}. Then ${q.then}.`;

    const key = 'Your key arrives by email within 15 minutes of checkout. Check spam if it isn’t there.';
    const fee = 'No initiation fee. One annual fee is billed each June.';
    const cancel = 'Cancel by email at least 3 business days before the month ends. Holds are available by email too.';
    let checks;
    if (p.kind === 'once') checks = [`Week pass for ${whole(p.price)}, one time: ${q.cover}.`, 'It doesn’t renew, so there’s nothing to cancel.', key];
    else if (p.kind === 'monthly') checks = [
      `${p.name} membership${c.key === 'duo' ? ' for two people' : ''}, starting ${q.startText}.`,
      `First charge about ${money(q.first)}, then ${q.then}.`,
      ...(c.key === 'duo' ? ['After checkout, email us your partner’s name and email and we’ll add them.'] : []),
      fee, cancel, key];
    else checks = [`${p.months} months paid up front: ${whole(p.price)}, which works out to ${whole(p.price / p.months)} a month.`,
      `You save ${whole(q.save)} compared with paying monthly.`, `Covers ${q.cover}.`, fee, key];
    checksEl.innerHTML = checks.map(t => `<li>${t}</li>`).join('');

    T('live').textContent = `${p.name}, ${whole(p.price)} ${p.per}. First charge about ${money(q.first)}.`;
    summary = { a: `${p.name}, ${whole(p.price)} ${p.per}`, b: `First charge about ${money(q.first)}` };
    if (fx) gsap.fromTo(T('price'), { scale: 1.12 }, { scale: 1, duration: .45, ease: 'back.out(3)', overwrite: true });
    renderDock();
  }
  function startValid() {
    const c = current();
    if (c.sKey === 'custom' && !c.s) {
      dateErr.hidden = false; dateIn.setAttribute('aria-invalid', 'true');
      if (step !== 2) show(2, { focus: false });
      dateIn.focus();
      return false;
    }
    return true;
  }
  function show(n, { focus = true, scroll = true } = {}) {
    const prev = step;
    step = n; reached = Math.max(reached, n);
    fsteps.forEach(fs => { fs.hidden = Number(fs.dataset.step) !== n; });
    prog.forEach(b => {
      const k = Number(b.dataset.go);
      b.disabled = k > reached;
      if (k === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.classList.toggle('is-done', k !== n && k <= reached && k < reached + 1 && k < Math.max(n, reached));
    });
    btnBack.hidden = n === 1;
    btnNext.hidden = n === 3;
    payLink.hidden = n !== 3;
    nextLabel.textContent = n === 1 ? 'Next: start date' : 'Next: review';
    const fs = fsteps[n - 1];
    if (fx && prev !== n) gsap.fromTo(fs, { opacity: 0, x: n > prev ? 28 : -28 }, { opacity: 1, x: 0, duration: .45, ease: 'power3.out', clearProps: 'transform,opacity' });
    if (scroll) {
      const top = $('.booker').getBoundingClientRect().top;
      if (top < 70 || top > innerHeight * 0.6) scrollToEl($('.booker'), 96);
    }
    if (focus) $('.bstep__title', fs).focus({ preventScroll: true });
    renderDock();
  }
  function next() {
    if (step === 2 && !startValid()) return;
    show(Math.min(3, step + 1));
  }
  btnNext.addEventListener('click', next);
  btnBack.addEventListener('click', () => show(step - 1));
  prog.forEach(b => b.addEventListener('click', () => {
    const n = Number(b.dataset.go);
    if (n > reached || n === step) return;
    if (n === 3 && !startValid()) return;
    show(n);
  }));
  form.addEventListener('change', e => {
    if (e.target === dateIn || e.target.name === 'start') { dateErr.hidden = true; dateIn.removeAttribute('aria-invalid'); }
    render();
    if (e.target.name === 'start' && e.target.value === 'custom') dateIn.focus();
  });
  dateIn.addEventListener('input', render);
  form.addEventListener('submit', e => e.preventDefault());
  payLink.addEventListener('click', () => {
    afterEl.hidden = false;
    if (fx) gsap.from(afterEl, { y: 16, opacity: 0, duration: .5, ease: 'power3.out' });
    T('live').textContent = 'Checkout opened in a new tab.';
  });
  function choosePlan(k) {
    if (PLANS[k] && PLANS[k].kind === 'term') {
      form.querySelector('input[name="plan"][value="prepay"]').checked = true;
      form.querySelector(`input[name="term"][value="${k}"]`).checked = true;
    } else {
      const r = form.querySelector(`input[name="plan"][value="${k}"]`);
      if (r) r.checked = true; else return;
    }
    render();
    if (step !== 1) show(1, { focus: false, scroll: false });
  }

  /* Mobile dock */
  const dock = $('.dock'), dockBtn = $('.dock__btn');
  const vis = { hero: true, foot: false, bnav: false, join: false };
  function renderDock() {
    if (!dock) return;
    const show = !vis.hero && !vis.foot && !(vis.join && vis.bnav) && !sheetOpen;
    dock.classList.toggle('is-on', show);
    $('[data-dock="a"]').textContent = vis.join ? summary.a : 'Open 24/7';
    $('[data-dock="b"]').textContent = vis.join ? summary.b : 'Plans from $15';
    $('[data-dock="label"]').textContent = vis.join ? (step < 3 ? 'Next' : 'Checkout') : 'Join now';
  }
  const watch = (el, k, opts) => el && new IntersectionObserver(([e]) => { vis[k] = e.isIntersecting; renderDock(); }, opts).observe(el);
  watch($('.hero__ctas'), 'hero');
  watch($('.foot'), 'foot');
  watch($('.bnav'), 'bnav');
  watch($('#join'), 'join', { rootMargin: '-35% 0px -35% 0px' });
  dockBtn.addEventListener('click', e => {
    if (!vis.join) return;
    e.preventDefault();
    if (step < 3) next(); else payLink.click();
  });

  const qp = new URLSearchParams(location.search).get('plan');
  render();
  if (qp) choosePlan(qp);
  show(1, { focus: false, scroll: false });

  /* Trainer request: composes an email, nothing is sent from the page */
  (() => {
    const treq = $('#treq'); if (!treq) return;
    const EMAIL = { ken: 'ken@kr-personaltraining.com', lisa: 'evolvefitnesstraining@yahoo.com' };
    const NAME = { ken: 'Ken', lisa: 'Lisa' };
    $$('[data-trainer]').forEach(b => b.addEventListener('click', () => {
      const r = $(`input[name="trainer"][value="${b.dataset.trainer}"]`, treq);
      r.checked = true; scrollToEl(treq, 96); r.focus({ preventScroll: true });
    }));
    treq.addEventListener('submit', e => {
      e.preventDefault();
      const checks = [['t-name', v => v.trim().length > 1], ['t-email', v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())]];
      let bad = null;
      checks.forEach(([id, ok]) => {
        const inp = $('#' + id), err = $('#' + id + '-err'), wrong = !ok(inp.value);
        if (wrong) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
        err.hidden = !wrong;
        if (wrong && !bad) bad = inp;
      });
      if (bad) { bad.focus(); return; }
      const f = new FormData(treq), who = f.get('trainer');
      const phone = String(f.get('phone') || '').trim();
      const body = [
        `Hi ${NAME[who]},`, '', 'I’d like to set up personal training at High Impact Fitness.', '',
        `Goals: ${f.getAll('goal').join(', ') || 'Not sure yet'}`,
        `Best times: ${f.getAll('when').join(', ') || 'Flexible'}`, '',
        `Name: ${String(f.get('name')).trim()}`, `Email: ${String(f.get('email')).trim()}`,
        ...(phone ? [`Phone: ${phone}`] : [])
      ].join('\r\n');
      location.href = `mailto:${EMAIL[who]}?subject=${encodeURIComponent('Personal training request')}&body=${encodeURIComponent(body)}`;
      $('[data-treq-note]', treq).textContent = `Your email app should open with the request to ${NAME[who]}. If nothing opened, email ${EMAIL[who]}.`;
    });
  })();

  /* Footer wordmark fills the width */
  const fitWord = () => {
    const fit = $('.foot__fit'); if (!fit) return;
    const p = fit.parentElement, cs = getComputedStyle(p);
    fit.style.fontSize = '100px';
    const w = fit.getBoundingClientRect().width;
    const target = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (w) fit.style.fontSize = (100 * target / w * 0.995) + 'px';
  };
  fitWord();
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(fitWord, 150); });


  /* ---------- Scroll-driven films: scroll position sets the video time ---------- */
  const scrubs = [];
  const scrubber = v => { const o = { v, t: 0, c: 0 }; scrubs.push(o); return o; };
  const scrubVids = $$('video.scrub');
  if (!fx) scrubVids.forEach(v => { v.src = v.dataset.src; v.loop = true; if (!reduced) { const p = v.play(); p && p.catch(() => {}); } });
  else {
    // Download each film whole before it is needed, so seeking works on any host
    const fetchFilm = v => {
      if (v.dataset.loading) return; v.dataset.loading = '1';
      // 4K file for big/retina screens on a normal connection, 1080p otherwise
      const big = v.dataset.src4k && innerWidth * (devicePixelRatio || 1) >= 2400 && !(navigator.connection && navigator.connection.saveData);
      const url = big ? v.dataset.src4k : v.dataset.src;
      fetch(url).then(r => r.blob()).then(b => { v.src = URL.createObjectURL(b); }).catch(() => { v.src = url; });
    };
    const filmIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { fetchFilm(e.target); filmIO.unobserve(e.target); } }), { rootMargin: '250% 0px' });
    scrubVids.forEach(v => filmIO.observe(v));
    // iOS only paints frames of a video that has played once
    const prime = () => { scrubVids.forEach(v => { const p = v.play(); p && p.then(() => v.pause()).catch(() => {}); }); };
    addEventListener('touchstart', prime, { once: true, passive: true });
    const run = () => {
      scrubs.forEach(o => {
        const v = o.v; if (!v.duration || v.readyState < 1) return;
        o.c += (o.t - o.c) * 0.2;
        const tt = Math.min(o.c, 1) * (v.duration - 0.05);
        if (!v.seeking && Math.abs(v.currentTime - tt) > 0.008) v.currentTime = tt;
      });
    };
    gsap.ticker.add(run);
  }

  /* ---------- Motion (skipped for reduced motion or if GSAP is missing) ---------- */
  const intro = $('.intro');
  let introSeen = false;
  try { introSeen = sessionStorage.getItem('hi-intro') === '1'; sessionStorage.setItem('hi-intro', '1'); } catch (_) {}

  function heroIn() {
    if (!fx) return;
    clockFrozen = true;
    const splits = window.SplitText ? $$('.hero__line .split').map(l => new SplitText(l, { type: 'chars' })) : [];
    const chars = splits.flatMap(s => s.chars);
    const tl = gsap.timeline({ onComplete() { splits.forEach(s => s.revert()); clockFrozen = false; tick(); } });
    if (chars.length) tl.from(chars, { yPercent: 90, opacity: 0, rotation: 8, duration: .9, ease: 'power4.out', stagger: .028 });
    tl.from('.hero .sticker', { scale: 0, rotation: -25, duration: .8, ease: 'back.out(2.2)', stagger: .12 }, '-=.45')
      .from('.hero__side > *', { y: 18, opacity: 0, duration: .6, ease: 'power3.out', stagger: .08 }, '<')
      .from('.hero__screen', { opacity: 0, scale: 1.04, duration: 1, ease: 'power3.out' }, '<-.2');
  }

  if (!fx || introSeen || !intro) { intro && intro.remove(); heroIn(); }
  else {
    lenis && lenis.stop();
    gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete() { intro.remove(); lenis && lenis.start(); } })
      .from('.intro__word > span', { yPercent: 105, duration: .55, stagger: .07 })
      .from('.intro__reader', { autoAlpha: 0, y: 12, duration: .35 }, '-=.25')
      .fromTo('.intro__beam', { left: '4%' }, { left: '96%', duration: .6, ease: 'power1.inOut' })
      .to('.intro__s1, .intro__s2', { yPercent: -100, duration: .25 }, '-=.05')
      .to('.intro__reader', { autoAlpha: 0, duration: .2 }, '+=.25')
      .to('.intro__door--l', { xPercent: -101, duration: .85, ease: 'power4.inOut' }, '<')
      .to('.intro__door--r', { xPercent: 101, duration: .85, ease: 'power4.inOut' }, '<')
      .add(heroIn, '-=.5');
  }

  if (fx) {
    /* Hero film: the card opens into a full-bleed letterboxed screen, then holds */
    const hero = $('.hero'), film = $('.hero__film'), screen = $('.hero__screen');
    const geo = () => {
      const W = film.offsetWidth, H = film.offsetHeight;
      const g = parseFloat(getComputedStyle(hero).paddingLeft) || 16;
      const R = parseFloat(getComputedStyle(root).getPropertyValue('--film-ratio')) || 2.35;
      const cardH = Math.min((W - 2 * g) / R, H), screenH = H; /* screen fills the frame: no letterbox bars */
      return { g, bottom: Math.max(0, H - cardH), shift: -(H - screenH) / 2 };
    };
    let G = geo();
    ScrollTrigger.addEventListener('refreshInit', () => { G = geo(); });
    gsap.timeline({ scrollTrigger: { trigger: film, start: 0, end: 'top top', scrub: .35, invalidateOnRefresh: true } })
      .fromTo(film, { clipPath: () => `inset(0px ${G.g}px ${G.bottom}px ${G.g}px round 28px)` }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', ease: 'none' }, 0)
      .fromTo(screen, { y: () => G.shift }, { y: 0, ease: 'none' }, 0);
    const heroScrub = scrubber($('.hero__screen video'));
    const doorway = (() => {
      /* Outline of the open doors, film frames 50 to 98 at 24 a second; the file runs at 48 (x, y as fractions of the 16:9 picture) */
      const DOOR = [[0.5014,0.3554,0.5034,0.3554,0.5034,0.7108,0.5014,0.7108],[0.4982,0.3534,0.5072,0.355,0.5067,0.7108,0.4976,0.7108],[0.4949,0.3515,0.5111,0.3547,0.51,0.7108,0.4937,0.7108],[0.4917,0.3495,0.5149,0.3543,0.5134,0.7108,0.49,0.7108],[0.489,0.3469,0.5187,0.3537,0.5167,0.7108,0.4871,0.7108],[0.4868,0.3434,0.5222,0.3515,0.5201,0.7108,0.485,0.7108],[0.4849,0.3389,0.5254,0.3469,0.5234,0.7108,0.4832,0.7108],[0.4832,0.3337,0.5287,0.3407,0.5267,0.7108,0.4817,0.7108],[0.4815,0.328,0.532,0.3336,0.5302,0.7108,0.4802,0.7108],[0.4797,0.3221,0.5356,0.3263,0.5338,0.7108,0.4786,0.7108],[0.4775,0.3163,0.5397,0.3197,0.5378,0.7108,0.4766,0.7108],[0.475,0.3104,0.5444,0.3135,0.5422,0.7109,0.4741,0.7109],[0.4722,0.3042,0.5498,0.3071,0.5469,0.7112,0.4712,0.7112],[0.4692,0.2978,0.5556,0.3006,0.552,0.7118,0.468,0.7117],[0.466,0.2911,0.5617,0.2939,0.5573,0.7124,0.4645,0.7124],[0.4627,0.2842,0.5679,0.2873,0.5628,0.7133,0.461,0.7132],[0.4594,0.2772,0.5741,0.2806,0.5684,0.7142,0.4574,0.7142],[0.456,0.27,0.5806,0.2739,0.5744,0.716,0.4538,0.7162],[0.4527,0.2626,0.5875,0.2671,0.581,0.7191,0.4501,0.7199],[0.4492,0.2549,0.5945,0.2603,0.5878,0.7231,0.4462,0.7249],[0.4456,0.2469,0.6015,0.2534,0.5945,0.7279,0.4422,0.7307],[0.4416,0.2385,0.6082,0.2466,0.6009,0.7329,0.438,0.7369],[0.4374,0.2296,0.6143,0.2398,0.6067,0.738,0.4335,0.7431],[0.4326,0.2203,0.6199,0.2333,0.6118,0.7432,0.4289,0.7496],[0.4274,0.2107,0.6251,0.2274,0.6167,0.749,0.4241,0.757],[0.4218,0.2004,0.6301,0.2214,0.6213,0.7554,0.4191,0.7651],[0.4158,0.1893,0.635,0.215,0.6258,0.7622,0.4137,0.7738],[0.4095,0.177,0.6399,0.2077,0.6301,0.7694,0.408,0.7829],[0.4029,0.1632,0.6449,0.199,0.6344,0.7771,0.402,0.7924],[0.396,0.1466,0.6498,0.188,0.6385,0.7854,0.3954,0.8022],[0.3888,0.1266,0.6546,0.1746,0.6422,0.7943,0.3882,0.8125],[0.381,0.1042,0.6593,0.159,0.6459,0.804,0.3805,0.8234],[0.3728,0.0807,0.6642,0.1415,0.6496,0.8143,0.3724,0.8352],[0.3642,0.0569,0.6696,0.1224,0.6537,0.8252,0.3639,0.848],[0.3551,0.034,0.6755,0.102,0.6583,0.8366,0.3551,0.8621],[0.3457,0.0116,0.682,0.0778,0.6633,0.8482,0.346,0.8778],[0.3359,-0.0114,0.6889,0.0483,0.6687,0.8598,0.3367,0.8952],[0.3256,-0.0345,0.6966,0.016,0.6746,0.8723,0.3268,0.9144],[0.3142,-0.0575,0.7051,-0.0171,0.6812,0.8864,0.3162,0.9356],[0.3015,-0.0801,0.7149,-0.0487,0.6888,0.9026,0.3047,0.959],[0.2872,-0.102,0.7262,-0.0765,0.6975,0.9217,0.292,0.9846],[0.2699,-0.1222,0.7407,-0.0997,0.7085,0.9465,0.2779,1.0146],[0.249,-0.141,0.7591,-0.12,0.7223,0.9786,0.2623,1.0501],[0.2256,-0.1599,0.7806,-0.1399,0.7388,1.0167,0.2448,1.0895],[0.2003,-0.1804,0.804,-0.1615,0.7577,1.0594,0.2251,1.1311],[0.1743,-0.2041,0.8286,-0.1871,0.7788,1.1053,0.203,1.1733],[0.1462,-0.2334,0.8559,-0.2197,0.806,1.1597,0.1754,1.2174],[0.1153,-0.2679,0.8868,-0.2586,0.8401,1.2245,0.1418,1.2644],[0.0833,-0.3045,0.9193,-0.3,0.8771,1.2935,0.1058,1.3127]];
      const F0 = 50, F1 = 98, FADE = 89, FPS = 24;
      const after = $('.indoors'), inner = $('.indoors__in'), v = $('.hero__screen video');
      const clamp = (x, a, b) => Math.min(Math.max(x, a), b), smooth = x => x * x * (3 - 2 * x);
      let shown = 0, p = 0, last = '', held = false;
      /* While the film is pinned the section is held at the top of the screen, then it drops back into the page */
      const hold = on => {
        if (on === held) return;
        held = on;
        after.style.height = on ? inner.offsetHeight + 'px' : '';
        inner.classList.toggle('is-held', on);
        document.dispatchEvent(new Event('doorway'));
      };
      ScrollTrigger.addEventListener('refreshInit', () => { hold(false); last = ''; });
      /* Follow the frame that is really on screen, so the hole never drifts off the doors */
      if (v.requestVideoFrameCallback) {
        const cb = (_, m) => { shown = m.mediaTime; v.requestVideoFrameCallback(cb); };
        v.requestVideoFrameCallback(cb);
      } else gsap.ticker.add(() => { shown = v.currentTime; });
      const paint = () => {
        const at = v.readyState > 1 ? shown * FPS : Math.min(p / .9, 1) * F1;
        const f = p >= .999 ? F1 : p <= 0 ? 0 : clamp(at + .01, 0, F1);
        hold(pin.isActive && f > F0 + .5);
        const W = film.offsetWidth, H = film.offsetHeight, glide = clamp(heroScrub.c, 0, 1) * F1, key = f.toFixed(2) + '|' + glide.toFixed(2) + '|' + W + '|' + H;
        if (key === last) return;
        last = key;
        const open = f > F0 + .5, done = f >= F1 - 1;
        after.style.opacity = open ? 1 : 0;
        after.style.pointerEvents = done ? '' : 'none';
        film.style.opacity = f <= FADE ? 1 : 1 - smooth(clamp((f - FADE) / (F1 - 1 - FADE), 0, 1));
        film.style.visibility = done ? 'hidden' : '';
        film.style.backgroundColor = open ? 'transparent' : '';
        if (!open || done) {
          screen.style.clipPath = inner.style.transform = inner.style.transformOrigin = '';
          return;
        }
        const i = Math.min(Math.floor(f) - F0, DOOR.length - 2), k = f - Math.floor(f), s = Math.max(W / 16, H / 9);
        const pt = n => {
          const q = DOOR[i][n] + (DOOR[i + 1][n] - DOOR[i][n]) * k;
          return (n % 2 ? H / 2 + (q - .5) * 9 * s : W / 2 + (q - .5) * 16 * s).toFixed(1) + 'px';
        };
        const hole = [0, 1, 2, 3, 0].map(n => pt(n * 2) + ' ' + pt(n * 2 + 1)).join(', ');
        screen.style.clipPath = `polygon(evenodd, 0px 0px, ${W}px 0px, ${W}px ${H}px, 0px ${H}px, 0px 0px, ${hole}, 0px 0px)`;
        /* The page inside grows with the scroll itself, not one step per film frame */
        const g = clamp((glide - F0) / (F1 - 1 - F0), 0, 1);
        inner.style.transformOrigin = `50% ${Math.round(H * .46)}px`;
        inner.style.transform = `scale(${(.15 + .85 * Math.pow(g, 1.5)).toFixed(4)})`;
      };
      let pin = { isActive: false };
      gsap.ticker.add(paint);
      return { set: st => { pin = st; p = st.progress; } };
    })();
    gsap.timeline({ scrollTrigger: {
      trigger: film, start: 'top top', end: '+=220%', pin: true, scrub: .5, anticipatePin: 1,
      onUpdate: self => { heroScrub.t = Math.min(self.progress / .9, 1); doorway.set(self); },
      onRefresh: self => doorway.set(self)
    } })
      .from('.hero__over span', { yPercent: 120, opacity: 0, duration: .5, stagger: .12, ease: 'power3.out' }, 0)
      .to('.hero__over', { opacity: 0, duration: .4 }, .9)
      .to({}, { duration: 1.6 });

    /* Tagline band: loops, speeds up and reverses with scroll */
    const loop = gsap.to('.band__track', { xPercent: -100 / 3, duration: 28, ease: 'none', repeat: -1 });
    ScrollTrigger.create({
      trigger: '.band', start: 'top bottom', end: 'bottom top',
      onToggle: self => (self.isActive ? loop.play() : loop.pause()),
      onUpdate(self) {
        const v = Math.min(Math.abs(self.getVelocity()) / 500, 5);
        gsap.to(loop, { timeScale: self.direction * (1 + v), duration: .2, overwrite: true });
        gsap.to(loop, { timeScale: 1, duration: 1.2, delay: .25, ease: 'power2.out' });
      }
    });

    /* Section headlines rise in once */
    if (window.SplitText) $$('.display').forEach(h => {
      if (h.closest('.indoors')) return; /* already visible through the doors */
      const s = new SplitText(h, { type: 'words,chars' });
      gsap.from(s.chars, { yPercent: 70, opacity: 0, rotation: 6, duration: .75, ease: 'power3.out', stagger: .016, scrollTrigger: { trigger: h, start: 'top 86%', once: true } });
    });

    /* Zones and reviews are dealt in */
    /* The floor: one pinned screen; scrolling plays each shot, then fades to the next */
    (() => {
      const reel = $('.reel'); if (!reel) return;
      const chs = $$('.reel__ch', reel), dots = $$('.reel__dots li', reel), n = chs.length;
      const sc = chs.map(ch => scrubber($('video', ch)));
      const FADE = .14;
      const paint = p => {
        const x = Math.min(p * n, n - 1e-4), i = Math.floor(x), local = x - i;
        chs.forEach((ch, k) => {
          let o = 0;
          if (k === i) o = 1;
          else if (k === i + 1 && local > 1 - FADE) o = (local - (1 - FADE)) / FADE;
          ch.style.opacity = o; ch.classList.toggle('is-on', k === i);
          sc[k].t = k < i ? 1 : k === i ? local : 0;
        });
        dots.forEach((d, k) => d.style.setProperty('--p', k < i ? 1 : k === i ? local : 0));
      };
      paint(0);
      ScrollTrigger.create({ trigger: reel, start: 'top top', end: () => '+=' + innerHeight * n * 0.95, pin: true, scrub: true, anticipatePin: 1, onUpdate: self => paint(self.progress) });
    })();
    gsap.set('.quote', { opacity: 0 });
    ScrollTrigger.batch('.quote', {
      start: 'top 90%', once: true,
      onEnter: b => gsap.fromTo(b, { y: 90, rotation: i => (i % 2 ? 9 : -9), opacity: 0 }, { y: 0, rotation: 0, opacity: 1, duration: 1, ease: 'back.out(1.4)', stagger: .1 })
    });
    gsap.from('.join .sticker--c', { scale: 0, rotation: -30, duration: .8, ease: 'back.out(2.4)', scrollTrigger: { trigger: '.join', start: 'top 70%', once: true } });

    /* Night film opens like a curtain */
    gsap.fromTo('.night__film', { clipPath: 'inset(7% 4% 7% 4% round 32px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: '.night__film', start: 'top bottom', end: 'top top', scrub: .4 } });

    /* Footer: pulse line draws, wordmark rises */
    gsap.fromTo('.foot__pulse', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'top 25%', scrub: .5 } });
    if (window.SplitText) {
      const w = new SplitText('.foot__fit', { type: 'chars' });
      gsap.from(w.chars, { yPercent: 100, duration: .9, ease: 'power4.out', stagger: .035, scrollTrigger: { trigger: '.foot__word', start: 'top 95%', once: true } });
    }
  }


  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { fitWord(); hasGsap && ScrollTrigger.refresh(); });
})();
