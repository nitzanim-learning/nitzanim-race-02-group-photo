'use strict';
(() => {
  const STAFF_PIN = '2912'; // Event facilitation only, not authentication.
  const NEXT_CODE = 'NIZ-2M4';
  const PREFIX = 'nitzanim_v1_race02_';
  const $ = id => document.getElementById(id);
  const logo = $('brand'), dialog = $('staff-dialog'), pin = $('staff-pin');
  const memory = new Map();
  const state = {
    read(key, otherwise) {
      if (memory.has(key)) return memory.get(key);
      try { return JSON.parse(localStorage.getItem(PREFIX + key)) ?? otherwise; }
      catch { return otherwise; }
    },
    write(key, value) {
      memory.set(key, value);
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
    document.querySelectorAll('.steps li').forEach((el, i) => i === 2 ? el.setAttribute('aria-current', 'step') : el.removeAttribute('aria-current'));
    if (scroll) $('finish-title').focus();
  }
  function unlock({ approved = false } = {}) {
    if (approved) window.RaceV4.markComplete();
    state.write('passed', true);
    showPass(true);
  }
  let hold;
  function stop() { clearTimeout(hold); hold = undefined; }
  function open() {
    hold = undefined;
    if (dialog.open) return;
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
  logo.addEventListener('keydown', event => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) start();
  });
  logo.addEventListener('keyup', stop);
  logo.addEventListener('contextmenu', event => event.preventDefault());
  document.addEventListener('visibilitychange', stop);
  $('staff-close').addEventListener('click', () => dialog.close());
  $('staff-form').addEventListener('submit', event => {
    event.preventDefault();
    if (pin.value !== STAFF_PIN) { $('staff-error').textContent = 'הקוד לא נכון. בדקי ונסי שוב.'; pin.select(); return; }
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
  window.RaceGate = { state, unlock, passed: () => state.read('passed', false) === true };
  if (window.RaceGate.passed()) showPass(false);
})();
