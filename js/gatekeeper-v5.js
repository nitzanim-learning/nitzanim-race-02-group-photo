'use strict';
(() => {
  let validation = 0;
  const NEXT_CODE = 'NIZ-2M4';
  const PREFIX = 'nitzanim_v1_race02_';
  const $ = id => document.getElementById(id);
  const logo = $('brand'), dialog = $('staff-dialog'), pin = $('staff-pin');
  const solo = new URLSearchParams(location.search).get('solo') === '1';
  const memory = new Map();
  const state = {
    read(key, otherwise) {
      if (memory.has(key)) return memory.get(key);
      if (solo) return otherwise;
      try { return JSON.parse(localStorage.getItem(PREFIX + key)) ?? otherwise; }
      catch { return otherwise; }
    },
    write(key, value) {
      memory.set(key, value);
      if (solo) return;
      try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* Session-only if storage is blocked. */ }
    }
  };
  function showPass(scroll) {
    $('finish-panel').hidden = false;
    const completed = window.RaceV4.completed();
    $('approved-label').hidden = completed || $('approved-label').hidden;
    $('unlock').hidden = completed || $('unlock').hidden;
    $('pass-code').textContent = NEXT_CODE;
    $('pass').hidden = false;
    $('next').hidden = false;
    $('v5-complete').hidden = !completed;
    $('album-bonus').hidden = !completed;
    $('practice-02').hidden = !completed;
    document.querySelectorAll('.steps li').forEach((el, i) => i === 2 ? el.setAttribute('aria-current', 'step') : el.removeAttribute('aria-current'));
    if (scroll) $('finish-title').focus();
  }
  function unlock({ approved = false } = {}) {
    if (solo) return;
    if (approved) window.RaceV4.markComplete();
    state.write('passed', true);
    showPass(true);
  }
  let hold;
  function stop() { clearTimeout(hold); hold = undefined; }
  function open() {
    stop();
    if (dialog.open) return;
    validation++;
    pin.value = '';
    $('staff-error').textContent = '';
    $('staff-intro').hidden = false;
    $('staff-form').hidden = false;
    $('staff-menu').hidden = true;
    dialog.showModal();
    pin.focus();
  }
  function start() { if (!hold) hold = setTimeout(open, 1500); }
  logo.addEventListener('pointerdown', event => { if (event.isPrimary && event.button === 0) start(); });
  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(name => logo.addEventListener(name, stop));
  logo.setAttribute('aria-haspopup', 'dialog');
  logo.addEventListener('keydown', event => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) open();
  });
  logo.addEventListener('keyup', stop);
  logo.addEventListener('contextmenu', event => event.preventDefault());
  document.addEventListener('visibilitychange', stop);
  $('staff-close').addEventListener('click', () => dialog.close());
  $('staff-form').addEventListener('submit', async event => {
    event.preventDefault();
    const attempt = ++validation;
    const input = pin.value;
    let valid = false;
    try { valid = await window.RaceAssist?.verifyLocalPin(input); } catch { /* Fail closed if local verification is unavailable. */ }
    if (!dialog.open || $('staff-form').hidden || validation !== attempt || pin.value !== input) return;
    if (!valid) { $('staff-error').textContent = 'הקוד לא נכון. בדקי ונסי שוב.'; pin.select(); return; }
    pin.value = '';
    $('staff-intro').hidden = true;
    $('staff-form').hidden = true;
    $('staff-menu').hidden = false;
    $('staff-code').focus();
  });
  $('staff-menu-close').addEventListener('click', () => dialog.close());
  $('staff-code').addEventListener('click', () => { dialog.close(); unlock(); });
  $('staff-release').addEventListener('click', () => { dialog.close(); unlock({approved: true}); });
  const demo = $('demo-dialog');
  const screens = [
    '01 / אתגר: בוחרות כרטיס, בודקות מרווח ומוודאות הסכמה לפני הצילום.',
    '02 / סטודיו: בוחרות תמונה, בומרנג או טריפטיך. מוסיפות מסגרת ומדבקה. כאן מוצגת דוגמה בלבד, בלי לפתוח מצלמה.',
    `03 / סיום: מציגות למדריכה ומשתמשות בקוד ${NEXT_CODE}. זו הדגמה בלבד: לא נרשמה השלמה.`
  ];
  let demoStep = 0;
  function renderDemo() {
    $('demo-stage').textContent = screens[demoStep];
    $('demo-art').hidden = demoStep !== 1;
    $('demo-prev').disabled = demoStep === 0;
    $('demo-next').disabled = demoStep === screens.length - 1;
    if (document.activeElement?.disabled) $('demo-close').focus();
  }
  $('staff-demo').addEventListener('click', () => {
    dialog.close();
    demoStep = 0;
    renderDemo();
    demo.showModal();
    $('demo-next').focus();
  });
  $('demo-prev').addEventListener('click', () => { demoStep = Math.max(0, demoStep - 1); renderDemo(); });
  $('demo-next').addEventListener('click', () => { demoStep = Math.min(screens.length - 1, demoStep + 1); renderDemo(); });
  $('demo-close').addEventListener('click', () => demo.close());
  window.RaceGate = { state, unlock, solo, passed: () => state.read('passed', false) === true };
  if (window.RaceGate.passed()) showPass(false);
})();

// A quiet, contextual two-step hint. Delayed until a team stays on a task.
(function timedHints() {
  'use strict';
  const phases = [
  {
    "selector": "#finish-panel",
    "hints": [
      "בדקו שסיימתן לשמור את התמונה לפני שמציגות את המסך למדריכה.",
      "לאחר האישור של המדריכה, סמנו את התיבה שמאשרת שקיבלתן אותו."
    ]
  },
  {
    "selector": "#studio-panel",
    "hints": [
      "לפני הצילום, בחרו פורמט אחד: תמונה אחת, GIF קצר או שלוש תמונות.",
      "אם לא משתמשות במצלמה, פתחו את אפשרות בחירת התמונה מהמכשיר ובחרו תמונה שיש לכן רשות לשתף."
    ]
  },
  {
    "selector": "#challenge-panel",
    "hints": [
      "בחרו כרטיס אתגר והחליטו אם לצלם ידיים וחפצים או פנים בהסכמה.",
      "לפני שלוחצות על התקדמות, סמנו את שלוש בדיקות הבטיחות וההסכמה."
    ]
  }
];
  const main = document.querySelector('main');
  if (!main) return;
  const block = document.createElement('div');
  block.id = 'station-hint'; block.hidden = true;
  const button = document.createElement('button');
  button.className = 'btn ghost'; button.type = 'button'; button.setAttribute('aria-controls', 'station-hint-copy');
  const text = document.createElement('p');
  text.id = 'station-hint-copy'; text.setAttribute('role', 'status');
  block.append(button, text);
  let current, host, index, timer, syncPending = false;
  function visible(selector) {
    const element = document.querySelector(selector);
    return element && !element.closest('[hidden], [inert]') && element.getClientRects().length ? element : null;
  }
  function arm() {
    clearTimeout(timer);
    if (!current || !block.hidden) return;
    timer = setTimeout(() => { if (current && host?.isConnected) block.hidden = false; }, 180000);
  }
  function sync() {
    const paused = Boolean(visible('#pass') || visible('#demo-dialog') || visible('#staff-dialog'));
    const candidate = paused ? null : phases.find(({ selector }) => visible(selector));
    const nextHost = candidate && visible(candidate.host || candidate.selector);
    if (candidate === current && nextHost === host) return;
    current = candidate; host = nextHost; index = 0;
    block.hidden = true; button.textContent = 'צריכות רמז?'; text.textContent = '';
    button.removeAttribute('aria-disabled');
    if (host) host.append(block);
    arm();
  }
  button.addEventListener('click', () => {
    if (!current || index >= current.hints.length) return;
    text.textContent = current.hints[index++];
    if (index === current.hints.length) {
      button.setAttribute('aria-disabled', 'true'); button.textContent = 'קיבלתן שני רמזים';
    } else button.textContent = 'רמז נוסף';
  });
  for (const kind of ['click','input']) main.addEventListener(kind, event => {
    if (!block.contains(event.target)) arm();
  });
  new MutationObserver(() => {
    if (syncPending) return;
    syncPending = true;
    requestAnimationFrame(() => { syncPending = false; sync(); });
  }).observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'inert'] });
  sync();
})();
