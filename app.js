/* Vairagya Reminders: reminders shared through the Vairagya server; push alerts 15, 10, 5 and 1 min before */
(function () {
  'use strict';

  // ---------- config ----------
  var K_DATA = 'vr_reminders_v1';
  var K_SKIP = 'vr_skip_install';
  var K_ASKED = 'vr_notif_asked';
  var K_LOCKUNTIL = 'vr_lock_until';
  var S_UNLOCK = 'vr_unlocked';
  var S_HIDDEN = 'vr_hidden_at';
  var RELOCK_MS = 5 * 60 * 1000;
  // ---------- server (Supabase function) ----------
  var API = 'https://gfmlbmtengtvigwpjlss.supabase.co/functions/v1/vr-api';
  var VAPID_PUBLIC = '';  // the server sends its push key at login
  var OFFSETS = [15, 10, 5, 1];
  var K_TOKEN = 'vr_token', K_DIRTY = 'vr_dirty', K_DEL = 'vr_deleted', K_CURSOR = 'vr_cursor', K_SYNCAT = 'vr_synced_at';
  var K_PUSHEP = 'vr_push_endpoint', K_PUSHAT = 'vr_push_at', K_LSENT = 'vr_local_sent', K_MIG = 'vr_migrated_v6', K_VAPID = 'vr_vapid', K_PINV = 'vr_pin_verifier', K_PINLEN = 'vr_pin_len', K_ME = 'vr_me';
  var TYPES = {
    'Site visit': { bg: '#FAD3DE', fg: '#6B2A3D' },
    'Meeting': { bg: '#DDD9F7', fg: '#3B3760' },
    'Call': { bg: '#FBE9A9', fg: '#5A4A14' },
    'Event': { bg: '#CFEBD9', fg: '#24503A' }
  };
  var REMINDS = [[0, 'None'], [30, '30 min before'], [60, '1 hour before'], [1440, '1 day before']];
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
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function touch(r, keepTime) { if (!keepTime) r.updatedAt = Date.now(); else r.updatedAt = r.updatedAt || keepTime; var d = jget(K_DIRTY, {}); d[r.id] = 1; jset(K_DIRTY, d); }
  function tomb(id) { var t = jget(K_DEL, {}); t[id] = Date.now(); jset(K_DEL, t); var d = jget(K_DIRTY, {}); delete d[id]; jset(K_DIRTY, d); }
  function persist() { save(); syncSoon(); }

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

  function pinLen() { return +localStorage.getItem(K_PINLEN) || 4; }
  function me() { return jget(K_ME, null); }
  function who() { return S.who || me(); }
  function verifier() { var v = jget(K_PINV, null), m = who(); return v && m && v.admin === m.id ? v : null; }
  function dotsHtml(val, len) {
    var n = Math.max(len, val.length), d = '';
    for (var i = 0; i < n; i++) d += '<span class="dot' + (i < val.length ? ' on' : '') + '"></span>';
    return '<div class="dots" id="dots" role="img" aria-label="' + val.length + ' digits entered">' + d + '</div>';
  }
  function keypad(act, disabled) {
    return '<div class="keypad">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'ok', '0', 'del'].map(function (k) {
      var dis = disabled ? ' disabled' : '';
      if (k === 'del') return '<button type="button" class="key plain" data-act="' + act + '" data-k="del" aria-label="Delete"' + dis + '>⌫</button>';
      if (k === 'ok') return '<button type="button" class="key plain" data-act="' + act + '" data-k="ok" aria-label="OK" style="font-size:17px;font-weight:800"' + dis + '>OK</button>';
      return '<button type="button" class="key" data-act="' + act + '" data-k="' + k + '" aria-label="Digit ' + k + '"' + dis + '>' + k + '</button>';
    }).join('') + '</div>';
  }
  function vWho() {
    var list = S.whoList, setup = S.whoSetup, body;
    if (!list && !S.whoErr) { loadWho(); body = '<p class="muted" style="margin-top:20px">Loading…</p>'; }
    else if (S.whoErr && !list) body = '<p class="pinmsg" role="alert" style="margin-top:18px">' + esc(S.whoErr) + '</p><button type="button" class="btn small" style="margin-top:8px" data-act="whoRetry">Try again</button>';
    else if (setup) body = '<p class="muted" style="margin-top:8px;font-size:14px;max-width:310px;line-height:1.5">First-time setup. Type your name, then the 8-digit setup code from the server.</p>' +
      '<form class="form" id="setupForm" style="width:100%;max-width:330px;margin-top:16px;text-align:left" novalidate><label>Your name<input id="setupName" maxlength="30" autocomplete="name" placeholder="e.g. Ishan" value="' + esc(S.setupName || '') + '"></label>' +
      '<button type="submit" class="btn" style="margin-top:12px">Next ' + I.arrow + '</button></form>';
    else body = '<div style="display:flex;flex-direction:column;gap:10px;width:100%;max-width:330px;margin-top:18px">' + list.map(function (a) {
        return '<button type="button" class="btn white" style="box-shadow:inset 0 0 0 1.5px #141414;justify-content:flex-start;padding:0 20px" data-act="pickAdmin" data-id="' + esc(a.id) + '">' + esc(a.name) + '</button>';
      }).join('') + '</div><p class="muted" style="margin-top:14px;font-size:13px">Not in the list? Ask an admin to add you in Settings.</p>';
    return '<main class="screen center" style="padding-top:calc(clamp(18px,6vh,56px) + env(safe-area-inset-top))">' + LOGO(64) +
      '<h1 style="margin-top:clamp(12px,3vh,28px);font-size:clamp(23px,6.6vw,28px)">' + (setup ? 'Set up <span class="serif">admins</span>' : 'Who is <span class="serif">using</span> this phone?') + '</h1>' +
      (S.pinMsg ? '<div class="pinmsg" role="alert">' + esc(S.pinMsg) + '</div>' : '') + body + '</main>';
  }
  function loadWho() {
    if (!API) { S.whoList = []; return; }
    if (S.whoBusy) return; S.whoBusy = true;
    api('admins', {}).then(function (j) { S.whoList = j.admins || []; S.whoSetup = !!j.setup; S.whoErr = ''; }, function (e) { S.whoErr = 'Internet is needed the first time. ' + e.message; })
      .then(function () { S.whoBusy = false; if (S.screen === 'who') render(); });
  }
  function vPin() {
    var lockLeft = Math.max(0, (+localStorage.getItem(K_LOCKUNTIL) || 0) - Date.now());
    var msg = lockLeft ? 'Too many tries. Wait ' + Math.ceil(lockLeft / 1000) + ' s.' : (S.pinMsg || '');
    var known = !!verifier(), w = who(), setup = !!S.setupName;
    return '<main class="screen center" style="padding-top:calc(clamp(18px,6vh,56px) + env(safe-area-inset-top))">' +
      LOGO(64) +
      '<h1 style="margin-top:clamp(12px,3vh,28px);font-size:clamp(23px,6.6vw,28px)">' + (setup ? 'Enter the <span class="serif">setup code</span>' : (w ? esc(w.name) + ', enter your <span class="serif">PIN</span>' : 'Enter your <span class="serif">PIN</span>')) + '</h1>' +
      '<p class="muted" style="margin-top:6px;font-size:14px">' + (known ? 'Only for the Vairagya Events office' : setup ? '8 digits, then tap OK' : 'Your PIN or start code, then tap OK') + '</p>' +
      dotsHtml(S.pin, known ? pinLen() : setup ? 8 : 6) +
      '<div class="pinmsg" id="pinmsg" role="alert">' + esc(msg) + '</div>' +
      keypad('key', !!lockLeft || S.pinBusy) +
      (API ? '<button type="button" class="btn ghost" style="margin-top:clamp(8px,2vh,18px);font-size:14px;height:40px" data-act="switchAdmin">' + (setup ? 'Back' : 'Not ' + esc(w ? w.name : 'you') + '? Switch admin') + '</button>' : '') +
      '<p class="muted" style="margin-top:4px;font-size:13px">Forgot your PIN? Another admin can give you a new start code.</p></main>';
  }
  function vSetPin() {
    var st = S.sp || (S.sp = { stage: S.curPin ? 'new' : 'cur', val: '', first: '', msg: '' });
    var heads = { cur: 'Enter your <span class="serif">current</span> PIN', 'new': 'Choose a <span class="serif">new</span> PIN', confirm: 'Type the new PIN <span class="serif">again</span>' };
    var subs = { cur: 'To change your PIN, first enter the one you use now.', 'new': '6 to 8 digits. This PIN is only for you.', confirm: 'To make sure there is no typing mistake.' };
    return '<main class="screen center" style="padding-top:calc(clamp(18px,6vh,56px) + env(safe-area-inset-top))">' +
      LOGO(56) +
      (S.forcePin ? '<p style="margin-top:14px;max-width:320px;font-size:14px;line-height:1.5;background:#FFF4D6;color:#5A4A14;border-radius:14px;padding:10px 14px">You signed in with a one-time code. Choose your own 6–8 digit PIN to continue.</p>' : '') +
      '<h1 style="margin-top:clamp(12px,3vh,22px);font-size:clamp(22px,6.2vw,27px)">' + heads[st.stage] + '</h1>' +
      '<p class="muted" style="margin-top:6px;font-size:14px;max-width:300px">' + subs[st.stage] + '</p>' +
      dotsHtml(st.val, st.stage === 'cur' ? pinLen() : (st.stage === 'confirm' ? st.first.length : 6)) +
      '<div class="pinmsg" id="pinmsg" role="alert">' + esc(st.msg || '') + '</div>' +
      keypad('skey', !!S.pinBusy) +
      (S.forcePin ? '' : '<button type="button" class="btn ghost" style="margin-top:10px" data-act="settings">Cancel</button>') + '</main>';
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
    var f = r || { title: '', client: '', phone: '', location: '', date: S.sel || ymd(new Date()), time: '', type: 'Site visit', remind: 0, notes: '' };
    var remV = REMINDS.some(function (x) { return x[0] === f.remind; }) ? f.remind : 0;
    if (!r && !f.time) { var n = new Date(); n.setMinutes(0); n.setHours(n.getHours() + 1); f.time = pad(n.getHours()) + ':00'; }
    var types = Object.keys(TYPES).map(function (k) {
      var on = f.type === k;
      return '<button type="button" class="chip" data-act="chip" data-group="type" data-v="' + k + '" aria-pressed="' + on + '" style="background:' + (on ? TYPES[k].bg : '#fff') + '" data-bg="' + TYPES[k].bg + '">' + k + '</button>';
    }).join('');
    var rem = REMINDS.map(function (x) {
      return '<button type="button" class="chip dark" data-act="chip" data-group="remind" data-v="' + x[0] + '" aria-pressed="' + (remV === x[0]) + '">' + x[1] + '</button>';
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
        '<fieldset><legend>Alerts</legend><p class="muted" style="font-size:13.5px;margin:0 0 10px">' + I.bell + ' Every reminder alerts <strong>15, 10, 5 and 1 min</strong> before. Add one extra early alert:</p><div class="chips">' + rem + '</div><input type="hidden" name="remind" value="' + remV + '"></fieldset>' +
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
        : I.bell + ' Alerts 15, 10, 5 & 1 min before' + (r.remind > 15 ? ' + ' + remindLabel(r.remind) : ''));
    var rows = '';
    if (r.client || r.phone) rows += '<div class="info"><div style="flex:1;min-width:0"><span class="lbl">CLIENT</span><span class="val">' + esc(r.client || r.phone) + '</span>' + (r.client && r.phone ? '<span class="muted" style="font-size:13px">' + esc(r.phone) + '</span>' : '') + '</div>' +
      (r.phone ? '<a class="icon-btn" style="background:#CFEBD9;color:#0A3D2A" href="' + esc(telHref(r.phone)) + '" aria-label="Call client">' + I.phone + '</a>' : '') + '</div>';
    if (r.location) { var mi = mapInfo(r.location); rows += '<div class="info" style="display:block;padding:8px">' + mapCard(r.location, 170) +
      '<div style="display:flex;align-items:center;gap:10px;padding:10px 6px 4px"><div style="flex:1;min-width:0"><span class="lbl">LOCATION</span><span class="val">' + esc(/^https?:/i.test(r.location) ? mi.label : r.location) + '</span></div>' +
      '<a class="mini" style="background:#141414;color:#fff" href="' + esc(dirHref(r.location)) + '" target="_blank" rel="noopener">' + I.nav + ' Directions</a></div></div>'; }
    if (r.notes) rows += '<div class="info" style="display:block"><span class="lbl">NOTES</span><p style="margin-top:4px;font-size:15px;line-height:1.45;white-space:pre-wrap">' + esc(r.notes) + '</p></div>';
    if (r.by) rows += '<p class="muted" style="font-size:13px;margin-top:6px">Added by ' + esc(r.by) + '</p>';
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

  function b64u8(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }


  function ago(ms) { var s = Math.max(0, Math.round((Date.now() - ms) / 1000)); return s < 60 ? s + ' sec ago' : s < 3600 ? Math.round(s / 60) + ' min ago' : fmtClock(ms) + ', ' + fmtShort(new Date(ms)); }
  function row(label, ok, text, btn) {
    var dot = ok === true ? '#1E8E4E' : ok === false ? '#D9261C' : '#C9A227';
    return '<div style="display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid #EFE7D8">' +
      '<span aria-hidden="true" style="flex:none;width:10px;height:10px;border-radius:99px;margin-top:6px;background:' + dot + '"></span>' +
      '<div style="flex:1;min-width:0"><strong style="display:block;font-size:14.5px">' + esc(label) + '</strong><span style="display:block;font-size:13.5px;color:#4A4A4A;line-height:1.45">' + text + '</span>' + (btn || '') + '</div></div>';
  }
  function vSettings() {
    var ns = notifStatus(), tok = !!localStorage.getItem(K_TOKEN), reg = !!localStorage.getItem(K_PUSHEP) && ns.key === 'on';
    var permRow = row('Notification permission', ns.key === 'on' ? true : ns.key === 'off' ? null : false,
      ns.key === 'on' ? 'Allowed on this phone.' : esc(ns.text),
      ns.key === 'off' ? '<button type="button" class="btn small" style="margin-top:8px" data-act="allowNotif">Turn on notifications</button>' : '');
    var tickAge = srv && srv.last_tick ? (Date.now() - new Date(srv.last_tick).getTime()) : null;
    var srvRow = !API ? row('Server', false, 'Not set up yet. Reminders stay on this phone until the server is connected.') :
      !tok ? row('Server', false, esc(lastSyncErr || 'Not connected. Lock and unlock with your PIN to connect.'), '<button type="button" class="btn small" style="margin-top:8px" data-act="lock">' + I.lock + ' Unlock again</button>') :
      srvErr ? row('Server', false, 'Not reachable: ' + esc(srvErr)) :
      srv ? row('Server', tickAge == null ? null : tickAge < 180000, tickAge == null ? 'Connected. Waiting for the first alert check.' : (tickAge < 180000 ? 'Working. Checked for due reminders ' + ago(new Date(srv.last_tick).getTime()) + '.' : 'Connected, but the alert timer last ran ' + ago(new Date(srv.last_tick).getTime()) + '. Alerts may not go out.')) :
      row('Server', null, 'Checking…');
    var regRow = !API ? '' : row('This phone gets alerts', reg ? true : false,
      reg ? 'Registered. Alerts arrive even when the app is closed and the phone is locked.' :
        (!pushSupported() ? (isIOS() && !standalone() ? 'Open the app from your Home Screen (iPhone needs iOS 16.4 or newer).' : 'This browser cannot receive server alerts.') :
          ns.key !== 'on' ? 'Allow notifications first.' : esc(pushErr || 'Not registered yet.')),
      (!reg && pushSupported() && ns.key === 'on' && tok) ? '<button type="button" class="btn small" style="margin-top:8px" data-act="regPush">' + I.bell + ' Register this phone</button>' : '');
    var schedRow = row('Alert times', true, 'Every reminder: <strong>15, 10, 5 and 1 min before</strong>, plus any extra early alert you pick.');
    var tests = '<div style="display:flex;flex-direction:column;gap:8px;margin-top:12px">' +
      '<button type="button" class="btn small white" style="box-shadow:inset 0 0 0 1.5px #141414" data-act="testNotif">1. Test on this phone (instant)</button>' +
      (API ? '<button type="button" class="btn small" data-act="testServer">2. Test from server (instant)</button>' +
        '<button type="button" class="btn small green" data-act="testServerLater">3. Test in 30 sec — then lock your phone</button>' : '') +
      '<p id="testMsg" role="status" style="font-size:13.5px;line-height:1.45;margin:2px 0 0;color:#24503A">' + esc(S.testMsg || '') + '</p></div>';
    var syncAt = +localStorage.getItem(K_SYNCAT) || 0, pend = Object.keys(jget(K_DIRTY, {})).length + Object.keys(jget(K_DEL, {})).length;
    var syncCard = !API ? '' : '<div class="setting"><h3>Shared reminders</h3><p>All admins see the same reminders. Add or edit on one phone and it updates on every other phone.</p>' +
      row('Last synced', lastSyncErr ? false : syncAt ? true : null, lastSyncErr ? esc(lastSyncErr) : syncAt ? ago(syncAt) + (pend ? ' · ' + pend + ' change' + (pend === 1 ? '' : 's') + ' waiting to upload' : ' · all changes saved on the server') : 'Not yet.') +
      (srv ? row('On the server', true, srv.reminders + ' reminder' + (srv.reminders === 1 ? '' : 's') + ' · ' + srv.upcoming + ' upcoming') : '') +
      '<button type="button" class="btn small" style="margin-top:10px" data-act="syncNow">Sync now</button></div>';
    var devs = srv && srv.devices && srv.devices.length ? '<div class="setting"><h3>Phones getting alerts</h3>' + srv.devices.map(function (d) {
        return row(d.device || 'Phone', d.last_err ? false : true, d.last_err ? 'Last alert failed: ' + esc(d.last_err) : d.last_ok ? 'Last alert delivered ' + esc(ago(new Date(d.last_ok).getTime())) : 'Registered ' + esc(fmtShort(new Date(d.since))));
      }).join('') + '</div>' : '';
    var m = me(), admCard = !API || !srv || !srv.admins ? '' : '<div class="setting"><h3>Admins</h3><p>Each admin unlocks with their own name and PIN. Everyone gets the alerts.</p>' +
      srv.admins.map(function (a) {
        var mine = m && a.id === m.id, b = function (act, label) { return '<button type="button" class="btn small white" style="box-shadow:inset 0 0 0 1.5px #141414;height:36px;padding:0 12px;font-size:13px" data-act="' + act + '" data-id="' + esc(a.id) + '" data-name="' + esc(a.name) + '">' + label + '</button>'; };
        return row(a.name + (mine ? ' (you)' : ''), a.temp ? null : true, a.temp ? 'Has not signed in yet. Waiting to use the start code.' : 'Active.',
          '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' + b('renameAdmin', 'Rename') + (mine ? '' : b('resetAdmin', 'New start code') + b('removeAdmin', 'Remove')) + '</div>');
      }).join('') +
      (S.adminMsg ? '<p role="status" style="font-size:14px;line-height:1.5;background:#FFF4D6;color:#5A4A14;border-radius:14px;padding:10px 14px;margin-top:10px">' + S.adminMsg + '</p>' : '') +
      '<button type="button" class="btn small" style="margin-top:10px" data-act="addAdmin">+ Add admin</button></div>';
    var tips = '<p style="font-size:12.5px;color:#5A5A5A;line-height:1.5;margin-top:10px">' + (isIOS() ? 'iPhone: alerts work only from the Home Screen app (iOS 16.4+). Check Settings → Notifications → Reminders.' :
      'Android: if alerts come late, open phone Settings → Apps → Chrome → Battery → Unrestricted, and keep Chrome notifications on.') + '</p>';
    return '<main class="screen has-nav">' +
      '<div class="top">' + LOGO(44) + '<span></span></div>' +
      '<h1 style="margin-top:18px">Settings</h1>' +
      '<div class="list" style="margin-top:14px">' +
        '<div class="setting"><h3>Notifications</h3>' + permRow + srvRow + regRow + schedRow + tests + tips + '</div>' +
        syncCard + admCard + devs +
        '<div class="setting"><h3>Backup</h3><p>' + (API ? 'Reminders are saved on the server and on this phone. You can still download a copy.' : 'Your reminders are saved only on this phone. Download a backup now and then.') + '</p>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn small" data-act="export">Download backup</button>' +
          '<label class="btn small white" style="box-shadow:inset 0 0 0 1.5px #141414;cursor:pointer">Restore backup<input type="file" id="importFile" accept="application/json,.json" class="sr"></label></div></div>' +
        '<div class="setting"><h3>App</h3><p>' + (m ? 'Signed in as <strong>' + esc(m.name) + '</strong>. ' : '') + (standalone() ? 'Installed on Home Screen.' : 'Running in the browser. Add it to your Home Screen for notifications.') + ' ' + data.length + ' reminder' + (data.length === 1 ? '' : 's') + ' on this phone.</p>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn small" data-act="lock">' + I.lock + ' Lock now</button>' + (API ? '<button type="button" class="btn small white" style="box-shadow:inset 0 0 0 1.5px #141414" data-act="changePin">Change my PIN</button><button type="button" class="btn small white" style="box-shadow:inset 0 0 0 1.5px #141414" data-act="switchAdmin">Sign out</button>' : '') + '</div></div>' +
      '</div>' + nav('settings') + '</main>';
  }

  var VIEWS = { install: vInstall, who: vWho, pin: vPin, setpin: vSetPin, notify: vNotify, home: vHome, list: vList, form: vForm, detail: vDetail, settings: vSettings };
  function render() {
    app.innerHTML = VIEWS[S.screen](); if (S.screen === 'pin' && pinTimer == null) startPinTimer(); }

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
  // Fallback alerts while the app is open, used only when this phone is not registered for server push.
  function clearLocalSent(id) { var m = jget(K_LSENT, {}); delete m[id]; jset(K_LSENT, m); }
  function pushActive() { return !!(API && localStorage.getItem(K_PUSHEP) && 'Notification' in window && Notification.permission === 'granted'); }
  function checkAlerts() {
    if (pushActive()) return;
    var now = Date.now(), m = jget(K_LSENT, {}), changed = false;
    data.forEach(function (r) {
      if (r.done) return;
      var due = when(r).getTime(), left = (due - now) / 60000, sent = m[r.id] || [];
      if (sent.due !== due) sent = []; 
      var offs = OFFSETS.slice(); if (r.remind > 15) offs.unshift(r.remind);
      var elig = offs.filter(function (o) { return left <= o && left > -2 && sent.indexOf(o) < 0; });
      if (elig.length) { m[r.id] = sent.concat(elig); m[r.id].due = due; changed = true; showNotification(r); }
      if (r.snoozeUntil && now >= r.snoozeUntil && now - r.snoozeUntil < 600000 && sent.indexOf('s' + r.snoozeUntil) < 0) { m[r.id] = (m[r.id] || sent).concat('s' + r.snoozeUntil); changed = true; showNotification(r); }
    });
    if (changed) jset(K_LSENT, m);
  }

  // ---------- server sync ----------
  var syncing = false, syncAgain = false, syncTimer = null, lastSyncErr = '', pushErr = '', srv = null, srvErr = '';
  function syncSoon(ms) { if (!API) return; clearTimeout(syncTimer); syncTimer = setTimeout(sync, ms == null ? 800 : ms); }
  function api(path, payload) {
    return fetch(API + '/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload || {}) })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (j) {
          if (!res.ok) { var e = new Error(j.message || j.error || ('Server error ' + res.status)); e.code = j.error; e.status = res.status; throw e; }
          return j;
        });
      }, function () { var e = new Error('No internet or server not reachable.'); e.code = 'net'; throw e; });
  }
  function migrateOnce() {
    if (localStorage.getItem(K_MIG)) return;
    var d = jget(K_DIRTY, {});
    data.forEach(function (r) { r.updatedAt = r.updatedAt || r.createdAt || 1; d[r.id] = 1; });
    jset(K_DIRTY, d); save(); localStorage.setItem(K_MIG, '1');
  }
  function toChange(r) {
    var w = when(r);
    return { id: r.id, data: r, due_at: isNaN(w.getTime()) ? null : w.toISOString(), extra_min: r.remind > 15 ? r.remind : 0,
      snooze_at: r.snoozeUntil ? new Date(r.snoozeUntil).toISOString() : null, done: !!r.done, deleted: false, updated_ms: r.updatedAt || 1 };
  }
  function mergeItems(items) {
    var changed = false, dirty = jget(K_DIRTY, {}), tombs = jget(K_DEL, {});
    items.forEach(function (it) {
      var local = byId(it.id);
      if (it.deleted) {
        if (local && !(dirty[it.id] && (local.updatedAt || 0) > it.updated_ms)) { data = data.filter(function (x) { return x.id !== it.id; }); changed = true; }
        return;
      }
      if (tombs[it.id] && tombs[it.id] >= it.updated_ms) return;
      var r = it.data || {}; r.id = it.id; r.updatedAt = it.updated_ms;
      if (!r.title || !r.date || !r.time) return;
      if (!local) { data.push(r); changed = true; }
      else if ((local.updatedAt || 0) < it.updated_ms) { data[data.indexOf(local)] = r; changed = true; }
    });
    return changed;
  }
  function sync() {
    if (!API) return Promise.resolve();
    var tok = localStorage.getItem(K_TOKEN);
    if (!tok) { lastSyncErr = 'Lock and unlock with your PIN to connect to the server.'; return Promise.resolve(); }
    if (syncing) { syncAgain = true; return Promise.resolve(); }
    syncing = true; migrateOnce();
    var dirty = jget(K_DIRTY, {}), tombs = jget(K_DEL, {}), changes = [], sentAt = {};
    Object.keys(dirty).forEach(function (id) { var r = byId(id); if (r) { changes.push(toChange(r)); sentAt[id] = r.updatedAt; } });
    Object.keys(tombs).forEach(function (id) { changes.push({ id: id, data: { id: id }, deleted: true, updated_ms: tombs[id] }); });
    var cur = localStorage.getItem(K_CURSOR), since = cur ? new Date(new Date(cur).getTime() - 120000).toISOString() : null;
    return api('sync', { token: tok, since: since, changes: changes }).then(function (res) {
      var d2 = jget(K_DIRTY, {});
      Object.keys(dirty).forEach(function (id) { var r = byId(id); if (!r || r.updatedAt === sentAt[id]) delete d2[id]; });
      jset(K_DIRTY, d2);
      var t2 = jget(K_DEL, {}); Object.keys(tombs).forEach(function (id) { if (t2[id] === tombs[id]) delete t2[id]; }); jset(K_DEL, t2);
      var changed = mergeItems(res.items || []);
      if (res.cursor) localStorage.setItem(K_CURSOR, res.cursor);
      localStorage.setItem(K_SYNCAT, String(Date.now())); lastSyncErr = '';
      if (changed) { save(); if (['home', 'list', 'detail'].indexOf(S.screen) >= 0) render(); }
    }).catch(function (e) {
      lastSyncErr = e.message;
      if (e.code === 'auth' || e.code === 'must_change_pin') signedOut('Please enter your PIN again.');
    }).then(function () {
      syncing = false;
      if (syncAgain) { syncAgain = false; syncSoon(300); }
      if (S.screen === 'settings') render();
    });
  }

  // ---------- push registration ----------
  function pushSupported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function vapidKey() { return localStorage.getItem(K_VAPID) || VAPID_PUBLIC; }
  function keyBytes(b64) { var s = b64.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return b64u8(s); }
  function sameKey(sub) {
    try { var k = sub.options && sub.options.applicationServerKey; if (!k) return true; var a = new Uint8Array(k), b = keyBytes(vapidKey()); if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; } catch (e) { return true; }
  }
  function deviceName() {
    var ua = navigator.userAgent, os = /iphone|ipad|ipod/i.test(ua) ? 'iPhone' : /android/i.test(ua) ? 'Android' : /mac/i.test(ua) ? 'Mac' : /windows/i.test(ua) ? 'Windows' : 'Device';
    var br = /edg\//i.test(ua) ? 'Edge' : /samsungbrowser/i.test(ua) ? 'Samsung Internet' : /crios|chrome/i.test(ua) ? 'Chrome' : /firefox|fxios/i.test(ua) ? 'Firefox' : /safari/i.test(ua) ? 'Safari' : 'Browser';
    return os + ' · ' + br + (standalone() ? ' (app)' : '');
  }
  function ensurePush(force) {
    if (!API || !pushSupported() || Notification.permission !== 'granted') return Promise.resolve(false);
    var tok = localStorage.getItem(K_TOKEN);
    if (!tok) return Promise.resolve(false);
    if (!vapidKey()) return api('status', { token: tok }).then(function (j) { if (j.vapid) { localStorage.setItem(K_VAPID, j.vapid); return ensurePush(force); } return false; }, function (e) { pushErr = e.message; return false; });
    return navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) {
        if (sub && !sameKey(sub)) return sub.unsubscribe().then(function () { return null; });
        return sub;
      }).then(function (sub) { return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidKey()) }); });
    }).then(function (sub) {
      var j = sub.toJSON();
      if (!force && localStorage.getItem(K_PUSHEP) === j.endpoint && Date.now() - (+localStorage.getItem(K_PUSHAT) || 0) < 6 * 3600 * 1000) return true;
      return api('subscribe', { token: tok, sub: j, device: deviceName() }).then(function () {
        localStorage.setItem(K_PUSHEP, j.endpoint); localStorage.setItem(K_PUSHAT, String(Date.now())); pushErr = '';
        return true;
      });
    }).catch(function (e) { pushErr = e.message || String(e); if (e.code === 'auth') localStorage.removeItem(K_TOKEN); return false; })
      .then(function (ok) { if (S.screen === 'settings') render(); return ok; });
  }
  function loadStatus() {
    var tok = localStorage.getItem(K_TOKEN);
    if (!API || !tok) return;
    api('status', { token: tok }).then(function (j) { srv = j; srv.fetchedAt = Date.now(); srvErr = ''; if (j.vapid) localStorage.setItem(K_VAPID, j.vapid); }).catch(function (e) { srvErr = e.message; })
      .then(function () { if (S.screen === 'settings') render(); });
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
    if (!unlocked()) { lockNow(); return; }
    afterUnlock();
  }
  function adminCall(path, payload, done) {
    var tok = localStorage.getItem(K_TOKEN); if (!tok) { toast('Unlock again to connect to the server.'); return; }
    payload.token = tok;
    api(path, payload).then(function (j) { if (srv && j.admins) srv.admins = j.admins; done(j); render(); loadStatus(); }, function (e) { if (e.code === 'auth') signedOut('Please enter your PIN again.'); else toast(e.message); });
  }
  function lockNow() { sessionStorage.removeItem(S_UNLOCK); S.pin = ''; go(API && !who() && !S.setupName ? 'who' : 'pin'); }
  function forgetMe(msg) {
    ['vr_me', 'vr_token', 'vr_pin_verifier', 'vr_push_at'].forEach(function (k) { localStorage.removeItem(k); });
    sessionStorage.removeItem(S_UNLOCK); S.who = null; S.setupName = ''; S.whoList = null; S.whoErr = ''; S.pin = ''; S.pinMsg = msg || ''; srv = null; go('who');
  }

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
  function b64uEnc(u) { var bin = ''; u = new Uint8Array(u); for (var i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function pinHash(pin, salt) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']).then(function (k) {
      return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: keyBytes(salt), iterations: 120000 }, k, 256);
    }).then(b64uEnc);
  }
  function saveVerifier(pin) {
    var salt = b64uEnc(crypto.getRandomValues(new Uint8Array(16)));
    var m = me();
    return pinHash(pin, salt).then(function (h) { jset(K_PINV, { salt: salt, hash: h, admin: m && m.id }); localStorage.setItem(K_PINLEN, String(pin.length)); });
  }
  function storeLogin(j) {
    localStorage.setItem(K_TOKEN, j.token); if (j.vapid) localStorage.setItem(K_VAPID, j.vapid);
    if (j.me) { if (!me() || me().id !== j.me.id) { localStorage.removeItem(K_PUSHAT); } jset(K_ME, j.me); S.who = null; S.setupName = ''; }
    if (j.pin_len) localStorage.setItem(K_PINLEN, String(j.pin_len));
  }
  function pinPress(k) {
    if ((+localStorage.getItem(K_LOCKUNTIL) || 0) > Date.now() || S.pinBusy) return;
    S.pinMsg = '';
    if (k === 'del') S.pin = S.pin.slice(0, -1);
    else if (k === 'ok') { pinSubmit(); return; }
    else if (S.pin.length < 8) S.pin += k;
    render();
    if (verifier() && S.pin.length === pinLen()) pinSubmit();
  }
  function pinSubmit() {
    var pin = S.pin, dots = document.getElementById('dots');
    if (pin.length < 4) { S.pinMsg = 'Enter your PIN.'; render(); return; }
    var v = verifier();
    (v ? pinHash(pin, v.salt).then(function (h) { return h === v.hash; }) : Promise.resolve(false)).then(function (ok) {
      if (ok) { pinResult(dots, true, false); return; }
      if (!API) { pinResult(dots, false); return; }
      S.pinBusy = true; S.pinMsg = 'Checking…'; render();
      var w = who(), body = S.setupName ? { setup: true, name: S.setupName, pin: pin } : { admin: w && w.id, pin: pin };
      api('login', body).then(function (j) {
        S.pinBusy = false; storeLogin(j);
        return (j.must_change_pin ? Promise.resolve() : saveVerifier(pin)).then(function () { pinResult(document.getElementById('dots'), true, !!j.must_change_pin); });
      }, function (e) {
        S.pinBusy = false;
        if (e.code === 'bad_pin') { pinResult(document.getElementById('dots'), false); return; }
        if (e.code === 'no_admin' || e.code === 'setup_done') { forgetMe(e.message); return; }
        S.pin = ''; S.pinMsg = e.code === 'locked' ? e.message : (v ? 'Wrong PIN, or no internet to check a new PIN.' : 'The first unlock on this phone needs internet. ' + e.message);
        render();
      });
    });
  }
  function signedOut(msg) {
    localStorage.removeItem(K_TOKEN); localStorage.removeItem(K_PINV);
    S.pinMsg = msg; lockNow();
  }
  function setPinPress(k) {
    var st = S.sp; if (!st || S.pinBusy) return;
    st.msg = '';
    if (k === 'del') { st.val = st.val.slice(0, -1); render(); return; }
    if (k !== 'ok') { if (st.val.length < 8) st.val += k; render(); if (!(st.stage === 'cur' && st.val.length === pinLen() && verifier()) && !(st.stage === 'confirm' && st.val.length === st.first.length)) return; }
    if (st.stage === 'cur') {
      if (st.val.length < 4) { st.msg = 'Enter your current PIN.'; render(); return; }
      S.curPin = st.val; st.stage = 'new'; st.val = ''; render(); return;
    }
    if (st.stage === 'new') {
      if (!/^\d{6,8}$/.test(st.val)) { st.msg = 'Use 6 to 8 digits.'; render(); return; }
      st.first = st.val; st.stage = 'confirm'; st.val = ''; render(); return;
    }
    if (st.val !== st.first) { st.stage = 'new'; st.val = ''; st.first = ''; st.msg = 'The two PINs did not match. Try again.'; render(); return; }
    var tok = localStorage.getItem(K_TOKEN), np = st.val;
    if (!API || !tok) { st.msg = 'Connect to the server first (internet needed).'; render(); return; }
    S.pinBusy = true; st.msg = 'Saving…'; render();
    api('set_pin', { token: tok, current: S.curPin, pin: np }).then(function (j) {
      localStorage.setItem(K_TOKEN, j.token);
      return saveVerifier(np).then(function () {
        S.pinBusy = false; S.curPin = null; S.sp = null; var forced = S.forcePin; S.forcePin = false;
        toast('Your new PIN is saved.');
        if (forced) afterUnlock(); else go('settings');
        sync().then(function () { ensurePush(true); });
      });
    }).catch(function (e) {
      S.pinBusy = false;
      if (e.code === 'bad_pin') { S.curPin = null; st.stage = 'cur'; st.val = ''; st.first = ''; }
      else if (e.code === 'weak_pin') { st.stage = 'new'; st.val = ''; st.first = ''; }
      else { st.val = ''; }
      st.msg = e.message; render();
    });
  }
  function pinResult(dots, ok, mustChange) {
    {
      if (ok) {
        if (dots) dots.classList.add('ok'); fails = 0; S.pinMsg = '';
        sessionStorage.setItem(S_UNLOCK, '1');
        if (mustChange) { S.curPin = S.pin; S.forcePin = true; S.sp = null; }
        if (!mustChange) sync().then(function () { ensurePush(); });
        setTimeout(function () { S.pin = ''; if (mustChange) go('setpin'); else afterUnlock(); }, 300);
      } else {
        fails++; if (dots) dots.classList.add('bad');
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
      if (res === 'granted') { toast('Notifications are on.'); ensurePush(true); }
      else if (res === 'denied') toast('Notifications are blocked. You can turn them on later in Settings.');
      if (thenGo) { var t = S.id; if (t && byId(t)) go('detail', { id: t }); else go('home'); } else render();
    };
    if (p && p.then) p.then(done); else setTimeout(function () { done(Notification.permission); }, 500);
  }

  function serverTest(delay) {
    var tok = localStorage.getItem(K_TOKEN);
    if (!tok) { S.testMsg = 'Not connected to the server yet. Lock and unlock with your PIN.'; render(); return; }
    S.testMsg = delay ? 'Asking the server…' : 'Sending…'; render();
    ensurePush().then(function (ok) {
      if (!ok) throw new Error(pushErr || 'This phone is not registered for alerts. Allow notifications first.');
      return api('test', { token: tok, endpoint: localStorage.getItem(K_PUSHEP), delay: delay });
    }).then(function () {
      S.testMsg = delay ? 'Done. Now lock your phone. The test alert arrives in about 30 seconds.' : 'Server sent it. It should appear in a few seconds.';
    }).catch(function (e) {
      if (e.code === 'not_registered') { localStorage.removeItem(K_PUSHEP); }
      S.testMsg = 'Failed: ' + e.message;
    }).then(function () { render(); loadStatus(); });
  }

  var A = {
    os: function (el) { S.os = el.dataset.os; render(); },
    install: function () { if (!deferredInstall) return; deferredInstall.prompt(); deferredInstall.userChoice.then(function () { deferredInstall = null; render(); }); },
    added: function () { if (standalone()) { start(); return; } toast(S.os === 'ios' ? 'Now close Safari and open "Reminders" from your Home Screen.' : 'Now open "Vairagya Reminders" from your Home Screen.'); },
    skipInstall: function () { localStorage.setItem(K_SKIP, '1'); start(); },
    key: function (el) { pinPress(el.dataset.k); },
    skey: function (el) { setPinPress(el.dataset.k); },
    changePin: function () { S.curPin = null; S.forcePin = false; S.sp = null; go('setpin'); },
    whoRetry: function () { S.whoErr = ''; S.whoList = null; render(); },
    pickAdmin: function (el) { S.who = { id: el.dataset.id, name: el.textContent }; S.setupName = ''; S.pin = ''; S.pinMsg = ''; go('pin'); },
    switchAdmin: function () { if (S.setupName) { S.setupName = ''; go('who'); return; } if (me() && !confirm('Sign out ' + me().name + ' on this phone?')) return; forgetMe(''); },
    addAdmin: function () {
      var name = (prompt('Name of the new admin') || '').trim(); if (!name) return;
      adminCall('admin_add', { name: name }, function (j) { S.adminMsg = 'Start code for <strong>' + esc(j.admin.name) + '</strong>: <strong style="font-size:18px;letter-spacing:2px">' + esc(j.code) + '</strong><br>On their phone: open the app, tap their name, type this code, then choose their own PIN. The code works once.'; });
    },
    renameAdmin: function (el) {
      var name = (prompt('New name', el.dataset.name) || '').trim(); if (!name || name === el.dataset.name) return;
      adminCall('admin_rename', { id: el.dataset.id, name: name }, function () { var m = me(); if (m && m.id === el.dataset.id) { m.name = name; jset(K_ME, m); } S.adminMsg = ''; });
    },
    resetAdmin: function (el) {
      if (!confirm('Give ' + el.dataset.name + ' a new start code? Their old PIN stops working and their phones are signed out.')) return;
      adminCall('admin_reset', { id: el.dataset.id }, function (j) { S.adminMsg = 'New start code for <strong>' + esc(el.dataset.name) + '</strong>: <strong style="font-size:18px;letter-spacing:2px">' + esc(j.code) + '</strong><br>They tap their name, type this code, then choose a new PIN.'; });
    },
    removeAdmin: function (el) {
      if (!confirm('Remove ' + el.dataset.name + '? They will be signed out and stop getting alerts.')) return;
      adminCall('admin_remove', { id: el.dataset.id }, function () { S.adminMsg = esc(el.dataset.name) + ' was removed.'; });
    },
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
    settings: function () { S.testMsg = ''; go('settings'); loadStatus(); sync(); },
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
    snooze: function (el) { var r = byId(el.dataset.id); if (!r) return; r.snoozeUntil = Date.now() + 10 * 60000; touch(r); persist(); toast('Snoozed. You\'ll be reminded at ' + fmtClock(r.snoozeUntil) + '.'); render(); },
    markdone: function (el) {
      var r = byId(el.dataset.id); if (!r) return; r.done = true; r.doneAt = Date.now(); touch(r); persist();
      toast('Marked as done.', 'Undo', function () { r.done = false; r.doneAt = null; touch(r); persist(); render(); }); go('home');
    },
    undone: function (el) { var r = byId(el.dataset.id); if (!r) return; r.done = false; r.doneAt = null; r.notifiedFor = null; clearLocalSent(r.id); touch(r); persist(); render(); },
    delete: function (el) {
      var r = byId(el.dataset.id); if (!r) return;
      if (!confirm('Delete "' + r.title + '"? This cannot be undone.')) return;
      data = data.filter(function (x) { return x.id !== r.id; }); tomb(r.id); persist(); toast('Reminder deleted.'); go('home');
    },
    clearDone: function () {
      var n = data.filter(function (r) { return r.done; }).length;
      if (!n || !confirm('Clear ' + n + ' completed reminder' + (n === 1 ? '' : 's') + '?')) return;
      data.forEach(function (r) { if (r.done) tomb(r.id); }); data = data.filter(function (r) { return !r.done; }); persist(); render();
    },
    ics: function (el) { var r = byId(el.dataset.id); if (!r) return; download((r.title.replace(/[^\w\- ]+/g, '').trim() || 'reminder') + '.ics', buildIcs(r), 'text/calendar'); },
    testNotif: function () {
      if (!('Notification' in window) || Notification.permission !== 'granted') { S.testMsg = 'Allow notifications first.'; render(); return; }
      showNotification({ id: 'test', title: 'Test reminder', date: ymd(new Date()), time: pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()), client: 'Vairagya Events', location: '' });
      S.testMsg = 'Sent a test from this phone. If nothing showed, notifications are blocked in phone settings.'; render();
    },
    regPush: function () { S.testMsg = 'Registering…'; render(); ensurePush(true).then(function (ok) { S.testMsg = ok ? 'This phone is registered for alerts.' : 'Could not register: ' + (pushErr || 'unknown error'); render(); loadStatus(); }); },
    testServer: function () { serverTest(0); },
    testServerLater: function () { serverTest(30); },
    syncNow: function () { S.testMsg = ''; sync().then(loadStatus); },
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
    if (e.target.id === 'setupForm') {
      e.preventDefault(); var n = (document.getElementById('setupName').value || '').replace(/\s+/g, ' ').trim();
      if (!n) { S.pinMsg = 'Type your name.'; render(); return; }
      S.setupName = n.slice(0, 30); S.pin = ''; S.pinMsg = ''; go('pin'); return;
    }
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
    var r = existing || { id: uid(), createdAt: Date.now(), done: false, by: me() ? me().name : '' };
    var timingChanged = !existing || existing.date !== v('date') || existing.time !== v('time') || existing.remind !== +v('remind');
    r.title = v('title'); r.client = v('client'); r.phone = v('phone'); r.location = v('location');
    r.date = v('date'); r.time = v('time'); r.type = TYPES[v('type')] ? v('type') : 'Event'; r.remind = +v('remind') || 0; r.notes = v('notes');
    if (timingChanged) { r.snoozeUntil = null; r.notifiedFor = null; clearLocalSent(r.id); }
    if (!existing) data.push(r);
    touch(r); persist();
    S.sel = r.date; S.from = 'home';
    toast(when(r).getTime() > Date.now() ? 'Saved. Alerts 15, 10, 5 and 1 min before ' + fmtTime(r.time).s + '.' : 'Saved.');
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
        var addOnly = !!(obj && obj.addOnly), n = 0;
        ok.forEach(function (r) {
          var cur = byId(r.id);
          if (cur && addOnly) return;
          if (cur) data[data.indexOf(cur)] = r; else data.push(r);
          touch(r, addOnly ? 1 : undefined); n++;
        });
        persist(); if (API) sync(); toast((addOnly ? 'Added ' : 'Restored ') + n + ' reminder' + (n === 1 ? '' : 's') + '.'); render();
      } catch (err) { toast('That file is not a Vairagya Reminders backup.'); }
    };
    reader.readAsText(e.target.files[0]);
  });

  document.addEventListener('keydown', function (e) {
    var f = S.screen === 'pin' ? pinPress : S.screen === 'setpin' ? setPinPress : null;
    if (!f) return;
    if (/^[0-9]$/.test(e.key)) f(e.key);
    else if (e.key === 'Backspace') f('del');
    else if (e.key === 'Enter') f('ok');
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { sessionStorage.setItem(S_HIDDEN, String(Date.now())); return; }
    var hid = +sessionStorage.getItem(S_HIDDEN) || 0;
    if (hid && Date.now() - hid > RELOCK_MS && unlocked() && ['install', 'pin'].indexOf(S.screen) < 0) { lockNow(); }
    load(); checkAlerts();
    if (S.screen === 'home') render();
    if (unlocked()) { sync(); ensurePush(); }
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
  setInterval(function () { if (unlocked() && document.visibilityState === 'visible') sync(); }, 60000);
  window.addEventListener('online', function () { if (unlocked()) sync(); });
  if (unlocked()) { sync(); ensurePush(); }
})();
