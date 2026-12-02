/* Vairagya Reminders: single-device reminder app (no database; data stays on this phone) */
(function () {
  'use strict';

  // ---------- config ----------
  var PIN_HASH = '6377879c21b5ea19e926dae372d526f53d743b06fed64fe417dcf316d64ab80f';
  var K_DATA = 'vr_reminders_v1';
  var K_SKIP = 'vr_skip_install';
  var K_ASKED = 'vr_notif_asked';
  var K_SEED = 'vr_wa_history_loaded';
  var K_LOCKUNTIL = 'vr_lock_until';
  var S_UNLOCK = 'vr_unlocked';
  var S_HIDDEN = 'vr_hidden_at';
  var RELOCK_MS = 5 * 60 * 1000;
  var TYPES = {
    'Site visit': { bg: '#FAD3DE', fg: '#6B2A3D' },
    'Meeting': { bg: '#DDD9F7', fg: '#3B3760' },
    'Call': { bg: '#FBE9A9', fg: '#5A4A14' },
    'Event': { bg: '#CFEBD9', fg: '#24503A' }
  };
  var REMINDS = [[0, 'At time'], [15, '15 min before'], [30, '30 min before'], [60, '1 hour before'], [1440, '1 day before']];
  var DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  var DAYNAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // ---------- icons ----------
  var I = {
    back: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    arrow: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    left: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    right: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    bell: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>',
    bigbell: '<svg aria-hidden="true" width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="#141414" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>',
    lock: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    share: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7h16v-7M12 3v12M7 8l5-5 5 5"/></svg>',
    dots: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
    plusbox: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
    home: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7v9H4z"/></svg>',
    cal: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>',
    plus: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
    done: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg>',
    gear: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>',
    edit: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/></svg>',
    phone: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    pin: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    snooze: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 3L2 6M22 6l-3-3"/></svg>',
    clip: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/></svg>',
    nav: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-8-8 18-2-8z"/></svg>',
    wa: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.3-4.4A9 9 0 1 1 21 12z"/></svg>',
    calplus: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16M12 13v5M9.5 15.5h5"/></svg>'
  };
  var LOGO = function (h) {
    return '<span class="logo" role="img" aria-label="Vairagya Events" style="height:clamp(' + Math.round(h * 0.7) + 'px,' + (h / 8.44).toFixed(2) + 'vh,' + h + 'px)"><img class="body" src="/icons/logo-body.png" alt=""><img class="matra" src="/icons/logo-matra.png" alt=""></span>';
  };

  // ---------- helpers ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function weekStart(d) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); var dow = (x.getDay() + 6) % 7; return addDays(x, -dow); }
  function when(r) { var p = r.date.split('-'), t = (r.time || '00:00').split(':'); return new Date(+p[0], +p[1] - 1, +p[2], +t[0], +t[1]); }
  function fmtTime(hhmm) { var t = hhmm.split(':'), h = +t[0], m = t[1]; var ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return { t: h + ':' + m, ap: ap, s: h + ':' + m + ' ' + ap }; }
  function fmtClock(ms) { var d = new Date(ms); return fmtTime(pad(d.getHours()) + ':' + pad(d.getMinutes())).s; }
  function fmtLong(d) { return DAYNAMES[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; }
  function fmtShort(d) { return DAYNAMES[d.getDay()].slice(0, 3) + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function remindLabel(min) { for (var i = 0; i < REMINDS.length; i++) if (REMINDS[i][0] === min) return REMINDS[i][1]; return min + ' min before'; }
  function standalone() { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function telHref(p) { var d = String(p || '').replace(/[^\d+]/g, ''); if (!d) return ''; if (/^\d{10}$/.test(d)) d = '+91' + d; return 'tel:' + d; }
  function mapInfo(loc) {
    loc = String(loc || '').trim();
    if (!loc) return null;
    var isUrl = /^https?:\/\//i.test(loc);
    if (!isUrl) return { q: loc, short: false, open: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(loc), label: loc };
    if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(loc)) return { q: null, short: true, open: loc, label: 'Google Maps link' };
    var m = loc.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || loc.match(/[?&](?:q|query|destination|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    var place = loc.match(/\/place\/([^\/@?]+)/), name = null;
    if (place) { try { name = decodeURIComponent(place[1].replace(/\+/g, ' ')); } catch (e) { name = place[1].replace(/\+/g, ' '); } }
    if (m) return { q: m[1] + ',' + m[2], short: false, open: loc, label: name || 'Pinned location' };
    if (name) return { q: name, short: false, open: loc, label: name };
    var q = loc.match(/[?&](?:q|query|destination)=([^&]+)/);
    if (q) { var t = decodeURIComponent(q[1].replace(/\+/g, ' ')); return { q: t, short: false, open: loc, label: t }; }
    return { q: null, short: true, open: loc, label: 'Map link' };
  }
  function mapCard(loc, h) {
    var mi = mapInfo(loc);
    if (!mi) return '';
    if (!mi.q) return '<div class="mapbox nomap"><span>' + I.pin + ' Link added. It opens in Google Maps.</span></div>';
    return '<div class="mapbox"><iframe title="Map preview" loading="lazy" referrerpolicy="no-referrer-when-downgrade" style="height:' + h + 'px" src="https://maps.google.com/maps?q=' + encodeURIComponent(mi.q) + '&z=15&output=embed"></iframe></div>';
  }
  function mapsHref(loc) { var mi = mapInfo(loc); return mi ? mi.open : ''; }
  function dirHref(loc) { var mi = mapInfo(loc); if (!mi) return ''; return mi.q ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(mi.q) : mi.open; }

  // ---------- storage ----------
  var data = [];
  function load() { try { data = JSON.parse(localStorage.getItem(K_DATA) || '[]'); if (!Array.isArray(data)) data = []; } catch (e) { data = []; } }
  function save() { try { localStorage.setItem(K_DATA, JSON.stringify(data)); } catch (e) { toast('Could not save on this phone. Storage may be full.'); } }
  function byId(id) { for (var i = 0; i < data.length; i++) if (data[i].id === id) return data[i]; return null; }

  // ---------- app state ----------
  var app = document.getElementById('app');
  var S = {
    screen: 'install', sel: ymd(new Date()), list: 'upcoming', id: null, edit: null,
    pin: '', os: isIOS() ? 'ios' : 'android', pendingOpen: null
  };
  var deferredInstall = null;
  var fails = 0;

  function go(screen, extra) {
    S.screen = screen;
    if (extra) for (var k in extra) S[k] = extra[k];
    render();
    window.scrollTo(0, 0);
  }

  // ---------- toast ----------
  var toastTimer = null;
  function toast(msg, actionLabel, action) {
    var t = document.getElementById('toast');
    t.innerHTML = esc(msg) + (actionLabel ? '<button type="button" id="toastAct">' + esc(actionLabel) + '</button>' : '');
    t.hidden = false;
    if (actionLabel) document.getElementById('toastAct').onclick = function () { t.hidden = true; action(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, actionLabel ? 8000 : 4000);
  }

  // ---------- screens ----------
  function vInstall() {
    var ios = S.os === 'ios';
    var steps = ios
      ? [['#DDD9F7', '<strong>Open in Safari</strong> and tap the Share button', I.share],
         ['#FBE9A9', 'Scroll and tap <strong>Add to Home Screen</strong>', I.plusbox],
         ['#CFEBD9', 'Open <strong>Vairagya Reminders</strong> from your Home Screen', '<img src="/icons/icon-192.png" alt="" width="32" height="32" style="border-radius:8px;box-shadow:0 0 0 1px #EEE">']]
      : [['#DDD9F7', '<strong>Open in Chrome</strong> and tap the menu', I.dots],
         ['#FBE9A9', 'Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>', I.plusbox],
         ['#CFEBD9', 'Open <strong>Vairagya Reminders</strong> from your Home Screen', '<img src="/icons/icon-192.png" alt="" width="32" height="32" style="border-radius:8px;box-shadow:0 0 0 1px #EEE">']];
    var li = steps.map(function (s, i) {
      return '<li><span class="num" style="background:' + s[0] + '">' + (i + 1) + '</span><span style="flex:1">' + s[1] + '</span>' + s[2] + '</li>';
    }).join('');
    return '<main class="screen center" style="padding-top:calc(clamp(16px,4vh,40px) + env(safe-area-inset-top))">' +
      LOGO(56) +
      '<div class="app-tile" style="margin-top:clamp(12px,2.6vh,24px)"><img src="/icons/icon-192.png" alt="Vairagya Reminders app icon"></div>' +
      '<h1 style="margin-top:clamp(10px,2.2vh,20px)">Vairagya <span class="serif">Reminders</span></h1>' +
      '<p class="muted" style="margin-top:6px;font-size:15px;line-height:1.5;max-width:300px">Add the app to your Home Screen first. Reminders and notifications work only from there.</p>' +
      '<div class="seg" role="group" aria-label="Choose your phone" style="margin-top:20px">' +
        '<button type="button" data-act="os" data-os="ios" aria-pressed="' + ios + '">iPhone</button>' +
        '<button type="button" data-act="os" data-os="android" aria-pressed="' + !ios + '">Android</button></div>' +
      '<ol class="steps">' + li + '</ol>' +
      '<p class="muted" style="margin-top:14px;font-size:13px">' + (ios ? 'iPhone needs iOS 16.4 or newer for notifications.' : 'Use Chrome for the best results.') + '</p>' +
      '<div class="bottom"><div class="inner">' +
        (deferredInstall && !ios ? '<button type="button" class="btn green" data-act="install">Install app</button>' : '') +
        '<button type="button" class="btn" data-act="added">I\'ve added it ' + I.arrow + '</button>' +
        '<button type="button" class="btn ghost" data-act="skipInstall">Use in this browser instead</button>' +
      '</div></div></main>';
  }

  function vPin() {
    var lockLeft = Math.max(0, (+localStorage.getItem(K_LOCKUNTIL) || 0) - Date.now());
    var dots = '';
    for (var i = 0; i < 4; i++) dots += '<span class="dot' + (i < S.pin.length ? ' on' : '') + '"></span>';
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map(function (k) {
      if (!k) return '<span></span>';
      if (k === 'del') return '<button type="button" class="key plain" data-act="key" data-k="del" aria-label="Delete"' + (lockLeft ? ' disabled' : '') + '>⌫</button>';
      return '<button type="button" class="key" data-act="key" data-k="' + k + '" aria-label="Digit ' + k + '"' + (lockLeft ? ' disabled' : '') + '>' + k + '</button>';
    }).join('');
    var msg = lockLeft ? 'Too many tries. Wait ' + Math.ceil(lockLeft / 1000) + ' s.' : '';
    return '<main class="screen center" style="padding-top:calc(clamp(18px,6vh,56px) + env(safe-area-inset-top))">' +
      LOGO(64) +
      '<h1 style="margin-top:clamp(12px,3vh,28px);font-size:clamp(23px,6.6vw,28px)">Enter your <span class="serif">PIN</span></h1>' +
      '<p class="muted" style="margin-top:6px;font-size:14px">Only for the Vairagya Events office</p>' +
      '<div class="dots" id="dots" role="img" aria-label="' + S.pin.length + ' of 4 digits entered">' + dots + '</div>' +
      '<div class="pinmsg" id="pinmsg" role="alert">' + esc(msg) + '</div>' +
      '<div class="keypad">' + keys + '</div>' +
      '<p class="muted" style="margin-top:clamp(12px,3vh,26px);font-size:13px">Forgot the PIN? Ask the office admin.</p></main>';
  }

  function vNotify() {
    return '<main class="screen center" style="padding-top:calc(clamp(18px,6vh,56px) + env(safe-area-inset-top))">' +
      '<div class="bell-art"><div class="circle"></div><div class="tile">' + I.bigbell + '</div><span class="badge">3</span></div>' +
      '<h1 style="margin-top:clamp(12px,3vh,26px)">Turn on <span class="serif">reminders</span></h1>' +
      '<p class="muted" style="margin-top:8px;font-size:15px;line-height:1.5;max-width:300px">Get an alert before every meeting, site visit and event.</p>' +
      '<div class="notif" aria-label="Example notification"><img src="/icons/icon-192.png" alt="">' +
        '<div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;font-size:12px;font-weight:600;color:#6A6A6A"><span>VAIRAGYA REMINDERS</span><span>now</span></div>' +
        '<strong style="display:block;font-size:15px;margin-top:2px">Site visit in 30 min</strong>' +
        '<span style="display:block;font-size:14px;line-height:1.35;color:#3A3A3A">Mandap layout check · Client · Location</span></div></div>' +
      '<p class="muted" style="margin-top:18px;font-size:13px">Your phone will ask to confirm. Tap <strong>Allow</strong>.</p>' +
      '<div class="bottom"><div class="inner">' +
        '<button type="button" class="btn" data-act="allowNotif">' + I.bell + ' Allow notifications</button>' +
        '<button type="button" class="btn ghost" data-act="skipNotif">Not now</button>' +
      '</div></div></main>';
  }

  function pendingOn(dayStr) { return data.filter(function (r) { return r.date === dayStr; }); }

  function card(r, showDate) {
    var t = fmtTime(r.time), ty = TYPES[r.type] || TYPES.Event, now = Date.now();
    var over = !r.done && when(r).getTime() < now;
    var locTxt = r.location ? (/^https?:/i.test(r.location) ? (mapInfo(r.location) || {}).label : r.location) : '';
    var sub = [r.client, locTxt].filter(Boolean).map(esc).join(' · ') || '&nbsp;';
    return '<button type="button" class="card' + (r.done ? ' done' : '') + (over ? ' over' : '') + '" data-act="open" data-id="' + esc(r.id) + '">' +
      '<span class="time"><strong>' + t.t + '</strong><span>' + t.ap + '</span>' + (showDate ? '<span style="display:block;margin-top:2px">' + fmtShort(parseYmd(r.date)).replace(',', '') + '</span>' : '') + '</span>' +
      '<span class="body"><span class="tag" style="background:' + ty.bg + ';color:' + ty.fg + '">' + esc(r.type) + (r.done ? ' · Done' : over ? ' · Overdue' : '') + '</span>' +
      '<span class="ttl">' + esc(r.title) + '</span><span class="sub">' + sub + '</span></span></button>';
  }

  function nav(active) {
    function b(act, label, icon, key) {
      return '<button type="button" data-act="' + act + '" aria-label="' + label + '"' + (active === key ? ' aria-current="page"' : '') + ' style="color:' + (active === key ? '#FFFFFF' : '#BDBDBD') + '">' + icon + '</button>';
    }
    return '<nav class="nav" aria-label="App">' +
      b('home', 'Today', I.home, 'home') +
      b('listUpcoming', 'Upcoming', I.cal, 'upcoming') +
      '<button type="button" class="add" data-act="new" aria-label="New reminder">' + I.plus + '</button>' +
      b('listDone', 'Completed', I.done, 'done') +
      b('settings', 'Settings', I.gear, 'settings') + '</nav>';
  }

  function vHome() {
    var today = new Date(), todayStr = ymd(today), sel = parseYmd(S.sel);
    var h = today.getHours(), greet = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening';
    var ws = weekStart(sel), days = '';
    for (var i = 0; i < 7; i++) {
      var d = addDays(ws, i), ds = ymd(d), items = pendingOn(ds);
      var open = items.some(function (r) { return !r.done; }), any = items.length > 0;
      var cls = 'day' + (ds === S.sel ? ' sel' : '') + (ds === todayStr ? ' today' : '');
      var dotc = open ? (ds === S.sel ? '#FBE9A9' : '#0F6B45') : any ? '#BDBDBD' : 'transparent';
      days += '<button type="button" class="' + cls + '" data-act="day" data-d="' + ds + '" aria-pressed="' + (ds === S.sel) + '" aria-label="' + fmtLong(d) + (open ? ', has reminders' : '') + '"><small>' + DAYS[d.getDay()] + '</small><strong>' + d.getDate() + '</strong><i style="background:' + dotc + '"></i></button>';
    }
    var now = Date.now(), cws = weekStart(today), cwe = addDays(cws, 7);
    var cToday = data.filter(function (r) { return !r.done && r.date === todayStr; }).length;
    var cWeek = data.filter(function (r) { var w = when(r); return !r.done && w >= cws && w < cwe; }).length;
    var cOver = data.filter(function (r) { return !r.done && when(r).getTime() < now; }).length;
    var list = pendingOn(S.sel).sort(function (a, b) { return (a.done - b.done) || a.time.localeCompare(b.time); });
    var title = S.sel === todayStr ? 'Today' : fmtShort(sel);
    var openCount = list.filter(function (r) { return !r.done; }).length;
    return '<main class="screen has-nav">' +
      '<div class="top">' + LOGO(44) + '<div style="display:flex;gap:8px">' +
        '<button type="button" class="icon-btn" data-act="bell" aria-label="Notifications">' + I.bell + (cOver ? '<span style="position:absolute;top:10px;right:11px;width:8px;height:8px;border-radius:999px;background:#D9261C"></span>' : '') + '</button>' +
        '<button type="button" class="icon-btn" data-act="lock" aria-label="Lock app">' + I.lock + '</button></div></div>' +
      '<p class="muted" style="margin-top:14px;font-size:14px;font-weight:600">' + fmtLong(today) + '</p>' +
      '<h1 style="margin-top:2px">Good <span class="serif">' + greet + '</span></h1>' +
      '<div class="week"><button type="button" class="wk-nav" data-act="week" data-n="-7" aria-label="Previous week">' + I.left + '</button><div class="days" role="group" aria-label="Choose a day">' + days + '</div><button type="button" class="wk-nav" data-act="week" data-n="7" aria-label="Next week">' + I.right + '</button></div>' +
      '<div class="stats">' +
        '<button type="button" class="stat" data-act="day" data-d="' + todayStr + '" style="background:#CFEBD9"><strong>' + cToday + '</strong><span style="color:#24503A">Today</span></button>' +
        '<button type="button" class="stat" data-act="listWeek" style="background:#DDD9F7"><strong>' + cWeek + '</strong><span style="color:#3B3760">This week</span></button>' +
        '<button type="button" class="stat" data-act="listOverdue" style="background:#FFC8BD"><strong>' + cOver + '</strong><span style="color:#6B2A1F">Overdue</span></button></div>' +
      (seedLoaded() ? '' : '<div style="margin-top:14px">' + seedBox() + '</div>') +
      '<div class="sec-head"><h2>' + esc(title) + '</h2>' + (S.sel !== todayStr ? '<button type="button" class="mini" data-act="day" data-d="' + todayStr + '" style="background:#fff;height:36px">Back to today</button>' : '<span class="muted" style="font-size:13px;font-weight:600">' + openCount + ' reminder' + (openCount === 1 ? '' : 's') + '</span>') + '</div>' +
      '<div class="list">' + (list.length ? list.map(function (r) { return card(r, false); }).join('') : '<div class="empty">No reminders for this day.<br>Tap <strong>+</strong> to add one.</div>') + '</div>' +
      nav('home') + '</main>';
  }

  function vList() {
    var now = Date.now(), today = new Date(), cws = weekStart(today), cwe = addDays(cws, 7), items, title, sub, active = 'upcoming';
    if (S.list === 'done') {
      items = data.filter(function (r) { return r.done; }).sort(function (a, b) { return (b.doneAt || 0) - (a.doneAt || 0); });
      title = 'Completed'; sub = 'Finished reminders'; active = 'done';
    } else if (S.list === 'overdue') {
      items = data.filter(function (r) { return !r.done && when(r).getTime() < now; }).sort(function (a, b) { return when(a) - when(b); });
      title = 'Overdue'; sub = 'Past their time and not done';
    } else if (S.list === 'week') {
      items = data.filter(function (r) { var w = when(r); return !r.done && w >= cws && w < cwe; }).sort(function (a, b) { return when(a) - when(b); });
      title = 'This week'; sub = fmtShort(cws) + ' – ' + fmtShort(addDays(cwe, -1));
    } else {
      items = data.filter(function (r) { return !r.done && when(r).getTime() >= now; }).sort(function (a, b) { return when(a) - when(b); });
      title = 'Upcoming'; sub = 'Everything still to come';
    }
    var html = '', last = '';
    items.forEach(function (r) {
      if (S.list !== 'done' && r.date !== last) { html += '<p class="date-head">' + fmtLong(parseYmd(r.date)) + '</p>'; last = r.date; }
      html += card(r, S.list === 'done');
    });
    return '<main class="screen has-nav">' +
      '<div class="top"><button type="button" class="icon-btn" data-act="home" aria-label="Back">' + I.back + '</button>' + LOGO(36) + '<span style="width:44px"></span></div>' +
      '<h1 style="margin-top:18px">' + esc(title) + '</h1><p class="muted" style="margin-top:4px;font-size:14px">' + esc(sub) + '</p>' +
      '<div class="list" style="margin-top:10px">' + (html || '<div class="empty">Nothing here yet.</div>') + '</div>' +
      (S.list === 'done' && items.length ? '<button type="button" class="btn white" style="margin-top:14px" data-act="clearDone">Clear completed</button>' : '') +
      nav(active) + '</main>';
  }

  function vForm() {
    var r = S.edit ? byId(S.edit) : null;
    var f = r || { title: '', client: '', phone: '', location: '', date: S.sel || ymd(new Date()), time: '', type: 'Site visit', remind: 30, notes: '' };
    if (!r && !f.time) { var n = new Date(); n.setMinutes(0); n.setHours(n.getHours() + 1); f.time = pad(n.getHours()) + ':00'; }
    var types = Object.keys(TYPES).map(function (k) {
      var on = f.type === k;
      return '<button type="button" class="chip" data-act="chip" data-group="type" data-v="' + k + '" aria-pressed="' + on + '" style="background:' + (on ? TYPES[k].bg : '#fff') + '" data-bg="' + TYPES[k].bg + '">' + k + '</button>';
    }).join('');
    var rem = REMINDS.map(function (x) {
      return '<button type="button" class="chip dark" data-act="chip" data-group="remind" data-v="' + x[0] + '" aria-pressed="' + (f.remind === x[0]) + '">' + x[1] + '</button>';
    }).join('');
    return '<main class="screen">' +
      '<div class="top"><button type="button" class="icon-btn" data-act="' + (r ? 'open' : 'home') + '" data-id="' + (r ? esc(r.id) : '') + '" aria-label="Back">' + I.back + '</button><strong style="font-size:15px">' + (r ? 'Edit reminder' : 'New reminder') + '</strong><span style="width:44px"></span></div>' +
      '<form class="form" id="rform" novalidate>' +
        '<label>Event title *<input name="title" required maxlength="120" placeholder="e.g. Mandap layout check" value="' + esc(f.title) + '"></label>' +
        '<label>Client<input name="client" maxlength="120" placeholder="Client or parivar name" value="' + esc(f.client) + '" autocomplete="off"></label>' +
        '<label>Client phone<input name="phone" type="tel" inputmode="tel" maxlength="20" placeholder="For the call button" value="' + esc(f.phone) + '"></label>' +
        '<div style="display:flex;flex-direction:column;gap:6px"><label for="locIn" style="flex-direction:row;justify-content:space-between;align-items:center">Location<span style="font-size:12px;font-weight:600;color:#5A5A5A">Paste a Google Maps link</span></label>' +
          '<div style="display:flex;gap:8px"><input id="locIn" name="location" maxlength="600" placeholder="Paste Google Maps link or type address" value="' + esc(f.location) + '" style="flex:1;min-width:0"><button type="button" class="icon-btn" data-act="pasteLoc" aria-label="Paste from clipboard" style="background:#141414;color:#fff;width:50px;height:50px;flex:0 0 50px;border-radius:16px">' + I.clip + '</button></div>' +
          '<div id="locPrev">' + mapCard(f.location, 140) + '</div></div>' +
        '<div class="grid2"><label>Date *<input name="date" type="date" required value="' + esc(f.date) + '"></label><label>Time *<input name="time" type="time" required value="' + esc(f.time) + '"></label></div>' +
        '<fieldset><legend>Type</legend><div class="chips">' + types + '</div><input type="hidden" name="type" value="' + esc(f.type) + '"></fieldset>' +
        '<fieldset><legend>Remind me</legend><div class="chips">' + rem + '</div><input type="hidden" name="remind" value="' + f.remind + '"></fieldset>' +
        '<label>Notes<textarea name="notes" maxlength="1000" placeholder="Anything to remember">' + esc(f.notes) + '</textarea></label>' +
        '<p class="err" id="formErr" role="alert"></p>' +
        '<div class="bottom"><div class="inner"><button type="submit" class="btn">' + I.check + ' Save reminder</button></div></div>' +
      '</form></main>';
  }

  function alertAt(r) {
    if (r.done) return null;
    var t = when(r).getTime() - (r.remind || 0) * 60000;
    if (r.snoozeUntil && r.snoozeUntil > t) t = r.snoozeUntil;
    return t;
  }

  function vDetail() {
    var r = byId(S.id);
    if (!r) { S.screen = 'home'; return vHome(); }
    var t = fmtTime(r.time), ty = TYPES[r.type] || TYPES.Event, a = alertAt(r);
    var pill = r.done ? I.check + ' Completed' :
      (r.snoozeUntil && r.snoozeUntil > Date.now() ? I.snooze + ' Snoozed until ' + fmtClock(r.snoozeUntil)
        : I.bell + ' Reminds at ' + fmtClock(a) + ' · ' + remindLabel(r.remind));
    var rows = '';
    if (r.client || r.phone) rows += '<div class="info"><div style="flex:1;min-width:0"><span class="lbl">CLIENT</span><span class="val">' + esc(r.client || r.phone) + '</span>' + (r.client && r.phone ? '<span class="muted" style="font-size:13px">' + esc(r.phone) + '</span>' : '') + '</div>' +
      (r.phone ? '<a class="icon-btn" style="background:#CFEBD9;color:#0A3D2A" href="' + esc(telHref(r.phone)) + '" aria-label="Call client">' + I.phone + '</a>' : '') + '</div>';
    if (r.location) { var mi = mapInfo(r.location); rows += '<div class="info" style="display:block;padding:8px">' + mapCard(r.location, 170) +
      '<div style="display:flex;align-items:center;gap:10px;padding:10px 6px 4px"><div style="flex:1;min-width:0"><span class="lbl">LOCATION</span><span class="val">' + esc(/^https?:/i.test(r.location) ? mi.label : r.location) + '</span></div>' +
      '<a class="mini" style="background:#141414;color:#fff" href="' + esc(dirHref(r.location)) + '" target="_blank" rel="noopener">' + I.nav + ' Directions</a></div></div>'; }
    if (r.notes) rows += '<div class="info" style="display:block"><span class="lbl">NOTES</span><p style="margin-top:4px;font-size:15px;line-height:1.45;white-space:pre-wrap">' + esc(r.notes) + '</p></div>';
    return '<main class="screen">' +
      '<div class="top"><button type="button" class="icon-btn" data-act="back" aria-label="Back">' + I.back + '</button><strong style="font-size:15px">Reminder</strong><button type="button" class="icon-btn" data-act="edit" data-id="' + esc(r.id) + '" aria-label="Edit reminder">' + I.edit + '</button></div>' +
      '<section class="hero" style="background:' + ty.bg + '"><span class="tag" style="background:#fff;color:' + ty.fg + ';font-size:12px;padding:5px 11px">' + esc(r.type) + '</span>' +
        '<h1 style="margin-top:12px">' + esc(r.title) + '</h1>' +
        '<div class="big"><strong>' + t.t + '</strong><span style="font-size:18px;font-weight:700">' + t.ap + '</span></div>' +
        '<p style="margin-top:4px;font-size:15px;font-weight:600;color:' + ty.fg + '">' + fmtLong(parseYmd(r.date)) + ' ' + parseYmd(r.date).getFullYear() + '</p>' +
        '<p class="pill">' + pill + '</p></section>' +
      '<div class="list" style="margin-top:12px">' + rows + '</div>' +
      '<div class="linkrow">' +
        '<button type="button" class="mini" style="background:#fff" data-act="ics" data-id="' + esc(r.id) + '">' + I.calplus + ' Phone calendar</button>' +
        '<a class="mini" style="background:#fff" target="_blank" rel="noopener" href="' + esc(gcalHref(r)) + '">' + I.calplus + ' Google Calendar</a>' +
        '<a class="mini" style="background:#fff" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(shareText(r)) + '">' + I.wa + ' Share</a>' +
      '</div>' +
      '<button type="button" class="btn ghost" style="color:#B3261E;margin-top:8px" data-act="delete" data-id="' + esc(r.id) + '">Delete reminder</button>' +
      '<div class="bottom"><div class="inner"><div class="row">' +
        (r.done ? '<button type="button" class="btn white" data-act="undone" data-id="' + esc(r.id) + '">Mark not done</button>'
          : '<button type="button" class="btn white" data-act="snooze" data-id="' + esc(r.id) + '">' + I.snooze + ' Snooze 10 min</button><button type="button" class="btn green" data-act="markdone" data-id="' + esc(r.id) + '">' + I.check + ' Mark done</button>') +
      '</div></div></div></main>';
  }

  function notifStatus() {
    if (!('Notification' in window)) return { key: 'none', text: isIOS() && !standalone() ? 'Open the app from your Home Screen to use notifications (iOS 16.4 or newer).' : 'This browser cannot show notifications.' };
    if (Notification.permission === 'granted') return { key: 'on', text: 'On. Alerts appear at each reminder time.' };
    if (Notification.permission === 'denied') return { key: 'blocked', text: 'Blocked. Turn them on in your phone Settings → Notifications → Reminders (or the browser site settings).' };
    return { key: 'off', text: 'Off. Turn them on to get alerts.' };
  }

  function seedLoaded() { return !!localStorage.getItem(K_SEED); }
  function seedBox() {
    return '<div class="setting" style="background:#FBE9A9"><h3>Add WhatsApp tasks</h3>' +
      '<p style="color:#4A3F12">All the meetings and tasks from the "Reminder @ Vairagya" WhatsApp group. Enter the 10-letter code once to add them to this phone.</p>' +
      '<form id="seedForm" class="form" style="margin-top:0;gap:8px;flex:0 0 auto" novalidate>' +
        '<input id="seedCode" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="14" placeholder="XXXXX-XXXXX" aria-label="Code" style="letter-spacing:.1em;text-transform:uppercase;font-weight:700">' +
        '<button type="submit" class="btn small">Add tasks</button>' +
        '<p id="seedMsg" role="status" style="font-size:13px;color:#6B2A1F;margin:0"></p></form></div>';
  }
  function b64u8(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function loadSeed(form) {
    var inp = document.getElementById('seedCode'), msg = document.getElementById('seedMsg'), btn = form.querySelector('button');
    var code = String(inp.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 10) { msg.textContent = 'The code has 10 letters and numbers.'; inp.focus(); return; }
    if (!window.crypto || !crypto.subtle) { msg.textContent = 'Open the app from reminder.vairagyaevents.com (https) to do this.'; return; }
    btn.disabled = true; msg.textContent = 'Unlocking…';
    fetch('wa-history.json', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('net'); return r.json(); }).then(function (f) {
      return crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']).then(function (k) {
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64u8(f.salt), iterations: f.iter, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      }).then(function (key) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64u8(f.iv) }, key, b64u8(f.ct)); });
    }).then(function (buf) {
      var list = JSON.parse(new TextDecoder().decode(buf)), added = 0;
      list.forEach(function (r) { if (r && r.id && r.title && !byId(r.id)) { data.push(r); added++; } });
      save(); localStorage.setItem(K_SEED, String(Date.now()));
      render(); toast('Added ' + added + ' tasks from WhatsApp.');
    }).catch(function (err) {
      btn.disabled = false;
      msg.textContent = err && err.name === 'OperationError' ? 'That code is not right. Check it and try again.' : 'Could not load. Check the internet and try again.';
    });
  }

  function vSettings() {
    var ns = notifStatus();
    return '<main class="screen has-nav">' +
      '<div class="top">' + LOGO(44) + '<span></span></div>' +
      '<h1 style="margin-top:18px">Settings</h1>' +
      '<div class="list" style="margin-top:14px">' +
        '<div class="setting"><h3>Notifications</h3><p>' + esc(ns.text) + '</p>' +
          (ns.key === 'off' ? '<button type="button" class="btn small" data-act="allowNotif">Turn on notifications</button>' : '') +
          (ns.key === 'on' ? '<button type="button" class="btn small white" style="box-shadow:inset 0 0 0 1.5px #141414" data-act="testNotif">Send a test notification</button>' : '') +
          '<p style="font-size:13px">Alerts come while the app is open or running in the background. For a guaranteed alert even when the phone is locked, also tap <strong>Phone calendar</strong> on a reminder.</p></div>' +
        (seedLoaded() ? '<div class="setting"><h3>WhatsApp tasks</h3><p>Added from the "Reminder @ Vairagya" group on ' + esc(fmtShort(new Date(+localStorage.getItem(K_SEED)))) + '.</p></div>' : seedBox()) +
        '<div class="setting"><h3>Backup</h3><p>Your reminders are saved only on this phone. Download a backup now and then, so you can restore them on a new phone.</p>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn small" data-act="export">Download backup</button>' +
          '<label class="btn small white" style="box-shadow:inset 0 0 0 1.5px #141414;cursor:pointer">Restore backup<input type="file" id="importFile" accept="application/json,.json" class="sr"></label></div></div>' +
        '<div class="setting"><h3>App</h3><p>' + (standalone() ? 'Installed on Home Screen.' : 'Running in the browser. Add it to your Home Screen for notifications.') + ' ' + data.length + ' reminder' + (data.length === 1 ? '' : 's') + ' saved.</p>' +
          '<button type="button" class="btn small" data-act="lock">' + I.lock + ' Lock now</button></div>' +
      '</div>' + nav('settings') + '</main>';
  }

  var VIEWS = { install: vInstall, pin: vPin, notify: vNotify, home: vHome, list: vList, form: vForm, detail: vDetail, settings: vSettings };
  function render() {
    var sc = document.getElementById('seedCode'), keep = sc ? sc.value : '';
    app.innerHTML = VIEWS[S.screen]();
    if (keep && (sc = document.getElementById('seedCode'))) sc.value = keep; if (S.screen === 'pin' && pinTimer == null) startPinTimer(); }

  // ---------- calendar & share ----------
  function icsEsc(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function icsDate(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00'; }
  function utcStamp(d) { return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z'; }
  function details(r) { return [r.client && 'Client: ' + r.client, r.phone && 'Phone: ' + r.phone, r.notes].filter(Boolean).join('\n'); }
  function buildIcs(r) {
    var s = when(r), e = new Date(s.getTime() + 60 * 60000);
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vairagya Events//Reminders//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + r.id + '@vairagyaevents.com', 'DTSTAMP:' + utcStamp(new Date()), 'DTSTART:' + icsDate(s), 'DTEND:' + icsDate(e),
      'SUMMARY:' + icsEsc(r.title), r.location ? 'LOCATION:' + icsEsc(r.location) : null, 'DESCRIPTION:' + icsEsc(details(r)),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(r.title), 'TRIGGER:-PT' + (r.remind || 0) + 'M', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  }
  function gcalHref(r) {
    var s = when(r), e = new Date(s.getTime() + 60 * 60000);
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(r.title) +
      '&dates=' + icsDate(s) + '/' + icsDate(e) + '&ctz=Asia/Kolkata&details=' + encodeURIComponent(details(r)) +
      '&location=' + encodeURIComponent(r.location || '');
  }
  function shareText(r) {
    return r.title + '\n' + fmtLong(parseYmd(r.date)) + ', ' + fmtTime(r.time).s + (r.client ? '\nClient: ' + r.client : '') + (r.location ? '\nLocation: ' + r.location : '') + '\n— Vairagya Events';
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }

  // ---------- notifications ----------
  function showNotification(r) {
    var mins = Math.round((when(r).getTime() - Date.now()) / 60000);
    var lead = mins > 1 ? 'In ' + (mins >= 60 ? Math.round(mins / 60) + ' h' : mins + ' min') : 'Now';
    var title = lead + ': ' + r.title;
    var locL = r.location ? (/^https?:/i.test(r.location) ? ((mapInfo(r.location) || {}).label || '') : r.location) : '';
    var body = [fmtTime(r.time).s, r.client, locL].filter(Boolean).join(' · ');
    var shown = false;
    if ('Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) {
      shown = true;
      navigator.serviceWorker.ready.then(function (reg) {
        return reg.showNotification(title, { body: body, tag: 'vr-' + r.id, renotify: true, icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', data: { id: r.id } });
      }).catch(function () { try { new Notification(title, { body: body, icon: '/icons/icon-192.png' }); } catch (e) {} });
    }
    if (document.visibilityState === 'visible' || !shown) {
      toast(title + ' · ' + body, 'Open', function () { go('detail', { id: r.id }); });
    }
  }
  function checkAlerts() {
    var now = Date.now(), changed = false;
    data.forEach(function (r) {
      var a = alertAt(r);
      if (a == null) return;
      if (now >= a && r.notifiedFor !== a && now - a < 12 * 3600 * 1000) { r.notifiedFor = a; changed = true; showNotification(r); }
    });
    if (changed) { save(); if (S.screen === 'home' || S.screen === 'list') render(); }
  }

  // ---------- flow ----------
  function unlocked() { return sessionStorage.getItem(S_UNLOCK) === '1'; }
  function afterUnlock() {
    var target = S.pendingOpen && byId(S.pendingOpen) ? S.pendingOpen : null;
    S.pendingOpen = null;
    if ('Notification' in window && Notification.permission === 'default' && !localStorage.getItem(K_ASKED)) { if (target) S.id = target; go('notify'); return; }
    if (target) go('detail', { id: target }); else go('home');
  }
  function start() {
    if (!standalone() && !localStorage.getItem(K_SKIP)) { go('install'); return; }
    if (!unlocked()) { S.pin = ''; go('pin'); return; }
    afterUnlock();
  }
  function lockNow() { sessionStorage.removeItem(S_UNLOCK); S.pin = ''; go('pin'); }

  // ---------- pin ----------
  var pinTimer = null;
  function startPinTimer() {
    pinTimer = setInterval(function () {
      if (S.screen !== 'pin') { clearInterval(pinTimer); pinTimer = null; return; }
      var left = (+localStorage.getItem(K_LOCKUNTIL) || 0) - Date.now();
      var msg = document.getElementById('pinmsg');
      if (left > 0 && msg) msg.textContent = 'Too many tries. Wait ' + Math.ceil(left / 1000) + ' s.';
      else if (left <= 0 && localStorage.getItem(K_LOCKUNTIL)) { localStorage.removeItem(K_LOCKUNTIL); fails = 0; render(); }
    }, 500);
  }
  function pinPress(k) {
    if ((+localStorage.getItem(K_LOCKUNTIL) || 0) > Date.now()) return;
    if (k === 'del') S.pin = S.pin.slice(0, -1);
    else if (S.pin.length < 4) S.pin += k;
    render();
    if (S.pin.length === 4) {
      var dots = document.getElementById('dots');
      sha256('vairagya-rem:' + S.pin).then(function (hx) { pinResult(dots, hx === PIN_HASH); });
    }
  }
  function sha256(txt) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function pinResult(dots, ok) {
    {
      if (ok) {
        dots.classList.add('ok'); fails = 0;
        sessionStorage.setItem(S_UNLOCK, '1');
        setTimeout(function () { S.pin = ''; afterUnlock(); }, 300);
      } else {
        fails++; dots.classList.add('bad');
        document.getElementById('pinmsg').textContent = 'Wrong PIN. Try again.';
        if (fails >= 5) localStorage.setItem(K_LOCKUNTIL, String(Date.now() + 30000));
        setTimeout(function () { S.pin = ''; render(); if (fails < 5) document.getElementById('pinmsg').textContent = 'Wrong PIN. Try again.'; }, 650);
      }
    }
  }

  // ---------- actions ----------
  function setNotifAsked() { localStorage.setItem(K_ASKED, '1'); }
  function requestNotif(thenGo) {
    setNotifAsked();
    if (!('Notification' in window)) { toast(notifStatus().text); if (thenGo) afterUnlock(); else render(); return; }
    var p = Notification.requestPermission(function () {});
    var done = function (res) {
      if (res === 'granted') toast('Notifications are on.');
      else if (res === 'denied') toast('Notifications are blocked. You can turn them on later in Settings.');
      if (thenGo) { var t = S.id; if (t && byId(t)) go('detail', { id: t }); else go('home'); } else render();
    };
    if (p && p.then) p.then(done); else setTimeout(function () { done(Notification.permission); }, 500);
  }

  var A = {
    os: function (el) { S.os = el.dataset.os; render(); },
    install: function () { if (!deferredInstall) return; deferredInstall.prompt(); deferredInstall.userChoice.then(function () { deferredInstall = null; render(); }); },
    added: function () { if (standalone()) { start(); return; } toast(S.os === 'ios' ? 'Now close Safari and open "Reminders" from your Home Screen.' : 'Now open "Vairagya Reminders" from your Home Screen.'); },
    skipInstall: function () { localStorage.setItem(K_SKIP, '1'); start(); },
    key: function (el) { pinPress(el.dataset.k); },
    allowNotif: function () { requestNotif(S.screen === 'notify'); },
    skipNotif: function () { setNotifAsked(); var t = S.id; if (t && byId(t)) go('detail', { id: t }); else go('home'); },
    home: function () { go('home'); },
    back: function () { go(S.from === 'list' ? 'list' : 'home'); },
    day: function (el) { S.sel = el.dataset.d; go('home'); },
    week: function (el) { S.sel = ymd(addDays(parseYmd(S.sel), +el.dataset.n)); go('home'); },
    listUpcoming: function () { go('list', { list: 'upcoming' }); },
    listWeek: function () { go('list', { list: 'week' }); },
    listOverdue: function () { go('list', { list: 'overdue' }); },
    listDone: function () { go('list', { list: 'done' }); },
    settings: function () { go('settings'); },
    bell: function () { var ns = notifStatus(); if (ns.key === 'on') toast('Notifications are on.'); else go('settings'); },
    lock: lockNow,
    new: function () { go('form', { edit: null }); },
    edit: function (el) { go('form', { edit: el.dataset.id }); },
    open: function (el) { if (!el.dataset.id) { go('home'); return; } S.from = S.screen === 'list' ? 'list' : 'home'; go('detail', { id: el.dataset.id }); },
    chip: function (el) {
      var g = el.dataset.group, form = document.getElementById('rform');
      form.querySelectorAll('[data-group="' + g + '"]').forEach(function (b) {
        b.setAttribute('aria-pressed', 'false'); if (g === 'type') b.style.background = '#fff';
      });
      el.setAttribute('aria-pressed', 'true'); if (g === 'type') el.style.background = el.dataset.bg;
      form.elements[g].value = el.dataset.v;
    },
    snooze: function (el) { var r = byId(el.dataset.id); if (!r) return; r.snoozeUntil = Date.now() + 10 * 60000; save(); toast('Snoozed. You\'ll be reminded at ' + fmtClock(r.snoozeUntil) + '.'); render(); },
    markdone: function (el) {
      var r = byId(el.dataset.id); if (!r) return; r.done = true; r.doneAt = Date.now(); save();
      toast('Marked as done.', 'Undo', function () { r.done = false; r.doneAt = null; save(); render(); }); go('home');
    },
    undone: function (el) { var r = byId(el.dataset.id); if (!r) return; r.done = false; r.doneAt = null; r.notifiedFor = null; save(); render(); },
    delete: function (el) {
      var r = byId(el.dataset.id); if (!r) return;
      if (!confirm('Delete "' + r.title + '"? This cannot be undone.')) return;
      data = data.filter(function (x) { return x.id !== r.id; }); save(); toast('Reminder deleted.'); go('home');
    },
    clearDone: function () {
      var n = data.filter(function (r) { return r.done; }).length;
      if (!n || !confirm('Clear ' + n + ' completed reminder' + (n === 1 ? '' : 's') + '?')) return;
      data = data.filter(function (r) { return !r.done; }); save(); render();
    },
    ics: function (el) { var r = byId(el.dataset.id); if (!r) return; download((r.title.replace(/[^\w\- ]+/g, '').trim() || 'reminder') + '.ics', buildIcs(r), 'text/calendar'); },
    testNotif: function () { showNotification({ id: 'test', title: 'Test reminder', date: ymd(new Date()), time: pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()), client: 'Vairagya Events', location: '' }); },
    pasteLoc: function () {
      var inp = document.getElementById('locIn');
      if (!navigator.clipboard || !navigator.clipboard.readText) { inp.focus(); toast('Long-press the Location box and tap Paste.'); return; }
      navigator.clipboard.readText().then(function (t) { if (t) { inp.value = t.trim(); updateLocPrev(); } else toast('Clipboard is empty.'); })
        .catch(function () { inp.focus(); toast('Long-press the Location box and tap Paste.'); });
    },
    export: function () { download('vairagya-reminders-backup-' + ymd(new Date()) + '.json', JSON.stringify({ app: 'vairagya-reminders', version: 1, exportedAt: new Date().toISOString(), reminders: data }, null, 2), 'application/json'); }
  };

  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || !app.contains(el)) return;
    var fn = A[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el); }
  });

  app.addEventListener('submit', function (e) {
    if (e.target.id === 'seedForm') { e.preventDefault(); loadSeed(e.target); return; }
    if (e.target.id !== 'rform') return;
    e.preventDefault();
    var f = e.target.elements, err = document.getElementById('formErr');
    var v = function (n) { return String(f[n].value || '').trim(); };
    ['title', 'date', 'time'].forEach(function (n) { f[n].removeAttribute('aria-invalid'); });
    var missing = ['title', 'date', 'time'].filter(function (n) { return !v(n); });
    if (missing.length) {
      missing.forEach(function (n) { f[n].setAttribute('aria-invalid', 'true'); });
      err.textContent = 'Please fill in the event title, date and time.'; f[missing[0]].focus(); return;
    }
    var existing = S.edit ? byId(S.edit) : null;
    var r = existing || { id: uid(), createdAt: Date.now(), done: false };
    var timingChanged = !existing || existing.date !== v('date') || existing.time !== v('time') || existing.remind !== +v('remind');
    r.title = v('title'); r.client = v('client'); r.phone = v('phone'); r.location = v('location');
    r.date = v('date'); r.time = v('time'); r.type = TYPES[v('type')] ? v('type') : 'Event'; r.remind = +v('remind') || 0; r.notes = v('notes');
    if (timingChanged) { r.snoozeUntil = null; r.notifiedFor = null; }
    if (!existing) data.push(r);
    save();
    S.sel = r.date; S.from = 'home';
    var a = alertAt(r);
    toast(a && a > Date.now() ? 'Saved. Reminder at ' + fmtClock(a) + ', ' + fmtShort(new Date(a)) + '.' : 'Saved.');
    go('detail', { id: r.id, edit: null });
    checkAlerts();
  });

  var locTimer = null;
  function updateLocPrev() { var inp = document.getElementById('locIn'), box = document.getElementById('locPrev'); if (inp && box) box.innerHTML = mapCard(inp.value, 140); }
  app.addEventListener('input', function (e) { if (e.target.id === 'locIn') { clearTimeout(locTimer); locTimer = setTimeout(updateLocPrev, 600); } });

  app.addEventListener('change', function (e) {
    if (e.target.id !== 'importFile' || !e.target.files[0]) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(reader.result), list = Array.isArray(obj) ? obj : obj.reminders;
        if (!Array.isArray(list)) throw new Error('bad');
        var ok = list.filter(function (r) { return r && r.id && r.title && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && /^\d{2}:\d{2}$/.test(r.time); });
        ok.forEach(function (r) { var cur = byId(r.id); if (cur) data[data.indexOf(cur)] = r; else data.push(r); });
        save(); toast('Restored ' + ok.length + ' reminder' + (ok.length === 1 ? '' : 's') + '.'); render();
      } catch (err) { toast('That file is not a Vairagya Reminders backup.'); }
    };
    reader.readAsText(e.target.files[0]);
  });

  document.addEventListener('keydown', function (e) {
    if (S.screen !== 'pin') return;
    if (/^[0-9]$/.test(e.key)) pinPress(e.key);
    else if (e.key === 'Backspace') pinPress('del');
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { sessionStorage.setItem(S_HIDDEN, String(Date.now())); return; }
    var hid = +sessionStorage.getItem(S_HIDDEN) || 0;
    if (hid && Date.now() - hid > RELOCK_MS && unlocked() && ['install', 'pin'].indexOf(S.screen) < 0) { lockNow(); }
    load(); checkAlerts();
    if (S.screen === 'home') render();
  });

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; if (S.screen === 'install') render(); });
  window.addEventListener('appinstalled', function () { deferredInstall = null; toast('Installed. Open it from your Home Screen.'); });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('/sw.js').catch(function () {});
    navigator.serviceWorker.addEventListener('message', function (e) {
      if (e.data && e.data.type === 'open' && e.data.id) { if (unlocked()) go('detail', { id: e.data.id }); else S.pendingOpen = e.data.id; }
    });
  }

  // ---------- boot ----------
  load();
  var q = new URLSearchParams(location.search);
  if (q.get('r')) { S.pendingOpen = q.get('r'); history.replaceState(null, '', '/'); }
  start();
  checkAlerts();
  setInterval(checkAlerts, 15000);
})();
