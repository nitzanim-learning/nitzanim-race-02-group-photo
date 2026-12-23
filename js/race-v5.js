'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const station = '02';
  const keys = id => `nitzanim_v1_station${id}_complete`;
  const map = $('race-map');
  const stops = [...map.querySelectorAll('.map-stop')];
  let chosen = null;
  let sessionComplete = false;
  let saveFailed = false;
  let toastTimer;

  function renderMap() {
    let unavailable = false;
    let count = 0;
    let detail = '';
    for (const stop of stops) {
      const id = stop.dataset.stop;
      let done = id === station && sessionComplete;
      try { done ||= ['true', '1'].includes(localStorage.getItem(keys(id))); }
      catch { unavailable = true; }
      if (done) count++;
      const name = `תחנה ${Number(id)}${id === station ? ' (כאן)' : ''}`;
      const state = done ? 'הושלמה' : id === station ? 'אתן כאן' : unavailable ? 'מצב לא זמין' : 'לא הושלמה';
      stop.dataset.done = String(done);
      stop.setAttribute('aria-label', `${name}: ${state}`);
      stop.setAttribute('aria-pressed', String(chosen === id));
      stop.disabled = false;
      if (chosen === id) detail = `${name}: ${state}.`;
    }
    $('map-count').textContent = `${count}/6`;
    const message = $('map-message');
    message.dataset.state = unavailable || saveFailed ? 'error' : count ? 'ready' : 'empty';
    const summary = unavailable || saveFailed
      ? 'אי אפשר לשמור או לקרוא את מצב המרוץ במכשיר. אפשר להמשיך בתחנה.'
      : count ? `${count} מתוך 6 תחנות הושלמו במכשיר הזה.` : 'עוד לא סומנו תחנות שהושלמו במכשיר הזה.';
    const next = [detail, summary].filter(Boolean).join(' ');
    if (message.textContent !== next) message.textContent = next;
    map.setAttribute('aria-busy', 'false');
  }
  for (const stop of stops) stop.addEventListener('click', () => {
    chosen = chosen === stop.dataset.stop ? null : stop.dataset.stop;
    renderMap();
  });
  window.addEventListener('storage', event => {
    if (event.key === null || /^nitzanim_v1_station0[1-6]_complete$/.test(event.key)) renderMap();
  });
  for (const event of ['pageshow', 'race:station-complete']) window.addEventListener(event, renderMap);
  renderMap();

  function notify(text) {
    const toast = $('race-toast');
    clearTimeout(toastTimer);
    toast.textContent = text;
    toastTimer = setTimeout(() => { toast.textContent = ''; }, 3500);
  }

  const sound = $('sound-toggle');
  const Audio = window.AudioContext || window.webkitAudioContext;
  let audio;
  let audible = false;
  let intent = 0;
  function showSound() {
    sound.hidden = !Audio;
    sound.setAttribute('aria-pressed', String(audible));
    $('sound-label').textContent = audible ? 'צליל פעיל' : 'צליל כבוי';
    sound.querySelector('path').setAttribute('d', audible
      ? 'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m2-11q7 7 0 14'
      : 'M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6');
  }
  function mute() {
    intent++;
    audible = false;
    audio?.suspend().catch(() => {});
    showSound();
  }
  function beep(success = false) {
    if (!audible || reduced.matches || audio?.state !== 'running') return;
    const now = audio.currentTime;
    const victory = success === 'victory';
    const tune = victory ? [523.25, 659.25, 783.99, 1046.5] : success ? [392, 523] : [440];
    for (const [index, pitch] of tune.entries()) {
      const at = now + index * (victory ? 0.09 : 0.075);
      const length = victory && index === tune.length - 1 ? 0.19 : 0.11;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.type = 'sine';
      tone.frequency.value = pitch;
      gain.gain.setValueAtTime(0.001, at);
      gain.gain.exponentialRampToValueAtTime(0.045, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, at + length - 0.005);
      tone.connect(gain).connect(audio.destination);
      tone.start(at);
      tone.stop(at + length);
    }
  }
  showSound();
  sound.addEventListener('click', async event => {
    if (!event.isTrusted) return;
    if (audible) { mute(); return; }
    if (reduced.matches) { notify('צלילי התחנה כבויים כשמופעלת הפחתת תנועה במכשיר.'); return; }
    const request = ++intent;
    try {
      audio ||= new Audio();
      await audio.resume();
      if (request !== intent || reduced.matches || document.hidden) return;
      audible = true;
      showSound();
      beep();
    } catch { notify('לא ניתן להפעיל צלילים במכשיר הזה.'); }
  });
  reduced.addEventListener?.('change', () => { if (reduced.matches) mute(); });
  window.addEventListener('pagehide', mute);

  const spark = $('race-spark');
  let raf;
  function endSpark() {
    cancelAnimationFrame(raf);
    spark.hidden = true;
  }
  function celebrate() {
    if (reduced.matches || document.hidden) return;
    const ctx = spark.getContext('2d');
    if (!ctx) return;
    endSpark();
    const w = innerWidth, h = innerHeight;
    const scale = Math.min(1.5, devicePixelRatio);
    spark.width = Math.round(w * scale);
    spark.height = Math.round(h * scale);
    ctx.scale(scale, scale);
    spark.hidden = false;
    let start = null;
    function frame(now) {
      if (reduced.matches || document.hidden) { endSpark(); return; }
      start ??= now;
      const p = (now - start) / 520;
      if (p >= 1) { endSpark(); return; }
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = (1 - p) * 0.7;
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8, r = (36 + i % 3 * 17) * (0.3 + p);
        ctx.fillStyle = ['#ffd700', '#a7edb2', '#fffaf1'][i % 3];
        ctx.fillRect(w / 2 + Math.cos(angle) * r, h * 0.65 + Math.sin(angle) * r, 3, 3);
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  }
  window.addEventListener('pagehide', endSpark);
  document.addEventListener('visibilitychange', () => { if (document.hidden) endSpark(); });

  function stageChange(panel, update, after = () => {}) {
    if (!reduced.matches && typeof document.startViewTransition === 'function' && !document.hidden) {
      const transition = document.startViewTransition(update);
      transition.finished.then(after, after);
    } else {
      update();
      if (!reduced.matches) panel.classList.add('v4-enter');
      after();
    }
  }
  for (const id of ['studio-panel', 'finish-panel']) {
    $(id).addEventListener('animationend', event => {
      if (event.target === $(id)) $(id).classList.remove('v4-enter');
    });
  }

  const reflection = $('reflection-dialog');
  $('reflection-open').addEventListener('click', () => {
    if (reflection.open) return;
    $('reflection-prompt').textContent = $('station-reflection').textContent;
    reflection.showModal();
  });
  $('reflection-close').addEventListener('click', () => reflection.close());

  function markComplete() {
    if (sessionComplete || stops.find(el => el.dataset.stop === station)?.dataset.done === 'true') return;
    sessionComplete = true;
    try { localStorage.setItem(keys(station), 'true'); }
    catch { saveFailed = true; }
    renderMap();
    const badge = stops.find(el => el.dataset.stop === station);
    if (!reduced.matches) {
      badge.dataset.badge = 'new';
      setTimeout(() => { delete badge.dataset.badge; }, 500);
      try { navigator.vibrate?.(45); } catch { /* Optional on supported hardware. */ }
    }
    void reportCompletion();
    notify(saveFailed ? 'תחנה 02 הושלמה, אך לא ניתן לשמור את ההתקדמות לאחר סגירה.' : 'תחנה 02 הושלמה ונוספה למפת המרוץ.');
    beep('victory');
    celebrate();
  }
  function normalizedTeam() {
    try {
      let value = localStorage.getItem('nitzanim_v1_team_name') || '';
      try { value = JSON.parse(value); } catch { /* Plain text is supported. */ }
      return typeof value === 'string' ? Array.from(value.replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, '').trim()).slice(0, 48).join('') : '';
    } catch { return ''; }
  }
  function welcome() {
    const name = normalizedTeam();
    $('v5-greeting').textContent = name ? `ניצי: צוות ${name}, הגעתן לקליק הקבוצתי!` : 'ניצי: ברוכות הבאות לקליק הקבוצתי!';
  }
  function elapsed() {
    let start = NaN;
    try {
      const name = localStorage.getItem('nitzanim_v1_team_name');
      const raw = name && name === localStorage.getItem('nitzanim_v1_hub_registered_team') && localStorage.getItem('nitzanim_v1_start_time');
      if (raw) {
        let value = raw;
        try { value = JSON.parse(raw); } catch { /* ISO strings may be stored directly. */ }
        if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
        start = typeof value === 'number' ? (value > 1e11 ? value : value * 1000) : typeof value === 'string' ? Date.parse(value) : NaN;
      }
    } catch { /* The clock is optional. */ }
    const timer = $('race-timer');
    const started = Number.isFinite(start) && start > 0 && start <= Date.now();
    const allSaved = window.RaceFreeEntry?.showLocalFinish(started);
    timer.hidden = !started || allSaved;
    if (timer.hidden) { $('race-elapsed').textContent = ''; return; }
    const seconds = Math.floor((Date.now() - start) / 1000);
    const pad = n => String(n).padStart(2, '0');
    $('race-elapsed').textContent = [pad(Math.floor(seconds / 3600)), pad(Math.floor(seconds / 60) % 60), pad(seconds % 60)].join(':');
  }
  welcome();
  elapsed();
  window.addEventListener('race:registration', () => { welcome(); elapsed(); });
  for (const event of ['race:station-complete', 'pageshow']) window.addEventListener(event, elapsed);
  setInterval(() => { if (!document.hidden) elapsed(); }, 1000);
  window.addEventListener('storage', event => {
    if (event.key === 'nitzanim_v1_team_name' || event.key === null) welcome();
    if (event.key === null || /^nitzanim_v1_(team_name|start_time|hub_registered_team|station0[1-6]_complete)$/.test(event.key)) elapsed();
  });

  const splash = $('station-splash');
  let first = false;
  try {
    const key = 'nitzanim_v5_02_splash';
    if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, '1'); first = true; }
  } catch { /* Avoid repeating the overlay when session storage is blocked. */ }
  if (first && !reduced.matches) {
    splash.hidden = false;
    function hideSplash() {
      splash.hidden = true;
      if (document.activeElement === $('splash-skip')) $('brand').focus({preventScroll: true});
    }
    $('splash-skip').addEventListener('click', hideSplash);
    splash.addEventListener('click', hideSplash);
    document.addEventListener('keydown', event => {
      if (!splash.hidden && (event.key === 'Escape' || event.key === 'Tab')) hideSplash();
    });
    reduced.addEventListener?.('change', () => { if (reduced.matches) hideSplash(); });
    setTimeout(hideSplash, 1080);
  }

  const onlineCount = $('global-count');
  const progressURL = "https://dqskpereaqhyyqgpgmkz.supabase.co/rest/v1/race_progress";
  // This is the existing public, browser-facing publishable key from station 04, not a secret.
  const publicKey = "sb_publishable_a5njpQB-JT1mu4XW_8jHSw_cD2bUQ7f";
  let countVersion = 0;
  let countRequest;
  function pauseOnlineCount() { countVersion++; countRequest?.abort(); }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseOnlineCount();
    else if (map.open) void refreshGlobal();
  });
  async function refreshGlobal() {
    if (!navigator.onLine || document.hidden || !$('studio-panel').hidden || countRequest) return;
    const current = ++countVersion;
    const controller = countRequest = new AbortController();
    try {
      const rows = new Map();
      // PostgREST limits each page. An id cursor handles busy races without duplicate offsets.
      let last = null;
      for (let page = 0; page < 20; page++) {
        if (current !== countVersion || !$('studio-panel').hidden || !navigator.onLine) return;
        const url = new URL(progressURL);
        url.searchParams.set('select', 'id,team_name,station');
        url.searchParams.set('order', 'id.asc');
        url.searchParams.set('limit', '1000');
        if (last !== null) url.searchParams.set('id', `gt.${last}`);
        const response = await fetch(url, {headers: {apikey: publicKey}, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(2500)])});
        if (!response.ok) return;
        const batch = await response.json();
        if (!Array.isArray(batch)) return;
        for (const row of batch) {
          if (typeof row.team_name !== 'string' || !Number.isInteger(row.station) || row.station < 1 || row.station > 6) continue;
          if (!rows.has(row.team_name)) rows.set(row.team_name, new Set());
          rows.get(row.team_name).add(row.station);
        }
        if (batch.length < 1000) {
          if (current === countVersion && navigator.onLine) {
            const count = [...rows.values()].filter(set => set.size === 6).length;
            onlineCount.textContent = count === 1 ? 'קבוצה אחת כבר סיימה את המרוץ' : `${count} קבוצות כבר סיימו את המרוץ`;
            onlineCount.hidden = false;
          }
          return;
        }
        last = batch.at(-1)?.id;
        if (!Number.isSafeInteger(last)) return;
      }
    } catch { /* Offline or unavailable: never blocks the station. */ }
    finally { if (countRequest === controller) countRequest = undefined; }
  }
  map.addEventListener('toggle', () => { if (map.open) void refreshGlobal(); else pauseOnlineCount(); });
  setInterval(() => { if (map.open) void refreshGlobal(); }, 30000);
  window.addEventListener('offline', () => { pauseOnlineCount(); onlineCount.hidden = true; });
  window.addEventListener('online', () => { if (map.open) void refreshGlobal(); });
  async function reportCompletion() {
    window.dispatchEvent(new Event('race:station-complete'));
    if (!navigator.onLine) return;
    try {
      await fetch(progressURL, {
        method: 'POST', headers: {apikey: publicKey, 'Content-Type': 'application/json', Prefer: 'return=minimal'},
        body: JSON.stringify({team_name: window.RaceFreeEntry?.progressTeam() || 'קבוצה', station: Number(station)}),
        signal: AbortSignal.timeout(2500)
      });
    } catch { /* Online-only scoreboard, no retry or failure UI. */ }
  }

  const questions = [
    ['מה מאפשר לכרטיס להישאר פרטי?', ['שמירה רק במכשיר', 'העלאה לקיר', 'שליחה אוטומטית'], 0],
    ['איך נקרא סיפור שמורכב משלוש תמונות?', ['בומרנג', 'טריפטיך', 'תמונת שער'], 1],
    ['מה עושים לפני שמצלמים משתתפת?', ['מצלמים בלי לשאול', 'מבקשים הסכמה רק אחרי', 'מבקשים את הסכמתה'], 2]
  ];
  const quiz = $('trivia-dialog'), next = $('next');
  let ticking, answering, leaving = false, quizDone = false;
  function goNext() {
    if (leaving) return;
    leaving = true;
    clearInterval(ticking);
    clearTimeout(answering);
    if (quiz.open) quiz.close();
    const navigate = () => { location.href = next.href; };
    if (reduced.matches) { navigate(); return; }
    try { document.body.classList.add('v5-tunnel'); setTimeout(navigate, 300); } catch { navigate(); }
  }
  window.addEventListener('pageshow', () => { leaving = false; document.body.classList.remove('v5-tunnel'); });
  next.addEventListener('click', event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    if (quizDone || typeof quiz.showModal !== 'function') { goNext(); return; }
    quizDone = true;
    const [question, choices, right] = questions[Math.floor(Math.random() * questions.length)];
    $('trivia-question').textContent = question;
    $('trivia-timer').textContent = '10';
    $('trivia-feedback').textContent = '';
    $('trivia-answers').replaceChildren(...choices.map((text, index) => {
      const option = document.createElement('button');
      option.type = 'button'; option.className = 'btn secondary'; option.textContent = text;
      option.addEventListener('click', () => {
        clearInterval(ticking);
        $('trivia-feedback').textContent = index === right ? 'נכון!' : `התשובה: ${choices[right]}`;
        for (const button of $('trivia-answers').querySelectorAll('button')) button.disabled = true;
        $('trivia-skip').focus();
        answering = setTimeout(goNext, 700);
      });
      return option;
    }));
    quiz.showModal();
    const started = Date.now();
    ticking = setInterval(() => {
      const left = Math.max(0, Math.ceil((10000 - (Date.now() - started)) / 1000));
      $('trivia-timer').textContent = String(left);
      if (!left) goNext();
    }, 200);
  });
  $('trivia-skip').addEventListener('click', goNext);
  quiz.addEventListener('cancel', event => { event.preventDefault(); goNext(); });
  window.RaceV4 = { stageChange, beep, markComplete, pauseOnlineCount, completed: () => sessionComplete || $('race-map').querySelector('[data-stop="02"]').dataset.done === 'true' };
})();
