'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const gate = window.RaceGate, state = gate.state;
  const challengeArt = [
    '<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M4 28h30M8 24h23M12 19h15M15 14h8"/><circle cx="19" cy="7" r="3" fill="currentColor"/>',
    '<path d="M4 27V14l8-4 8-6 8 6 8 4v13h-6v-8q-10-14-20 0v8z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>',
    '<path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" d="M5 12h8l15-7v22l-15-6H5zM10 21l3 8h6l-3-8m15-7 5-3m-5 9 5 3"/>',
    '<path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" d="M4 25l8-18 8 18m-13-6h10m8 6V8h9v17"/>'
  ];
  const legacyChallenges = [
    ['מגדל אנושי נמוך','צרו מגדל שנראה גבוה רק בזכות זווית הצילום: כולן בכריעה או על הברכיים, על הקרקע, זו לצד זו. אין טיפוס, עמידה על כתפיים או נשיאת משקל של אחרות.','#ffc2d3'],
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
  let stage = state.read('stage', 1) === 2 ? 2 : 1;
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
  const video = $('camera-video');
  let cameraRequest = 0, cameraOpen = false, stream = null;
  viewTeam();
  window.addEventListener('storage', event => { if (event.key === teamKey || event.key === null) viewTeam(); });
  const canvas = $('preview'), ctx = canvas.getContext('2d', {alpha:false});
  function status(text) { $('photo-status').textContent = text; }
  function setStep(n) { if (!gate.passed()) document.querySelectorAll('.steps li').forEach((el,i)=>i === n-1 ? el.setAttribute('aria-current','step') : el.removeAttribute('aria-current')); }
  function challengeView() {
    $('cards').querySelectorAll('button').forEach((el,i) => el.setAttribute('aria-pressed', String(challenge === i)));
    if (challenge >= 0) {
      const name = document.createElement('strong'), detail = document.createElement('p');
      const current = challenges[challenge];
      name.textContent = current.title; detail.textContent = current.instructions;
      $('challenge-copy').replaceChildren(name, detail);
      if (current.teamPrompt) {
        const prompt = document.createElement('p'); prompt.className = 'team-prompt';
        prompt.textContent = `עבודת צוות: ${current.teamPrompt}`; $('challenge-copy').append(prompt);
      }
    }
    $('start').disabled = !safe || challenge < 0;
  }
  function choose(i) { challenge = i; state.write('challenge',i); challengeView(); if (image) render(); window.RaceV4.beep(); }
  function challengeCards() {
    $('cards').replaceChildren(...challenges.map(({title,tint}, i) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'challenge';
      button.style.setProperty('--tint', tint);
      button.innerHTML = `<svg viewBox="0 0 40 32" aria-hidden="true">${challengeArt[i]}</svg>`;
      const label = document.createElement('strong'); label.textContent = title; button.append(label);
      button.addEventListener('click', () => choose(i)); return button;
    }));
  }
  challengeCards();
  if (backupElement) {
    const fallback = $('content-status');
    const updateConnectivity = () => {
      if (!navigator.onLine) {
        fallback.textContent = 'אין חיבור לרשת. משתמשות בעותק השמור של האתגרים; צילום ועריכה זמינים במכשיר.';
        fallback.hidden = false;
      }
    };
    window.addEventListener('offline', updateConnectivity);
    async function syncContent() {
      if (!navigator.onLine) { updateConnectivity(); return; }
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
        if (navigator.onLine) fallback.hidden = true;
      } catch {
        fallback.textContent = 'קובץ האתגרים לא נטען. ממשיכות עם העותק השמור בתחנה.';
        fallback.hidden = false;
      }
    }
    // Refresh public data only as the page starts, never on photo actions or reconnect.
    syncContent();
  }
  $('shuffle').addEventListener('click', () => { const choices = challenges.map((_,i)=>i).filter(i=>i !== challenge); choose(choices[Math.floor(Math.random()*choices.length)]); });
  const safetyChecks = ['safety-ok', 'safety-space', 'safety-consent'].map($).filter(Boolean);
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
    const reveal = () => { panel.hidden = false; $('finish-panel').hidden = !exported && !gate.passed(); setStep(exported ? 3 : 2); };
    if (focus && panel.hidden) window.RaceV4.stageChange(panel, reveal, () => {
      $('studio-title').focus({preventScroll:true}); panel.scrollIntoView({block:'start'});
    });
    else { reveal(); if (focus) $('studio-title').focus(); }
  }
  $('start').addEventListener('click', () => { stage = 2; state.write('stage',stage); showStudio(true); });
  if (stage === 2 && safe && challenge >= 0) {
    showStudio(false); status('העיצוב נשמר. מטעמי פרטיות, יש לבחור שוב תמונה אחרי רענון.');
  }

  function pill(parent, name, svg, fn) {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'pill';
    if (svg) { el.innerHTML = svg; el.setAttribute('aria-label',name); el.title = name; } else el.textContent = name;
    el.addEventListener('click',fn); $(parent).append(el);
  }
  function badgeSVG(i) { const [,fill,d] = badges[i]; return `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${d}" fill="${fill}" stroke="#23212a" stroke-width="3.4" stroke-linejoin="round"/>${i === 3 ? '<path d="m32 16 4 9 10 5-10 4-4 10-4-10-10-4 10-5z" fill="#23212a"/>' : i === 4 ? `<path d="${deco}" stroke="#23212a" stroke-width="4" stroke-linecap="round"/>` : ''}</svg>`; }
  function designView() {
    $('frames').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed', String(frame === i)));
    $('filters').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed', String(filter === i)));
    $('stickers').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed', String(Object.hasOwn(stamps,i))));
    $('move').disabled = cameraOpen || !image || !Object.hasOwn(stamps,activeBadge);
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
  function photoView() {
    $('live-camera').hidden = !cameraOpen;
    $('camera').setAttribute('aria-expanded', String(cameraOpen));
    $('camera').disabled = cameraOpen;
    $('blank').hidden = cameraOpen || !!image;
    canvas.hidden = cameraOpen || !image;
    $('save').disabled = cameraOpen || !cardFile;
    $('export-link').hidden = cameraOpen || !exportURL;
    designView();
  }
  function stopCamera() {
    ++cameraRequest;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
    cameraOpen = false;
    $('camera-view').classList.remove('camera-loading');
    $('capture').disabled = true;
    photoView();
  }
  function installPhoto(source, w, h) {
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
    image = raster;
    cachedPhoto = undefined;
    if (activeBadge < 0) activeBadge=Object.keys(stamps).map(Number)[0] ?? -1;
    status('התמונה מוכנה לעריכה.');
    photoView();
    edit();
  }
  async function selectPhoto(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || !safe) return;
    stopCamera();
    const request = ++loadId;
    status('פותחות את התמונה במכשיר…');
    try {
      const decoded = await decode(file);
      try {
        if (request !== loadId) return;
        installPhoto(decoded, decoded.naturalWidth || decoded.width, decoded.naturalHeight || decoded.height);
      } finally { decoded.close?.(); }
    } catch (error) {
      if (request === loadId) status(error.message === 'size' ? 'התמונה גדולה מדי. נסו תמונה עד 30 מגה־בייט.' : 'לא הצלחנו לפתוח את התמונה. נסו לצלם שוב או לבחור קובץ JPG או PNG.');
    }
  }
  $('gallery').addEventListener('change', selectPhoto);
  $('camera').addEventListener('click', async () => {
    if (!safe || cameraOpen) return;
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
      status('המצלמה מוכנה. מקמו את הצוות בפריים ואז צלמו.');
    } catch {
      if (request !== cameraRequest) return;
      stopCamera();
      status('לא הצלחנו לפתוח את המצלמה. בחרו תמונה מהגלריה, או צלמו באפליקציית המצלמה וחזרו לכאן.');
      $('gallery').focus({preventScroll:true});
    }
  });
  $('capture').addEventListener('click', () => {
    if (!safe || !stream || video.readyState < 2) return;
    try { installPhoto(video, video.videoWidth, video.videoHeight); }
    catch { status('לא הצלחנו לצלם. נסו לפתוח את המצלמה שוב או בחרו תמונה מהגלריה.'); }
    finally { stopCamera(); $('camera').focus({preventScroll:true}); }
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

  function photoLayer(w,h) {
    if (cachedPhoto?.w===w && cachedPhoto.h===h && cachedPhoto.filter===filter) return cachedPhoto.layer;
    const layer=document.createElement('canvas');layer.width=w;layer.height=h;
    const pp=layer.getContext('2d',{alpha:false,willReadFrequently:filter>0});
    pp.fillStyle='#fffaf0';pp.fillRect(0,0,w,h);pp.drawImage(image,0,0,w,h);
    if (filter) {
      const pix=pp.getImageData(0,0,w,h), d=pix.data;
      for(let i=0;i<d.length;i+=4) {
        if(filter===1){d[i]=d[i]*.96+17;d[i+1]=d[i+1]*.95+9;d[i+2]=d[i+2]*.91+7;}
        else {const gray=d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722;const mix=.87;d[i]=d[i]*(1-mix)+gray*mix;d[i+1]=d[i+1]*(1-mix)+gray*mix;d[i+2]=d[i+2]*(1-mix)+gray*mix;}
      }
      pp.putImageData(pix,0,0);
    }
    cachedPhoto={w,h,filter,layer}; return layer;
  }
  function drawBadge(i,x,y,size) {
    const [,fill,d]=badges[i];
    ctx.save();ctx.translate(x,y);ctx.rotate(i%2===0?-.14:.14);ctx.scale(size/64,size/64);ctx.translate(-32,-32);
    const shape=new Path2D(d);ctx.fillStyle=fill;ctx.strokeStyle='#23212a';ctx.lineWidth=3.4;ctx.lineJoin='round';ctx.fill(shape);ctx.stroke(shape);
    ctx.fillStyle='#23212a';
    if (i===3) ctx.fill(new Path2D('m32 16 4 9 10 5-10 4-4 10-4-10-10-4 10-5z'));
    if (i===4) {ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke(new Path2D(deco));}
    ctx.restore();
  }
  function render() {
    if (!image) return;
    const current=++renderId;
    cardFile = null;
    if (exportURL) { URL.revokeObjectURL(exportURL); exportURL = null; $('export-link').removeAttribute('href'); }
    photoView();
    const horizontal = image.width/image.height;
    // Preserve the complete photo, even for unusually tall or wide aspect ratios.
    const scale = Math.min(1060/horizontal,1040);
    const w = Math.max(1,Math.round(horizontal*scale)), h = Math.max(1,Math.round(scale));
    const cap = $('caption').value.trim().slice(0,32);
    const side = 32, top = 63, bottom = teamName && cap ? 160 : 125;
    const cardW = Math.max(370,w+2*side), cardH = h+top+bottom;
    canvas.width = cardW; canvas.height = cardH;
    const [label,bg,ink,accent,footer] = frames[frame];
    const px = Math.round((cardW-w)/2), py = top;
    ctx.fillStyle = bg; ctx.fillRect(0,0,cardW,cardH);
    ctx.fillStyle = footer; ctx.fillRect(0,cardH-bottom+13,cardW,bottom-13);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent; ctx.textAlign = 'left'; ctx.direction = 'ltr';
    ctx.font = '800 23px Heebo, Arial, sans-serif'; ctx.fillText(label,20,30,cardW-92);
    ctx.textAlign = 'right'; ctx.fillText('02',cardW-20,30);
    ctx.fillRect(px-2,py-2,w+4,h+4);
    ctx.imageSmoothingQuality = 'high'; ctx.drawImage(photoLayer(w,h),px,py);
    for (const [i,[x,y]] of Object.entries(stamps)) drawBadge(Number(i),px+w*x,py+h*y,Math.max(30,Math.min(100,Math.min(w,h)*.20)));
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
    // Fresh pixels are exported as PNG. No EXIF or GPS data are copied from the input.
    canvas.toBlob(blob => {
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
    exported = true;
    const finish = $('finish-panel');
    const revealFinish = () => {
      finish.hidden = false;
      $('approved-label').hidden = window.RaceV4.completed();
      $('unlock').hidden = window.RaceV4.completed();
      if (gate.passed() && !window.RaceV4.completed()) $('unlock').textContent = 'סימון התחנה כהושלמה';
      setStep(3);
    };
    if (finish.hidden) window.RaceV4.stageChange(finish, revealFinish); else revealFinish();
    window.RaceV4.beep(true);
    status('הורדת הכרטיס נשלחה למכשיר. אם היא לא התחילה, השתמשו בקישור שמתחת.');
  }
  $('save').addEventListener('click',download);
  $('approved').addEventListener('change',event=>{ $('unlock').disabled=!event.target.checked; });
  $('unlock').addEventListener('click',()=>{ if(exported && $('approved').checked) gate.unlock({approved: true}); });
  const offlineReady = $('offline-ready');
  if ('serviceWorker' in navigator) {
    const worker = navigator.serviceWorker;
    const ready = () => {
      if (worker.controller) offlineReady.textContent = 'התחנה מוכנה לשימוש בלי קליטה.';
    };
    worker.addEventListener('controllerchange', ready);
    ready();
    worker.register('./sw.js').catch(() => {
      if (!worker.controller) offlineReady.textContent = 'השאירו את העמוד פתוח. לא ניתן להבטיח פתיחה מחדש בלי רשת.';
    });
  } else offlineReady.textContent = 'השאירו את העמוד פתוח. בדפדפן הזה לא ניתן להכין פתיחה מחדש בלי רשת.';
})();
