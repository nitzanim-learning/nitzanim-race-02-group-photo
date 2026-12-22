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
      try { done ||= localStorage.getItem(keys(id)) === 'true'; }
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
  window.addEventListener('pageshow', renderMap);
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
    for (const [index, pitch] of (success ? [392, 523] : [440]).entries()) {
      const at = now + index * 0.075;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.type = 'sine';
      tone.frequency.value = pitch;
      gain.gain.setValueAtTime(0.001, at);
      gain.gain.exponentialRampToValueAtTime(0.045, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.105);
      tone.connect(gain).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 0.11);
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
    if (sessionComplete) return;
    sessionComplete = true;
    try { localStorage.setItem(keys(station), 'true'); }
    catch { saveFailed = true; }
    renderMap();
    notify(saveFailed ? 'תחנה 02 הושלמה, אך לא ניתן לשמור את ההתקדמות לאחר סגירה.' : 'תחנה 02 הושלמה ונוספה למפת המרוץ.');
    beep(true);
    celebrate();
  }
  window.RaceV4 = { stageChange, beep, markComplete, completed: () => sessionComplete || $('race-map').querySelector('[data-stop="02"]').dataset.done === 'true' };
})();
