'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const gate = window.RaceGate, state = gate.state, solo = gate.solo;
  if (solo) {
    $('solo-entry').hidden = true;
    $('solo-active').hidden = false;
    $('photo-race-path').hidden = true;
    document.querySelector('[data-race-entry]').hidden = true;
    $('before-export').textContent = 'לפני ההורדה, ודאו שעל הכרטיס יש רק חפצים, בלי פרטים מזהים.';
    document.querySelector('[data-subject="faces"]').hidden = true;
    $('solo-finish').append($('practice-02'), $('album-bonus'));
    $('practice-02').querySelector('.race-practice-items + p').textContent = 'בדקו בעצמכם מה רואים ראשון ולמה. אין צורך במדריכה או בצילום.';
    $('album-bonus').querySelector('p').textContent = 'חשבו על שני שמות לאותו פריים מזוויות שונות. בחרו שם אחד והוסיפו אותו לכותרת הכרטיס אם תרצו.';
  }
  const challengeArt = [
    '<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M4 28h30M8 24h23M12 19h15M15 14h8"/><circle cx="19" cy="7" r="3" fill="currentColor"/>',
    '<path d="M4 27V14l8-4 8-6 8 6 8 4v13h-6v-8q-10-14-20 0v8z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>',
    '<path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" d="M5 12h8l15-7v22l-15-6H5zM10 21l3 8h6l-3-8m15-7 5-3m-5 9 5 3"/>',
    '<path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" d="M4 25l8-18 8 18m-13-6h10m8 6V8h9v17"/>'
  ];
  const legacyChallenges = [
    ['מגדל אנושי נמוך','אחת כורעת קרוב למצלמה והשנייה עומדת מאחוריה, עם כפות הרגליים של שתיהן על הקרקע. צלמו מזווית נמוכה כדי שרק בתמונה ייראה שהן בגבהים שונים.','#ffc2d3'],
    ['גשר ניצנים','הסתדרו בשני צדדים, וצרו קשת רק בעזרת הידיים. השאירו מרווח במרכז ואל תישענו זו על זו.','#c9e8cc'],
    ['פסל קפוא: קול ראשון','דמיינו רגע שבו מישהי מעזה לדבר ראשונה. תפסו את הרגע בתנוחה קפואה, וכל אחת מוסיפה הבעה או תנועה משלה.','#cbc4ff'],
    ['אותיות אנושיות','בחרו מילת כוח קצרה כמו עוז. עצבו את האותיות עם הידיים והגוף במרווח בטוח, וצלמו מזווית שבה רואים את המילה.','#ffdf8a']
  ];
  // The HTML snapshot supports the same activity if the JSON cannot be reached.
  // The old page can briefly be served by a previous cached release during an update.
  const backupElement = $('photo-content-backup');
  function validContent(data) {
    const text = value => typeof value === 'string' && value.trim().length > 0;
    return data && text(data.value) && text(data.valueStatement) && text(data.reflection)
      && Array.isArray(data.challenges) && data.challenges.length === challengeArt.length
      && data.challenges.every(challenge => challenge && text(challenge.title) && text(challenge.instructions)
        && text(challenge.teamPrompt) && /^#[0-9a-f]{6}$/i.test(challenge.tint));
  }
  const snapshot = backupElement ? JSON.parse(backupElement.textContent) : null;
  let challenges = legacyChallenges.map(([title,instructions,tint]) => ({title,instructions,tint}));
  function setContent(data) {
    if (!validContent(data)) return false;
    challenges = data.challenges;
    $('station-value').textContent = `ערך ניצנים: ${data.value}`;
    $('station-value-statement').textContent = data.valueStatement;
    $('station-reflection').textContent = data.reflection;
    return true;
  }
  if (snapshot) setContent(snapshot);
  const frames = [
    ['Girls in Tech', '#171725', '#fff5dd', '#ffd700', '#272738'],
    ['Future Leaders 2026', '#32234e', '#fff6ec', '#debeff', '#483167'],
    ['Nitzanim Power', '#143e38', '#fff8de', '#b8f587', '#1f5148']
  ];
  const filters = ['טבעי','שמש רכה','שחור־לבן'];
  const badges = [
    ['כוכב','#ffcf55','M32 3l7 19 21 2-16 13 5 20-17-11-18 11 6-20L4 24l21-2z'],
    ['ברק','#ffc2d3','M34 3L11 34h17l-5 25 32-34H37l7-22z'],
    ['לב','#ffcf55','M32 54C18 43 5 34 5 20 5 6 25 4 32 17 40 4 59 6 59 20c0 14-13 23-27 34z'],
    ['תג ניצנים','#c9e8cc','M10 11h44q6 0 6 6v28q0 6-6 6H10q-6 0-6-6V17q0-6 6-6z'],
    ['בועת דיבור','#cbc4ff','M13 8h38q9 0 9 9v22q0 9-9 9H32L18 60V48h-5q-9 0-9-9V17q0-9 9-9z'],
    ['סרט גזור','#fffaf0','M6 17L58 9l-4 8 6 7-4 7 5 8-52 9 3-8-6-6 4-8z']
  ];
  const deco = 'M19 29h4m8 0h4m8 0h4';
  const positions = [[.14,.17],[.86,.15],[.85,.84],[.15,.81],[.53,.13],[.54,.84]];
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  function index(key, max, fallback) { const value = state.read(key, fallback); return Number.isInteger(value) && value >= 0 && value < max ? value : fallback; }
  let challenge = index('challenge', challenges.length, -1);
  const savedStage = state.read('stage', 1);
  let stage = [2,3].includes(savedStage) ? savedStage : 1;
  let safe = state.read('safe', false) === true;
  let frame = index('frame', frames.length, 0), filter = index('filter', filters.length, 0), activeBadge = -1;
  let stamps = state.read('stickers', {});
  if (!stamps || typeof stamps !== 'object' || Array.isArray(stamps)) stamps = {};
  for (const id of Object.keys(stamps)) {
    const xy = stamps[id];
    if (!/^[0-5]$/.test(id) || !Array.isArray(xy) || xy.length !== 2 || !xy.every(v => Number.isFinite(v) && v >= .08 && v <= .92)) delete stamps[id];
  }
  const oldCaption = state.read('caption','');
  $('caption').value = typeof oldCaption === 'string' ? oldCaption.slice(0,32) : '';
  const teamKey = 'nitzanim_v1_team_name';
  function readTeam() {
    if (solo) return '';
    try {
      let value = localStorage.getItem(teamKey) || '';
      try { value = JSON.parse(value); } catch { /* Station 01 may store plain text. */ }
      return typeof value === 'string' ? Array.from(value.replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, '').trim()).slice(0,48).join('') : '';
    } catch { return ''; }
  }
  let teamName = '';
  function viewTeam() {
    teamName = readTeam();
    $('team-name').textContent = teamName;
    $('team-on-card').hidden = !teamName;
    if (image) render();
  }
  let image = null, loadId = 0, renderId = 0, cardFile = null, exportURL = null, exported = false, cachedPhoto;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const shotModes = ['still', 'burst', 'story'];
  const modeNotes = {
    still: 'צלמו תמונה אחת או בחרו תמונה מהמכשיר. היא תופיע על הכרטיס.',
    burst: 'לחצו פעם אחת על כפתור הצילום. המצלמה תצלם שלוש תמונות ברצף. זוזו קצת ביניהן כדי שהכרטיס הקצר ייראה בתנועה.',
    story: 'צלמו או בחרו במכשיר שלוש תמונות, אחת בכל פעם: התחלה, שינוי וסיום. כולן יופיעו על הכרטיס.'
  };
  const storyLabels = ['התחלה', 'שינוי', 'סיום'];
  let mode = state.read('photo_mode', 'still');
  if (!shotModes.includes(mode)) mode = 'still';
  let story = [], storyCaptions = [], burst = [], gif = null, gifURL = null, capturing = false, lastPNG = null;
  const storyCaptionInputs = [...document.querySelectorAll('[data-story-caption]')];
  const audience = $('story-audience'), audienceToggle = $('story-audience-toggle'), audienceState = $('story-audience-state');
  let audiencePreview = false;
  for (const input of storyCaptionInputs) input.addEventListener('input', () => {
    if (mode !== 'story' || story.length !== 3) return;
    storyCaptions[Number(input.dataset.storyCaption)] = input.value.slice(0,20);
    edit();
  });
  const lab = $('frame-lab');
  const labViews = [...lab.querySelectorAll('[data-frame-view]')];
  const labBriefs = [...lab.querySelectorAll('[data-frame-brief]')];
  let labView = 'wide', labBrief = 'team';
  function presentFrameLab() {
    const wide = labView === 'wide';
    $('frame-lab-scene').setAttribute('viewBox', wide ? '0 0 320 180' : '106 42 128 72');
    $('frame-lab-desc').textContent = wide ? 'פריים רחב: שלוש ידיים מקרבות חלקים לדגם חללית שעל שולחן.' : 'תקריב: רואים את החלון הירוק במרכז דגם החללית. רוב השולחן והידיים מחוץ לפריים.';
    $('frame-lab-caption').textContent = wide ? 'רחב: רואים את הידיים ואת השולחן.' : 'תקריב: החלון הירוק בולט. כמעט לא רואים את הצוות.';
    for (const control of labViews) control.setAttribute('aria-pressed', String(control.dataset.frameView === labView));
    for (const control of labBriefs) control.setAttribute('aria-pressed', String(control.dataset.frameBrief === labBrief));
    $('frame-lab-feedback').textContent = '';
  }
  for (const control of labViews) control.addEventListener('click', () => { labView = control.dataset.frameView; presentFrameLab(); });
  for (const control of labBriefs) control.addEventListener('click', () => { labBrief = control.dataset.frameBrief; presentFrameLab(); });
  $('frame-lab-review').addEventListener('click', () => {
    const message = labBrief === 'team'
      ? (labView === 'wide' ? 'הפריים מראה מי משתתפות: רואים שלוש ידיים עובדות סביב הדגם. מה הייתן משאירות מחוץ לפריים שלכן?' : 'בתקריב רואים את הדגם, אבל כמעט לא רואים מי עזרה לבנות אותו. השוו עם הפריים הרחב.')
      : (labView === 'close' ? 'החלון הירוק תופס מקום במרכז ונראה בבירור. מה ייכנס לתקריב שלכן?' : 'החלון נמצא במרכז, אבל יש הרבה פרטים סביבו. עברו לתקריב והשוו מה רואים ראשון.');
    $('frame-lab-feedback').textContent = message;
  });
  const video = $('camera-video');
  let cameraRequest = 0, cameraOpen = false, stream = null;
  viewTeam();
  window.addEventListener('storage', event => { if (event.key === teamKey || event.key === null) viewTeam(); });
  window.addEventListener('race:registration', viewTeam);
  const canvas = $('preview');
  const subjects = [...$('photo-subject').querySelectorAll('[data-subject]')];
  const subjectKey = 'nitzanim_v1_race02_photo_subject_session';
  let subject = '';
  try { subject = solo ? 'hands' : sessionStorage.getItem(subjectKey) || ''; } catch { /* The choice can stay in this page. */ }
  if (!subjects.some(button => button.dataset.subject === subject)) subject = '';
  const selectionText = () => {
    const label = document.createElement('span');
    label.className = 'ux-selected'; label.textContent = '✓ נבחר'; label.setAttribute('aria-hidden', 'true');
    return label;
  };
  function updateSubject() {
    for (const button of subjects) button.setAttribute('aria-pressed', String(button.dataset.subject === subject));
    $('objects-frame-tip').hidden = subject !== 'hands';
    $('subject-reminder').textContent = subject === 'hands'
      ? 'נבחר: ידיים או חפצים. בדקו שלא רואים פנים או פרטים מזהים, גם בתמונה מהגלריה.'
      : 'נבחר: פנים. הכניסו לפריים רק מי שהסכימה להופיע, גם בתמונה מהגלריה.';
  }
  function status(text) { $('photo-status').textContent = text; }
  function setStep(n) { if (!gate.passed()) document.querySelectorAll('.steps li').forEach((el,i)=>i === n-1 ? el.setAttribute('aria-current','step') : el.removeAttribute('aria-current')); queueMicrotask(reflectCompletion); }
  const handsIdeas = [
    'סדרו ידיים או חפצים זה ליד זה, וצלמו מזווית נמוכה כדי שייראו כמו מגדל. השאירו פנים מחוץ לתמונה.',
    'צרו קשת משני צדי התמונה בעזרת ידיים או חפצים. השאירו רווח באמצע וצלמו בלי פנים.',
    'הראו בידיים או בחפצים רגע של עידוד. למשל, יד אחת מסמנת שיש לה רעיון, ועוד ידיים מסמנות שהן מקשיבות. צלמו בלי פנים.',
    'בחרו מילה קצרה כמו ״עוז״. צרו את האותיות בידיים או בחפצים, וודאו שהמילה נקראת מימין לשמאל. צלמו בלי פנים.'
  ];
  const soloIdeas = [
    'בחרו שני חפצים בגבהים שונים. העמידו אותם על שולחן וצלמו מהצד כך שייראו כמו מגדל, בלי לערום דבר לא יציב.',
    'סדרו חפצים קטנים בצורת קשת על שולחן. השאירו מעבר ריק מתחת למרכז הקשת וצלמו מלמעלה כששתי הרגליים על הרצפה.',
    'בחרו שני חפצים. סובבו אחד אל השני, כאילו אחד מעז לדבר והשני מקשיב. צלמו את שניהם בפריים אחד.',
    'כתבו ״עוז״ בעזרת עפרונות, פתקיות או חפצים. בדקו שפנים ושמות לא נכנסו לפריים ושהמילה נקראת מימין לשמאל.'
  ];
  function challengeView() {
    $('cards').querySelectorAll('button').forEach((el,i) => el.setAttribute('aria-pressed', String(challenge === i)));
    if (challenge >= 0) {
      const name = document.createElement('strong'), detail = document.createElement('p');
      const current = challenges[challenge];
      name.textContent = current.title; detail.textContent = solo ? soloIdeas[challenge] : current.instructions;
      $('challenge-copy').replaceChildren(name, detail);
      if (!solo && subject === 'hands') { const idea = document.createElement('p'); idea.textContent = `בלי פנים: ${handsIdeas[challenge]}`; $('challenge-copy').append(idea); }
      if (!solo && current.teamPrompt) {
        const more = document.createElement('details'); more.className = 'field-fallback';
        const summary = document.createElement('summary'); summary.textContent = 'עוד: עבודת צוות';
        const prompt = document.createElement('p'); prompt.className = 'team-prompt';
        prompt.textContent = current.teamPrompt; more.append(summary, prompt); $('challenge-copy').append(more);
      }
    }
    const missing = [];
    if (challenge < 0) missing.push('בחרו אתגר צילום.');
    if (!subject) missing.push('בחרו מה מצלמות.');
    if (!$('safety-ok').checked) missing.push('אשרו שלא מטפסות ולא מרימות חברות.');
    if (!$('safety-space').checked) missing.push('אשרו שהמשטח ישר ופנוי.');
    if (!$('safety-consent').checked) missing.push('אשרו שכל מי שמופיעה בצילום הסכימה.');
    const text = missing.join(' ');
    $('start').disabled = !safe || !subject || challenge < 0;
    if ($('start-lock').textContent !== text) $('start-lock').textContent = text;
    const next = challenge < 0 ? 'לחצו על כרטיס אתגר אחד.' : !subject ? 'בחרו אם לצלם פנים או ידיים וחפצים.'
      : !safe ? 'סמנו את שלוש בדיקות הבטיחות.' : 'לחצו על ״לצילום״.';
    if ($('challenge-now').textContent !== next) $('challenge-now').textContent = next;
  }
  function choose(i) { challenge = i; state.write('challenge',i); challengeView(); if (image) render(); window.RaceV4.beep(); }
  function challengeCards() {
    $('cards').replaceChildren(...challenges.map(({title,tint}, i) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'challenge';
      button.style.setProperty('--tint', tint);
      button.innerHTML = `<svg viewBox="0 0 40 32" aria-hidden="true">${challengeArt[i]}</svg>`;
      const label = document.createElement('strong'); label.textContent = title; button.append(label, selectionText());
      button.addEventListener('click', () => choose(i)); return button;
    }));
  }
  challengeCards();
  if (backupElement) {
    async function syncContent() {
      if (!navigator.onLine) return;
      try {
        const response = await fetch('./data/photo-challenges.json', {signal: AbortSignal.timeout(2500)});
        if (!response.ok) throw new Error('content');
        const data = await response.json();
        const same = JSON.stringify(data.challenges) === JSON.stringify(challenges);
        if (!setContent(data)) throw new Error('content');
        if (!same) {
          const focusedCard = [...$('cards').children].indexOf(document.activeElement);
          challengeCards(); challengeView();
          if (focusedCard >= 0) $('cards').children[focusedCard]?.focus();
          if (image) render();
        }
      } catch { /* Continue with the in-page challenge data. */ }
    }
    // Refresh public data only as the page starts, never on photo actions or reconnect.
    syncContent();
  }
  $('shuffle').addEventListener('click', () => { const choices = challenges.map((_,i)=>i).filter(i=>i !== challenge); choose(choices[Math.floor(Math.random()*choices.length)]); });
  const safetyChecks = ['safety-ok', 'safety-space', 'safety-consent'].map($).filter(Boolean);
  for (const button of subjects) button.addEventListener('click', () => {
    subject = button.dataset.subject;
    try { if (!solo) sessionStorage.setItem(subjectKey, subject); } catch { /* Keep the choice in this page. */ }
    updateSubject(); challengeView();
  });
  updateSubject();
  for (const box of safetyChecks) {
    box.checked = safe;
    box.addEventListener('change', () => {
      safe = safetyChecks.every(input => input.checked); state.write('safe', safe); challengeView();
      if (!safe) {
        stopCamera();
        ++loadId;
        if (!gate.passed()) { $('studio-panel').hidden = true; $('finish-panel').hidden = true; setStep(1); }
      }
    });
  }
  challengeView();
  function showStudio(focus) {
    const panel = $('studio-panel');
    window.RaceV4.pauseOnlineCount();
    const reveal = () => { panel.hidden = false; $('finish-panel').hidden = !exported && !gate.passed(); setStep(exported ? 3 : 2); };
    if (focus && panel.hidden) window.RaceV4.stageChange(panel, reveal, () => {
      $('studio-title').focus({preventScroll:true}); panel.scrollIntoView({block:'start'});
    });
    else { reveal(); if (focus) $('studio-title').focus(); }
  }
  function showAssistedReview() {
    stopCamera();
    $('finish-panel').hidden = false;
    $('approved-label').hidden = !exported;
    $('unlock').hidden = !exported;
    $('finish-now').textContent = exported ? 'הראו למדריכה את הכרטיס.' : 'הסטודיו דולג בסיוע מדריכה. לא נוצר כרטיס צילום. אישור מעבר זמין למדריכה בלבד.';
    setStep(3);
    $('finish-title').focus();
  }
  const canAssist = () => !solo && !window.RaceV4.completed();
  window.RaceAssist?.mount($('challenge-panel'), {
    current: () => canAssist() && stage === 1 ? 1 : null,
    advance: () => { stage = 2; state.write('stage', stage); showStudio(true); },
    description: () => 'פתיחת הסטודיו לא מסמנת הסכמה לצילום. צילום ובחירת תמונה יישארו חסומים בלי בדיקות הבטיחות.',
  });
  window.RaceAssist?.mount($('studio-panel'), {
    current: () => canAssist() && stage === 2 && !exported ? 2 : null,
    advance: () => { stage = 3; state.write('stage', stage); showAssistedReview(); },
    description: () => 'עוברות לאישור התחנה. הפעולה לא יוצרת תמונה ולא מפעילה מצלמה.',
  });
  window.RaceAssist?.mount($('finish-panel'), {
    current: () => canAssist() && !$('finish-panel').hidden ? 3 : null,
    advance: () => gate.unlock({ approved: true }),
  });
  if (stage === 3 && canAssist()) queueMicrotask(showAssistedReview);
  $('start').addEventListener('click', () => { if (!subject || !safe || challenge < 0) return; stage = 2; state.write('stage',stage); showStudio(true); });
  if (stage === 2) {
    showStudio(false); status('העיצוב נשמר. מטעמי פרטיות, יש לבחור שוב תמונה אחרי רענון.');
  }

  function pill(parent, name, svg, fn) {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'pill';
    if (svg) { el.innerHTML = svg; el.setAttribute('aria-label',name); el.title = name; } else el.textContent = name;
    el.append(selectionText());
    el.addEventListener('click',fn); $(parent).append(el);
  }
  function badgeSVG(i) { const [,fill,d] = badges[i]; return `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${d}" fill="${fill}" stroke="#23212a" stroke-width="3.4" stroke-linejoin="round"/>${i === 3 ? '<path d="m32 16 4 9 10 5-10 4-4 10-4-10-10-4 10-5z" fill="#23212a"/>' : i === 4 ? `<path d="${deco}" stroke="#23212a" stroke-width="4" stroke-linecap="round"/>` : ''}</svg>`; }
  function designView() {
    $('frames').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed', String(frame === i)));
    $('filters').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed', String(filter === i)));
    $('stickers').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed', String(Object.hasOwn(stamps,i))));
    $('move').disabled = cameraOpen || !image || !Object.hasOwn(stamps,activeBadge);
    $('move-lock').textContent = cameraOpen ? 'סגרו את המצלמה.' : !image ? 'קודם הוסיפו תמונה.' : !Object.hasOwn(stamps,activeBadge) ? 'בחרו מדבקה למיקום.' : '';
  }
  function edit() { designView(); if (image) render(); }
  frames.forEach(([name], i) => {
    pill('frames', name, '', () => { frame=i;state.write('frame',i);edit(); });
    $('frames').lastElementChild.dir = 'ltr';
  });
  filters.forEach((name, i)=>pill('filters', name, '', () => { filter=i;state.write('filter',i);edit(); }));
  badges.forEach(([name], i)=>pill('stickers', name, badgeSVG(i), () => {
    if (Object.hasOwn(stamps,i)) { if (activeBadge === i) { delete stamps[i]; activeBadge=-1; } else { activeBadge=i; } }
    else { stamps[i]=[...positions[i]]; activeBadge=i; }
    state.write('stickers', stamps); edit();
    if (image) status(activeBadge < 0 ? 'המדבקה הוסרה.' : `מדבקת ${name} נבחרה. הקישו על הפריים כדי למקם אותה, או שוב על המדבקה כדי להסיר.`);
  }));
  $('move').addEventListener('click', () => {
    if (activeBadge < 0) return;
    const index = positions.findIndex(([x,y])=>x === stamps[activeBadge][0] && y === stamps[activeBadge][1]);
    stamps[activeBadge]=[...positions[(index+1)%positions.length]]; state.write('stickers',stamps); edit();
  });
  canvas.addEventListener('click', event => {
    if (!Object.hasOwn(stamps,activeBadge)) return;
    const rect=canvas.getBoundingClientRect();
    stamps[activeBadge]=[clamp((event.clientX-rect.left)/rect.width,.08,.92),clamp((event.clientY-rect.top)/rect.height,.08,.92)];
    state.write('stickers',stamps); edit();
  });
  $('caption').addEventListener('input', event => { state.write('caption', event.target.value.slice(0,32)); if (image) render(); });
  designView();

  async function decode(file) {
    if (file.type && !/^image\/(?!svg\+xml)/i.test(file.type)) throw new Error('format');
    if (file.size > 30 * 1024 * 1024) throw new Error('size');
    if (typeof createImageBitmap === 'function') {
      try { return await createImageBitmap(file, {imageOrientation:'from-image'}); } catch { /* Fallback to the browser image decoder. */ }
    }
    const url=URL.createObjectURL(file);
    try {
      return await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=()=>reject(new Error('format'));el.src=url;});
    } finally { URL.revokeObjectURL(url); }
  }
  function showMode() {
    for (const button of $('capture-modes').querySelectorAll('[data-photo-mode]')) {
      button.setAttribute('aria-pressed', String(button.dataset.photoMode === mode));
      button.disabled = cameraOpen;
    }
    $('mode-note').textContent = modeNotes[mode];
    $('story-control').hidden = mode !== 'story';
    $('story-count').textContent = mode === 'story' && story.length === 3
      ? '3 מתוך 3: הסיפור מוכן לעריכה.'
      : `${story.length} מתוך 3. התמונה הבאה: ${storyLabels[story.length] || ''}.`;
    $('story-undo').disabled = cameraOpen || !story.length;
    const order = $('story-order');
    const storyReady = mode === 'story' && story.length === 3 && !cameraOpen;
    if (order) order.hidden = !storyReady;
    audience.hidden = !storyReady;
    if (!storyReady) { audiencePreview = false; syncAudience(); }
    for (const input of storyCaptionInputs) {
      const caption = storyCaptions[Number(input.dataset.storyCaption)] || '';
      if (input.value !== caption) input.value = caption;
    }
    $('story-lock').textContent = cameraOpen ? 'סגרו את המצלמה.' : !story.length ? 'עוד אין תמונה להסרה.' : '';
  }
  function photoView() {
    $('live-camera').hidden = !cameraOpen;
    $('camera').setAttribute('aria-expanded', String(cameraOpen));
    $('camera').disabled = cameraOpen || (mode === 'story' && story.length === 3);
    $('gallery').disabled = mode === 'story' && story.length === 3;
    $('gallery').parentElement.classList.toggle('picker-disabled', $('gallery').disabled);
    $('blank').hidden = cameraOpen || !!image;
    canvas.hidden = cameraOpen || !image;
    $('save-gif').hidden = mode !== 'burst';
    $('save-gif').disabled = cameraOpen || burst.length !== 3;
    $('gif-link').hidden = cameraOpen || !gifURL;
    $('save').disabled = cameraOpen || !cardFile;
    $('export-link').hidden = cameraOpen || !exportURL;
    const storyDone = mode === 'story' && story.length === 3;
    $('camera-lock').textContent = cameraOpen ? 'המצלמה כבר פתוחה.' : storyDone ? 'יש שלוש תמונות. הסירו את האחרונה כדי להוסיף תמונה אחרת.' : '';
    $('save-lock').textContent = cameraOpen ? 'סגרו את המצלמה לפני השמירה.' : mode === 'story' && !storyDone
      ? `חסרות ${3 - story.length} מתוך שלוש תמונות.` : !image ? 'צלמו תמונה או בחרו תמונה מהגלריה.' : !cardFile ? 'הכרטיס עדיין בהכנה.' : '';
    $('gif-lock').hidden = mode !== 'burst';
    $('gif-lock').textContent = cameraOpen ? 'סגרו את המצלמה לפני השמירה.' : burst.length < 3 ? 'צלמו בומרנג של שלושה פריימים במצלמה.' : '';
    $('studio-now').textContent = exported && !cameraOpen ? (solo ? 'בדקו שהכרטיס ירד והמשיכו לסיום הבדיקה.' : 'הראו את הכרטיס למדריכה.') : cameraOpen ? 'לחצו על ״צלמו״.'
      : storyDone || (image && mode !== 'story') ? 'בדקו שהפריים בטוח להצגה והורידו את הכרטיס. לא צריך לערוך אותו.'
      : mode === 'story' ? `צלמו או בחרו את התמונה הבאה: ${storyLabels[story.length]}.`
      : mode === 'burst' ? 'פתחו את המצלמה כדי לצלם בומרנג.' : 'לחצו על ״פתחו מצלמה״.';
    designView();
    showMode();
  }
  function stopCamera() {
    ++cameraRequest;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
    cameraOpen = false;
    capturing = false;
    $('camera-count').hidden = true;
    $('camera-flash').hidden = true;
    $('capture').removeAttribute('aria-busy');
    $('camera-view').classList.remove('camera-loading');
    $('capture').disabled = true;
    $('capture-lock').textContent = 'ממתינות להרשאת מצלמה.';
    photoView();
  }
  function rasterize(source, w, h) {
    if (!w || !h) throw new Error('format');
    const shrink = Math.min(1,1280/Math.max(w,h));
    const raster = document.createElement('canvas');
    raster.width = Math.max(1,Math.round(w*shrink));
    raster.height = Math.max(1,Math.round(h*shrink));
    const pixels = raster.getContext('2d',{alpha:false});
    pixels.imageSmoothingQuality = 'high';
    pixels.fillStyle = '#fffaf0';
    pixels.fillRect(0,0,raster.width,raster.height);
    pixels.drawImage(source,0,0,raster.width,raster.height);
    return raster;
  }
  function installPhoto(raster, fromBurst = false) {
    if (mode === 'story') {
      if (story.length >= 3) return;
      story.push(raster); storyCaptions.push('');
    }
    if (mode === 'burst' && !fromBurst) burst = [];
    image = mode === 'story' ? story[0] : raster;
    resetGIF();
    cachedPhoto = undefined;
    if (activeBadge < 0) activeBadge=Object.keys(stamps).map(Number)[0] ?? -1;
    status(mode === 'story' && story.length < 3 ? `נשמרה תמונה ${story.length} מתוך 3. עכשיו: ${storyLabels[story.length]}.`
      : mode === 'burst' && fromBurst ? 'שלושה פריימים מוכנים. אפשר להוריד בומרנג או כרטיס PNG.'
        : mode === 'burst' ? 'בגלריה נבחרה תמונה אחת לכרטיס PNG. לבומרנג צריך שלושה פריימים רצופים מהמצלמה.' : 'הכרטיס מוכן לבדיקה ולהורדה.');
    photoView();
    edit();
  }
  async function selectPhoto(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || !safe || (mode === 'story' && story.length >= 3)) return;
    stopCamera();
    const request = ++loadId;
    status('פותחות את התמונה במכשיר…');
    try {
      const decoded = await decode(file);
      try {
        if (request !== loadId) return;
        installPhoto(rasterize(decoded, decoded.naturalWidth || decoded.width, decoded.naturalHeight || decoded.height));
      } finally { decoded.close?.(); }
    } catch (error) {
      if (request === loadId) status(error.message === 'size' ? 'התמונה גדולה מדי. נסו תמונה עד 30 מגה־בייט.' : 'לא הצלחנו לפתוח את התמונה. נסו לצלם שוב או לבחור קובץ JPG או PNG.');
    }
  }
  $('gallery').addEventListener('change', selectPhoto);
  $('camera').addEventListener('click', async () => {
    if (!safe || cameraOpen || (mode === 'story' && story.length >= 3)) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      status('אין גישה למצלמה בדפדפן הזה. בחרו תמונה מהגלריה.');
      $('gallery').focus();
      return;
    }
    ++loadId;
    const request = ++cameraRequest;
    cameraOpen = true;
    $('camera-view').classList.add('camera-loading');
    photoView();
    $('stop-camera').focus({preventScroll:true});
    $('studio-now').textContent = 'אם מופיעה בקשת הרשאה למצלמה, אשרו אותה.';
    status('פותחות מצלמה. אם מופיעה בקשת הרשאה, אשרו אותה או בחרו תמונה מהגלריה.');
    try {
      const media = await navigator.mediaDevices.getUserMedia({audio:false, video:{facingMode:{ideal:'environment'}, width:{ideal:1280}, height:{ideal:960}}});
      if (request !== cameraRequest || document.hidden) {
        media.getTracks().forEach(track => track.stop());
        if (request === cameraRequest) stopCamera();
        return;
      }
      stream = media;
      for (const track of media.getVideoTracks()) track.addEventListener('ended', () => {
        if (request !== cameraRequest) return;
        stopCamera();
        status('המצלמה הפסיקה לפעול. אפשר לפתוח שוב או לבחור תמונה מהגלריה.');
        $('gallery').focus({preventScroll:true});
      }, {once:true});
      video.srcObject = media;
      await video.play();
      if (request !== cameraRequest) return;
      $('camera-view').classList.remove('camera-loading');
      $('capture').disabled = false;
      $('capture-lock').textContent = '';
      $('studio-now').textContent = 'לחצו על ״צלמו״.';
      status(subject === 'hands' ? 'המצלמה מוכנה. השאירו פנים מחוץ לפריים וצלמו.' : 'המצלמה מוכנה. הכניסו לפריים רק מי שהסכימה וצלמו.');
    } catch {
      if (request !== cameraRequest) return;
      stopCamera();
      status('לא הצלחנו לפתוח את המצלמה. בחרו תמונה מהגלריה, או צלמו באפליקציית המצלמה וחזרו לכאן.');
      $('gallery').focus({preventScroll:true});
    }
  });
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  $('capture').addEventListener('click', async () => {
    if (!safe || !stream || capturing || video.readyState < 2) return;
    capturing = true;
    const request = cameraRequest;
    const active = () => request === cameraRequest && cameraOpen && safe && !document.hidden;
    $('capture').setAttribute('aria-busy', 'true');
    $('capture').disabled = true;
    $('capture-lock').textContent = 'הצילום בספירה לאחור.';
    $('studio-now').textContent = 'התכוננו לצילום עד לסוף הספירה.';
    try {
      for (const number of [3, 2, 1]) {
        if (!active()) return;
        $('camera-count').textContent = String(number);
        $('camera-count').hidden = false;
        status(`צילום בעוד ${number}`);
        await wait(1000);
      }
      if (!active()) return;
      $('camera-count').hidden = true;
      if (!motion.matches) {
        $('camera-flash').hidden = false;
        await wait(90);
        if (!active()) return;
        $('camera-flash').hidden = true;
      }
      const images = [];
      const total = mode === 'burst' ? 3 : 1;
      for (let index = 0; index < total; index++) {
        if (!active()) return;
        images.push(rasterize(video, video.videoWidth, video.videoHeight));
        if (index < total - 1) { status(`מצלמות ${index + 1} מתוך ${total} פריימים…`); await wait(320); }
      }
      if (total === 3) burst = images;
      installPhoto(images[0], total === 3);
    } catch { if (active()) status('לא הצלחנו לצלם. נסו לפתוח את המצלמה שוב או בחרו תמונה מהגלריה.'); }
    finally {
      if (request === cameraRequest) {
        stopCamera();
        if ($('camera').disabled) $('save').focus({preventScroll: true}); else $('camera').focus({preventScroll: true});
      }
    }
  });
  $('stop-camera').addEventListener('click', () => {
    stopCamera();
    status('המצלמה נסגרה. אפשר לצלם שוב או לבחור תמונה מהגלריה.');
    $('camera').focus({preventScroll:true});
  });
  window.addEventListener('pagehide', () => { if (cameraOpen) stopCamera(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && cameraOpen) {
      stopCamera();
      status('המצלמה נסגרה כשהעמוד לא היה גלוי. אפשר לפתוח אותה שוב.');
    }
  });

  function resetGIF() {
    gif = null;
    if (gifURL) URL.revokeObjectURL(gifURL);
    gifURL = null;
    $('gif-link').removeAttribute('href');
  }
  for (const button of $('capture-modes').querySelectorAll('[data-photo-mode]')) {
    button.addEventListener('click', () => {
      const target = button.dataset.photoMode;
      if (!shotModes.includes(target) || target === mode) return;
      // In-memory source images never leak between formats or into durable defaults.
      ++loadId;
      ++renderId;
      stopCamera();
      mode = target; state.write('photo_mode', mode);
      image = null; story = []; storyCaptions = []; burst = []; cardFile = null; cachedPhoto = undefined;
      if (exportURL) URL.revokeObjectURL(exportURL);
      exportURL = null;
      $('export-link').removeAttribute('href');
      resetGIF();
      photoView();
      status(modeNotes[mode]);
    });
  }
  for (const button of document.querySelectorAll('[data-story-swap]')) {
    button.addEventListener('click', () => {
      if (mode !== 'story' || story.length !== 3 || cameraOpen) return;
      const first = Number(button.dataset.storySwap);
      if (first !== 0 && first !== 1) return;
      [story[first], story[first + 1]] = [story[first + 1], story[first]];
      [storyCaptions[first], storyCaptions[first + 1]] = [storyCaptions[first + 1], storyCaptions[first]];
      image = story[0]; cachedPhoto = undefined;
      edit();
      status(`התמונות ״${storyLabels[first]}״ ו״${storyLabels[first + 1]}״ החליפו מקום. בדקו את הסדר החדש בכרטיס.`);
    });
  }
  $('story-undo').addEventListener('click', () => {
    ++loadId; ++renderId;
    story.pop(); storyCaptions.pop(); image = story[0] || null;
    cardFile = null;
    resetGIF();
    if (exportURL) URL.revokeObjectURL(exportURL);
    exportURL = null;
    $('export-link').removeAttribute('href');
    photoView(); edit();
    status(`התמונה האחרונה הוסרה. התמונה הבאה: ${storyLabels[story.length]}.`);
  });
  photoView();

  function photoLayer(w,h, source = image) {
    if (source === image && cachedPhoto?.w===w && cachedPhoto.h===h && cachedPhoto.filter===filter) return cachedPhoto.layer;
    const layer=document.createElement('canvas');layer.width=w;layer.height=h;
    const pp=layer.getContext('2d',{alpha:false,willReadFrequently:filter>0});
    pp.fillStyle='#fffaf0'; pp.fillRect(0,0,w,h);
    const fit = Math.min(w/source.width,h/source.height);
    const pw = source.width * fit, ph = source.height * fit;
    pp.drawImage(source,(w-pw)/2,(h-ph)/2,pw,ph);
    if (filter) {
      const pix=pp.getImageData(0,0,w,h), d=pix.data;
      for(let i=0;i<d.length;i+=4) {
        if(filter===1){d[i]=d[i]*.96+17;d[i+1]=d[i+1]*.95+9;d[i+2]=d[i+2]*.91+7;}
        else {const gray=d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722;const mix=.87;d[i]=d[i]*(1-mix)+gray*mix;d[i+1]=d[i+1]*(1-mix)+gray*mix;d[i+2]=d[i+2]*(1-mix)+gray*mix;}
      }
      pp.putImageData(pix,0,0);
    }
    if (source === image) cachedPhoto={w,h,filter,layer};
    return layer;
  }
  function drawBadge(ctx,i,x,y,size) {
    const [,fill,d]=badges[i];
    ctx.save();ctx.translate(x,y);ctx.rotate(i%2===0?-.14:.14);ctx.scale(size/64,size/64);ctx.translate(-32,-32);
    const shape=new Path2D(d);ctx.fillStyle=fill;ctx.strokeStyle='#23212a';ctx.lineWidth=3.4;ctx.lineJoin='round';ctx.fill(shape);ctx.stroke(shape);
    ctx.fillStyle='#23212a';
    if (i===3) ctx.fill(new Path2D('m32 16 4 9 10 5-10 4-4 10-4-10-10-4 10-5z'));
    if (i===4) {ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke(new Path2D(deco));}
    ctx.restore();
  }
  function syncAudience() {
    audienceToggle.textContent = audiencePreview ? 'גלו כיתובים בתצוגה' : 'הסתירו כיתובים בתצוגה';
    canvas.setAttribute('aria-label', audiencePreview ? 'תצוגה של שלוש התמונות בלי הכיתובים' : 'תצוגה מקדימה של הכרטיס המעוצב');
    if (audience.hidden) audienceState.textContent = '';
  }
  audienceToggle.addEventListener('click', () => {
    if (audience.hidden || !image) return;
    audiencePreview = !audiencePreview;
    syncAudience();
    paintCard(canvas, image, story, !audiencePreview);
    audienceState.textContent = audiencePreview ? 'מוצגות התמונות בלבד, בלי הכיתובים שמתחתיהן.' : 'הכיתובים מוצגים שוב. מה הם הוסיפו למה שכבר ראיתן?';
  });
  function paintCard(target, source, sequence = null, includeStoryCaptions = true) {
    const trip = !!sequence;
    const horizontal = source.width/source.height;
    const scale = Math.min(1060/horizontal,1040);
    const w = trip ? 1016 : Math.max(1,Math.round(horizontal*scale));
    const h = trip ? 375 : Math.max(1,Math.round(scale));
    const cap = $('caption').value.trim().slice(0,32);
    const side = 32, top = 63, bottom = teamName && cap ? 160 : 125;
    const cardW = Math.max(370,w+2*side), cardH = h+top+bottom;
    target.width = cardW; target.height = cardH;
    const ctx = target.getContext('2d',{alpha:false});
    const [label,bg,ink,accent,footer] = frames[frame];
    const px = Math.round((cardW-w)/2), py = top;
    ctx.fillStyle = bg; ctx.fillRect(0,0,cardW,cardH);
    ctx.fillStyle = footer; ctx.fillRect(0,cardH-bottom+13,cardW,bottom-13);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent; ctx.textAlign = 'left'; ctx.direction = 'ltr';
    ctx.font = '800 23px Heebo, Arial, sans-serif'; ctx.fillText(label,20,30,cardW-92);
    ctx.textAlign = 'right'; ctx.fillText('02',cardW-20,30);
    ctx.fillRect(px-2,py-2,w+4,h+4);
    ctx.imageSmoothingQuality = 'high';
    if (trip) {
      const gutter = 4, panelW = (w - 2 * gutter) / 3;
      for (let i = 0; i < 3; i++) {
        const x = px + (2-i) * (panelW + gutter);
        ctx.fillStyle = footer; ctx.fillRect(x,py,panelW,h);
        if (sequence[i]) ctx.drawImage(photoLayer(panelW,h-38,sequence[i]),x,py);
        ctx.font = '700 23px Heebo, Arial, sans-serif'; ctx.fillStyle = ink;
        ctx.textAlign = 'center'; ctx.direction = 'rtl';
        const caption = (storyCaptions[i] || '').trim();
        if (includeStoryCaptions) ctx.fillText(`${i+1}. ${caption || storyLabels[i]}`,x+panelW/2,py+h-18,panelW-10);
      }
    } else ctx.drawImage(photoLayer(w,h,source),px,py);
    for (const [i,[x,y]] of Object.entries(stamps)) drawBadge(ctx,Number(i),px+w*x,py+h*y,Math.max(30,Math.min(100,Math.min(w,h)*.20)));
    ctx.strokeStyle = accent; ctx.lineWidth = 2;
    const tick = Math.min(21,w/5,h/5);
    for (const dx of [-1,1]) for (const dy of [-1,1]) {
      const x = dx < 0 ? px-7 : px+w+7, y = dy < 0 ? py-7 : py+h+7;
      ctx.beginPath(); ctx.moveTo(x-dx*tick,y); ctx.lineTo(x,y); ctx.lineTo(x,y-dy*tick); ctx.stroke();
    }
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.direction = 'rtl';
    ctx.font = '42px "Secular One", Arial, sans-serif';
    ctx.fillText(teamName || cap || 'קליק קבוצתי',cardW/2,cardH-bottom+48,cardW-48);
    if (teamName && cap) {
      ctx.font = '700 24px Heebo, Arial, sans-serif';
      ctx.fillText(cap,cardW/2,cardH-75,cardW-48);
    }
    ctx.fillStyle = accent; ctx.font = '700 18px Heebo, Arial, sans-serif';
    ctx.fillText(`ניצנים  /  ${challenges[challenge]?.title || 'יום הנערה'}`,cardW/2,cardH-31,cardW-48);
  }
  function render() {
    if (!image) return;
    const current=++renderId;
    cardFile = null;
    if (exportURL) { URL.revokeObjectURL(exportURL); exportURL = null; $('export-link').removeAttribute('href'); }
    resetGIF();
    photoView();
    const sequence = mode === 'story' ? story : null;
    // An audience-only rendering must not remove captions from the downloadable card.
    const output = audiencePreview ? document.createElement('canvas') : canvas;
    paintCard(output,image,sequence);
    if (output !== canvas) paintCard(canvas,image,sequence,false);
    if (mode === 'story' && story.length !== 3) return;
    // Fresh pixels are exported as PNG. No EXIF or GPS data are copied from the input.
    output.toBlob(blob => {
      if (current !== renderId) return;
      if (!blob) { status('שמירת הכרטיס לא הצליחה. נסו לבחור תמונה קטנה יותר.'); return; }
      cardFile = blob;
      photoView();
    },'image/png');
  }
  document.fonts?.ready.then(()=>{if(image)render();});
  function download() {
    if (!cardFile) return;
    if (exportURL) URL.revokeObjectURL(exportURL);
    exportURL = URL.createObjectURL(cardFile);
    const link = $('export-link');
    link.href = exportURL;
    link.download = 'nitzanim-team-photo.png';
    link.hidden = false;
    link.click();
    lastPNG = {blob:cardFile, team:teamName};
    $('journey-actions').hidden = solo;
    $('journey-save').disabled = false;
    finishExport();
    status('הורדת הכרטיס נשלחה למכשיר. אם היא לא התחילה, השתמשו בקישור שמתחת.');
  }
  function finishExport() {
    exported = true; stage = 3;
    $('show-facilitator').hidden = solo;
    $('studio-now').textContent = solo ? 'בדקו שהכרטיס ירד, ואז המשיכו לסיום הבדיקה.' : 'הראו את הכרטיס למדריכה.';
    const finish = $('finish-panel');
    const revealFinish = () => {
      finish.hidden = false;
      $('approved-label').hidden = solo || window.RaceV4.completed();
      $('unlock').hidden = solo || window.RaceV4.completed();
      $('solo-finish').hidden = !solo;
      if (gate.passed() && !window.RaceV4.completed()) $('unlock').textContent = 'סימון התחנה כהושלמה';
      setStep(3);
    };
    if (finish.hidden) window.RaceV4.stageChange(finish, revealFinish); else revealFinish();
    window.RaceV4.beep(true);
  }
  function encodeBoomerang() {
    const output = document.createElement('canvas');
    const small = document.createElement('canvas');
    paintCard(output,burst[0]);
    const shrink = 380 / Math.max(output.width,output.height);
    const w = small.width = Math.max(1,Math.round(output.width*shrink));
    const h = small.height = Math.max(1,Math.round(output.height*shrink));
    const sc = small.getContext('2d',{alpha:false,willReadFrequently:true});
    const little = n => [n & 255, (n >>> 8) & 255];
    const bytes = [...[71,73,70,56,57,97], ...little(w), ...little(h), 0xf7, 0, 0]; // GIF89a + global 256-color table.
    for (let i = 0; i < 256; i++) bytes.push(Math.round((i>>5)*255/7),Math.round(((i>>2)&7)*255/7),Math.round((i&3)*255/3));
    bytes.push(0x21,0xff,11,78,69,84,83,67,65,80,69,50,46,48,3,1,0,0,0); // Loop extension.
    const encoded = burst.map((source, index) => {
      if (index) paintCard(output,source);
      sc.drawImage(output,0,0,w,h);
      const rgb = sc.getImageData(0,0,w,h).data;
      const codes = [];
      let word = 0, used = 0;
      function emit(code) {
        word |= code << used; used += 9;
        while (used >= 8) { codes.push(word & 255); word >>>= 8; used -= 8; }
      }
      // Reset before the GIF dictionary needs 10-bit codes. Literal indices trade compression for a small, dependency-free encoder.
      for (let pixel = 0, length = w*h; pixel < length; pixel++) {
        if (pixel % 250 === 0) emit(256);
        const q = pixel*4;
        const r = Math.round(rgb[q]*7/255), g = Math.round(rgb[q+1]*7/255), b = Math.round(rgb[q+2]*3/255);
        emit((r<<5)|(g<<2)|b);
      }
      emit(257);
      if (used) codes.push(word & 255);
      return codes;
    });
    for (const index of [0,1,2,1]) {
      bytes.push(0x21,0xf9,4,4,36,0,0,0,0x2c,0,0,0,0,...little(w),...little(h),0,8);
      const codes = encoded[index];
      for (let start = 0; start < codes.length; start += 255) {
        const packet = codes.slice(start,start+255);
        bytes.push(packet.length,...packet);
      }
      bytes.push(0);
    }
    bytes.push(0x3b);
    return new Blob([Uint8Array.from(bytes)],{type:'image/gif'});
  }
  $('save-gif').addEventListener('click', () => {
    if (cameraOpen || burst.length !== 3) return;
    try {
      gif ||= encodeBoomerang();
      if (gifURL) URL.revokeObjectURL(gifURL);
      gifURL = URL.createObjectURL(gif);
      const link = $('gif-link');
      link.href = gifURL; link.download = 'nitzanim-boomerang.gif'; link.hidden = false;
      link.click();
      lastPNG = cardFile ? {blob:cardFile, team:teamName} : null;
      if (lastPNG) { $('journey-actions').hidden = solo; $('journey-save').disabled = false; }
      finishExport();
      status('הבומרנג מוכן. אם ההורדה לא התחילה, השתמשו בקישור שמתחת.');
    } catch { status('לא הצלחנו לייצא את הבומרנג. אפשר לשמור את ה-PNG או לצלם שוב.'); }
  });

  const photoKey = 'station02-photo';
  function journey(mode, requestFactory) {
    return new Promise((resolve,reject) => {
      const open = indexedDB.open('nitzanim_v5_journey',1);
      open.addEventListener('upgradeneeded', () => {
        if (!open.result.objectStoreNames.contains('artifacts')) open.result.createObjectStore('artifacts');
      });
      open.addEventListener('error',() => reject(open.error));
      open.addEventListener('blocked',() => reject(new Error('blocked')));
      open.addEventListener('success',() => {
        const db = open.result;
        try {
          const tx = db.transaction('artifacts',mode);
          const request = requestFactory(tx.objectStore('artifacts'));
          tx.addEventListener('complete',() => { db.close(); resolve(request.result); });
          tx.addEventListener('abort',() => { db.close(); reject(tx.error); });
        } catch (error) { db.close(); reject(error); }
      });
    });
  }
  async function restoreJourneyControl() {
    try {
      const already = await journey('readonly', store => store.get(photoKey));
      if (already) {
        $('journey-actions').hidden = solo;
        $('journey-save').disabled = !lastPNG;
        $('journey-delete').hidden = false;
      }
    } catch { /* Optional local feature. */ }
  }
  void restoreJourneyControl();
  $('journey-save').addEventListener('click', async () => {
    if (!lastPNG || lastPNG.team !== readTeam()) return;
    try {
      await journey('readwrite', store => store.put({...lastPNG,savedAt:Date.now()},photoKey));
      $('journey-delete').hidden = false;
      $('journey-status').textContent = 'נשמר במכשיר הזה בלבד. אפשר למחוק את העותק בכל עת.';
    } catch { $('journey-status').textContent = 'העותק לא נשמר למסע. הכרטיס שהורדתן לא הושפע.'; }
  });
  $('journey-delete').addEventListener('click', async () => {
    try {
      await journey('readwrite', store => store.delete(photoKey));
      $('journey-delete').hidden = true;
      $('journey-status').textContent = 'העותק מהמסע נמחק מהמכשיר. ההורדה המקורית לא נמחקה.';
    } catch { $('journey-status').textContent = 'העותק לא נמחק. נסו שוב.'; }
  });
  $('album-use').addEventListener('click', () => {
    const title = $('album-name').value.trim().slice(0,32);
    if (!title) { $('album-status').textContent = 'בחרו קודם כותרת לאלבום.'; return; }
    $('caption').value = title;
    state.write('caption',title);
    if (image) {
      render();
      $('album-status').textContent = 'השם נוסף לכרטיס. חזרו לחדר העריכה והורידו אותו מחדש.';
    } else $('album-status').textContent = 'השם נשמר לכרטיס הבא שתערכו במכשיר.';
  });
  $('save').addEventListener('click',download);
  function reflectCompletion() {
    $('completion-card').hidden = $('pass').hidden;
    $('completed-title').hidden = $('v5-complete').hidden;
    $('unlock-lock').hidden = $('unlock').hidden || !$('unlock').disabled;
    const next = solo ? 'בדקו את הכרטיס שהורדתם וסיימו את הבדיקה בלחיצה אחת.' : stage === 3 && !exported && !gate.passed() ? 'הסטודיו דולג בסיוע מדריכה. לא נוצר כרטיס צילום. אישור מעבר זמין למדריכה בלבד.' : !$('unlock').hidden && $('approved').checked ? `לחצו על ״${$('unlock').textContent}״.`
      : !$('pass').hidden ? 'בדקו במפת המרוץ מה עוד לא הושלם, ואז סרקו את הקוד בתחנה שאליה תגיעו.' : 'הראו למדריכה את הכרטיס על המסך.';
    const stageButtons = [['challenge-panel',stage === 1],['studio-panel',stage === 2 && !exported],['finish-panel', !$('finish-panel').hidden]];
    for (const [id, active] of stageButtons) {
      const button = $(id).querySelector('.race-assist-button');
      if (button) button.hidden = !active || !canAssist();
    }
    if ($('finish-now').textContent !== next) $('finish-now').textContent = next;
    $('journey-lock').textContent = $('journey-save').disabled ? 'קודם הורידו כרטיס מחדש.' : '';
  }
  const changes = new MutationObserver(reflectCompletion);
  for (const id of ['pass', 'v5-complete', 'unlock', 'journey-save']) changes.observe($(id), {attributes:true, attributeFilter:['hidden','disabled']});
  reflectCompletion();
  const mapButtons = [...$('race-map').querySelectorAll('.map-stop')];
  for (const button of mapButtons) {
    const word = document.createElement('span');
    word.className = 'ux-map-state'; word.textContent = 'הושלם'; word.setAttribute('aria-hidden', 'true');
    word.hidden = button.dataset.done !== 'true';
    button.append(word);
    new MutationObserver(() => { word.hidden = button.dataset.done !== 'true'; }).observe(button, {attributes:true,attributeFilter:['data-done']});
  }
  $('solo-review').addEventListener('click', () => {
    if (!solo || !exported) return;
    $('solo-result').textContent = 'בדיקת הצילום הושלמה. לא נרשמה תוצאה ולא ניתן קוד מעבר.';
    $('practice-02').hidden = false;
    $('album-bonus').hidden = false;
    $('solo-result').focus();
  });
  $('approved').addEventListener('change',event=>{ $('unlock').disabled=!event.target.checked; });
  $('unlock').addEventListener('click',()=>{ if(!solo && exported && $('approved').checked) gate.unlock({approved: true}); });
  photoView();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
})();
