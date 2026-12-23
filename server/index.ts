// Vairagya Reminders server (Supabase Edge Function "vr-api").
// No imports: Web Push (VAPID + aes128gcm) is done with WebCrypto.
// Routes: health, admins, login, set_pin, admin_add, admin_reset, admin_remove, admin_rename, sync, subscribe, unsubscribe, status, test, tick

const ENV = (k: string) => (globalThis as any).Deno?.env.get(k) ?? '';
const ALLOWED = ['https://reminder.vairagyaevents.com', 'http://localhost:8098', 'http://127.0.0.1:8098'];
const OFFS_TXT = '15, 10, 5 and 1 min before';

// ---------- small helpers ----------
const te = new TextEncoder();
const b64u = (buf: ArrayBuffer | Uint8Array) => {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64u = (s: string) => {
  s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  const bin = atob(s); const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u;
};
const cat = (...a: Uint8Array[]) => { const n = a.reduce((x, y) => x + y.length, 0); const o = new Uint8Array(n); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, '0')).join('');
const sha256hex = async (s: string) => hex(await crypto.subtle.digest('SHA-256', te.encode(s)));

async function hmac(secret: string, msg: string) {
  const k = await crypto.subtle.importKey('raw', te.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, te.encode(msg)));
}
// Keys: env vars if set, otherwise created once and stored in the database.
let SEC: { pub: string; d: string; session: string } | null = null;
async function secrets() {
  if (SEC) return SEC;
  if (ENV('VAPID_PUBLIC') && ENV('VAPID_PRIVATE') && ENV('SESSION_SECRET')) return (SEC = { pub: ENV('VAPID_PUBLIC'), d: ENV('VAPID_PRIVATE'), session: ENV('SESSION_SECRET') });
  let s = await rpc('vr_get_secrets', {});
  if (!s || !s.vapid || !s.session) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
    const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
    const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
    s = await rpc('vr_init_secrets', { p_vapid: { public: b64u(pub), d: jwk.d }, p_session: b64u(crypto.getRandomValues(new Uint8Array(32))) });
  }
  return (SEC = { pub: s.vapid.public, d: s.vapid.d, session: typeof s.session === 'string' ? s.session : String(s.session) });
}
// ---------- admins (each has a name and own PIN, stored salted with PBKDF2 in vr_state 'admins') ----------
type Admin = { id: string; name: string; salt: string; iter: number; hash: string; ver: number; len: number; temp: boolean; at: string };
let ADM: { at: number; list: Admin[] } | null = null;
async function stateGet(k: string) { const r = await table('GET', 'vr_state?select=v&k=eq.' + k); return r && r[0] ? r[0].v : null; }
async function stateSet(k: string, v: unknown) { await table('POST', 'vr_state?on_conflict=k', { k, v, at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal'); }
async function admins(fresh = false): Promise<Admin[]> {
  if (!fresh && ADM && Date.now() - ADM.at < 15000) return ADM.list;
  const a = await stateGet('admins');
  let list: Admin[] = a && Array.isArray(a.list) ? a.list : [];
  if (!a) {
    // One-time move from the single shared PIN (key 'pin') to the first admin.
    const p = await stateGet('pin');
    if (p && p.hash) { list = [{ id: 'a1', name: 'Owner', salt: p.salt, iter: p.iter, hash: p.hash, ver: 1, len: p.len || 6, temp: false, at: new Date().toISOString() }]; await saveAdmins(list); }
  }
  ADM = { at: Date.now(), list };
  return list;
}
async function saveAdmins(list: Admin[]) { await stateSet('admins', { list }); ADM = { at: Date.now(), list }; }
const pub = (a: Admin) => ({ id: a.id, name: a.name, temp: !!a.temp });
async function pbkdf2(pin: string, salt: string, iter: number) {
  const k = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return b64u(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64u(salt), iterations: iter }, k, 256));
}
async function hashPin(pin: string) { const salt = b64u(crypto.getRandomValues(new Uint8Array(16))), iter = 150000; return { salt, iter, hash: await pbkdf2(pin, salt, iter), len: pin.length }; }
async function pinMatches(a: Admin | undefined, pin: unknown) {
  if (!a || typeof pin !== 'string' || !/^\d{4,8}$/.test(pin)) return false;
  return (await pbkdf2(pin, a.salt, a.iter)) === a.hash;
}
function digits(n: number) { const u = crypto.getRandomValues(new Uint32Array(n)); let s = ''; for (let i = 0; i < n; i++) s += String(u[i] % 10); return s; }
function startCode() { let c = digits(6); while (weakPin(c)) c = digits(6); return c; }
function cleanName(v: unknown) { return String(v || '').replace(/\s+/g, ' ').trim().slice(0, 30); }
function weakPin(p: string) {
  if (!/^\d{6,8}$/.test(p)) return 'Use 6 to 8 digits.';
  if (/^(\d)\1+$/.test(p)) return 'Do not use the same digit again and again.';
  const asc = '0123456789012', desc = '9876543210987';
  if (asc.includes(p) || desc.includes(p)) return 'Do not use a simple sequence like 123456.';
  return '';
}
async function makeToken(a: Admin) {
  const exp = Date.now() + 365 * 24 * 3600 * 1000;
  return exp + '.' + a.id + '.' + a.ver + '.' + (await hmac((await secrets()).session, 'vr2:' + exp + ':' + a.id + ':' + a.ver));
}
async function checkToken(t: unknown): Promise<Admin | null> {
  if (typeof t !== 'string') return null;
  const [exp, id, ver, sig] = t.split('.');
  if (!exp || !id || !ver || !sig || +exp < Date.now()) return null;
  if ((await hmac((await secrets()).session, 'vr2:' + exp + ':' + id + ':' + ver)) !== sig) return null;
  const a = (await admins()).find((x) => x.id === id);
  return a && a.ver === +ver ? a : null;
}
async function dropSubsOf(id: string) {
  for (const s of await db.subs()) if (s.sub && s.sub.admin === id) await db.delSub(s.endpoint);
}

// ---------- database (PostgREST RPC with the service key) ----------
function serviceKey() {
  if (ENV('VR_SERVICE_KEY')) return ENV('VR_SERVICE_KEY');
  if (ENV('SUPABASE_SERVICE_ROLE_KEY')) return ENV('SUPABASE_SERVICE_ROLE_KEY');
  try { const j = JSON.parse(ENV('SUPABASE_SECRET_KEYS') || '{}'); const v = Object.values(j)[0]; if (typeof v === 'string') return v; } catch (_) { /* ignore */ }
  return '';
}
export let rpc = async (name: string, args: Record<string, unknown>) => {
  const key = serviceKey();
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;
  const r = await fetch(ENV('SUPABASE_URL') + '/rest/v1/rpc/' + name, { method: 'POST', headers, body: JSON.stringify(args) });
  const txt = await r.text();
  if (!r.ok) throw new Error('db ' + name + ' ' + r.status + ' ' + txt.slice(0, 300));
  return txt ? JSON.parse(txt) : null;
};
export function setRpc(fn: typeof rpc) { rpc = fn; }
async function table(method: string, path: string, body?: unknown, prefer?: string) {
  const key = serviceKey();
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(ENV('SUPABASE_URL') + '/rest/v1/' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const txt = await r.text();
  if (!r.ok) throw new Error('db ' + path + ' ' + r.status + ' ' + txt.slice(0, 300));
  return txt ? JSON.parse(txt) : null;
}
export let db = {
  subs: async (): Promise<any[]> => (await table('GET', 'vr_push_subs?select=endpoint,sub,device,fails')) || [],
  sub: async (endpoint: string): Promise<any[]> => (await table('GET', 'vr_push_subs?select=endpoint,sub,device,fails&endpoint=eq.' + encodeURIComponent(endpoint))) || [],
  upsertSub: (row: unknown) => table('POST', 'vr_push_subs?on_conflict=endpoint', row, 'resolution=merge-duplicates,return=minimal'),
  delSub: (endpoint: string) => table('DELETE', 'vr_push_subs?endpoint=eq.' + encodeURIComponent(endpoint), undefined, 'return=minimal'),
  markSub: (endpoint: string, patch: unknown) => table('PATCH', 'vr_push_subs?endpoint=eq.' + encodeURIComponent(endpoint), patch, 'return=minimal'),
};
export function setDb(d: typeof db) { db = d; }

// ---------- Web Push ----------
let vapidKey: CryptoKey | null = null;
async function vapidJwt(aud: string) {
  const sec = await secrets();
  if (!vapidKey) {
    const pub = unb64u(sec.pub);
    const jwk = { kty: 'EC', crv: 'P-256', d: sec.d, x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ext: true };
    vapidKey = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  }
  const head = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(te.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: ENV('VAPID_SUBJECT') || 'mailto:vairagyaevents@gmail.com' })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, vapidKey, te.encode(head + '.' + body));
  return head + '.' + body + '.' + b64u(sig);
}
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
export async function encryptPayload(p256dh: string, auth: string, payload: string) {
  const uaPub = unb64u(p256dh), authSecret = unb64u(auth);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, cat(te.encode('WebPush: info\0'), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(te.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
export async function sendPush(sub: any, msg: Record<string, unknown>, ttl = 900) {
  const ep = new URL(sub.endpoint);
  const body = await encryptPayload(sub.keys.p256dh, sub.keys.auth, JSON.stringify(msg));
  const jwt = await vapidJwt(ep.origin);
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: 'vapid t=' + jwt + ', k=' + (await secrets()).pub,
      'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
      TTL: String(ttl), Urgency: 'high', Topic: String(msg.tag || 'vr').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || 'vr',
    },
    body,
  });
  const text = r.ok ? '' : (await r.text()).slice(0, 200);
  return { status: r.status, ok: r.ok, text };
}
async function deliver(sub: any, msg: Record<string, unknown>) {
  let res;
  try { res = await sendPush(sub.sub, msg); } catch (e) { res = { status: 0, ok: false, text: String(e).slice(0, 200) }; }
  try {
    if (res.ok) await db.markSub(sub.endpoint, { last_ok: new Date().toISOString(), last_err: null, fails: 0 });
    else if (res.status === 404 || res.status === 410) await db.delSub(sub.endpoint);
    else await db.markSub(sub.endpoint, { last_err: res.status + ' ' + res.text, fails: (sub.fails || 0) + 1 });
  } catch (_) { /* ignore */ }
  return res;
}

// ---------- notification text ----------
function fmt12(hhmm: string) { const [h0, m] = String(hhmm || '00:00').split(':'); const h = +h0; return ((h % 12) || 12) + ':' + m + ' ' + (h >= 12 ? 'PM' : 'AM'); }
function placeLabel(loc: string) {
  if (!loc) return '';
  if (!/^https?:/i.test(loc)) return loc;
  try { const u = new URL(loc); const q = u.searchParams.get('q') || u.searchParams.get('query') || u.searchParams.get('destination'); if (q) return q.replace(/\+/g, ' '); const m = u.pathname.match(/\/place\/([^/]+)/); if (m) return decodeURIComponent(m[1]).replace(/\+/g, ' '); } catch (_) { /* ignore */ }
  return 'Map location';
}
export function buildMsg(row: any) {
  const d = row.data || {}, m = Number(row.mins);
  let lead: string;
  if (row.kind === 'snooze') lead = 'Snoozed';
  else if (m <= 0.25) lead = 'Now';
  else if (m >= 60) { const h = Math.round(m / 60); lead = h >= 24 ? 'In ' + Math.round(h / 24) + ' day' + (Math.round(h / 24) > 1 ? 's' : '') : 'In ' + h + ' hour' + (h > 1 ? 's' : ''); }
  else { const mm = Math.max(1, Math.round(m)); lead = 'In ' + mm + ' min'; }
  return {
    title: lead + ': ' + (d.title || 'Reminder'),
    body: [fmt12(d.time), d.client, placeLabel(d.location || '')].filter(Boolean).join(' · '),
    id: row.id, tag: 'vr-' + row.id, kind: row.kind,
  };
}

// ---------- http ----------
function cors(req: Request) {
  const o = req.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': ALLOWED.includes(o) ? o : ALLOWED[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info, x-cron-key',
    'Access-Control-Max-Age': '86400', Vary: 'Origin',
  };
}
function json(req: Request, obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });
}
function later(p: Promise<unknown>) {
  const rt = (globalThis as any).EdgeRuntime;
  if (rt && typeof rt.waitUntil === 'function') rt.waitUntil(p); else p.catch(() => {});
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  const route = new URL(req.url).pathname.split('/').filter(Boolean).pop() || 'health';
  let body: any = {};
  if (req.method === 'POST') { try { body = await req.json(); } catch (_) { body = {}; } }

  try {
    if (route === 'health' || route === 'vr-api') {
      const out: Record<string, unknown> = { time: new Date().toISOString() };
      try { await rpc('vr_status', {}); out.db = true; } catch (e) { out.db = false; out.db_error = String(e).slice(0, 200); }
      if (out.db) {
        try { const sec = await secrets(); out.keys = !!(sec.pub && sec.d && sec.session); } catch (e) { out.keys = false; out.keys_error = String(e).slice(0, 200); }
        try { out.timer = await rpc('vr_setup_cron', { p_url: ENV('SUPABASE_URL').replace(/\/$/, '') + '/functions/v1/vr-api/tick' }); } catch (e) { out.timer = 'error: ' + String(e).slice(0, 200); }
      }
      try { const l = await admins(true); out.admins = l.length; out.pin_set = l.some((a) => !a.temp); if (!l.length) { out.setup = 'waiting for first admin: setup code is in table vr_state, row setup'; const st = await stateGet('setup'); if (!st || !st.code) await stateSet('setup', { code: digits(8), at: new Date().toISOString() }); } } catch (_) { out.pin_set = false; }
      out.ok = out.db === true && out.keys === true && out.timer === 'scheduled every 30 seconds';
      return json(req, out);
    }

    if (route === 'tick') {
      let due: any[] = [];
      try { due = (await rpc('vr_due', { p_key: req.headers.get('x-cron-key') || '' })) || []; }
      catch (e) { if (/forbidden/.test(String(e))) return json(req, { error: 'forbidden' }, 403); throw e; }
      if (!due.length) return json(req, { due: 0 });
      const ids = new Set((await admins()).map((a) => a.id));
      const subs = (await db.subs()).filter((s) => !(s.sub && s.sub.admin) || ids.has(s.sub.admin));
      const results: any[] = [];
      for (const row of due) {
        const msg = buildMsg(row);
        for (const s of subs) results.push({ id: row.id, device: s.device, ...(await deliver(s, msg)) });
      }
      return json(req, { due: due.length, subs: subs.length, sent: results.filter((r) => r.ok).length, results });
    }

    if (route === 'admins') {
      const list = await admins(true);
      if (!list.length) { const st = await stateGet('setup'); if (!st || !st.code) await stateSet('setup', { code: digits(8), at: new Date().toISOString() }); }
      return json(req, { setup: !list.length, admins: list.map((a) => ({ id: a.id, name: a.name })) });
    }

    if (route === 'login') {
      const fails = await rpc('vr_auth', { p_ok: true });
      if (fails >= 10) return json(req, { error: 'locked', message: 'Too many wrong PINs. Try again in 15 minutes.' }, 429);
      const list = await admins(true);
      let a: Admin | undefined;
      if (body.setup === true) {
        if (list.length) return json(req, { error: 'setup_done', message: 'Setup is already done. Pick your name.' }, 409);
        const st = await stateGet('setup'), name = cleanName(body.name);
        if (!name) return json(req, { error: 'bad_name', message: 'Type your name.' }, 400);
        if (!st || !st.code || typeof body.pin !== 'string' || body.pin !== st.code) { await rpc('vr_auth', { p_ok: false }); return json(req, { error: 'bad_pin', message: 'Wrong setup code.' }, 401); }
        a = { id: 'a' + digits(6), name, ...(await hashPin(body.pin)), ver: 1, temp: true, at: new Date().toISOString() };
        await saveAdmins([a]); await stateSet('setup', { used: new Date().toISOString() });
      } else {
        a = list.find((x) => x.id === body.admin);
        if (!a) return json(req, { error: 'no_admin', message: 'This admin was removed. Pick your name again.' }, 404);
        if (!(await pinMatches(a, body.pin))) { await rpc('vr_auth', { p_ok: false }); return json(req, { error: 'bad_pin', message: 'Wrong PIN.' }, 401); }
      }
      return json(req, { token: await makeToken(a), me: { id: a.id, name: a.name }, vapid: (await secrets()).pub, offsets: OFFS_TXT, must_change_pin: !!a.temp, pin_len: a.len });
    }

    const me = await checkToken(body.token);
    if (!me) return json(req, { error: 'auth' }, 401);

    if (route === 'set_pin') {
      const fails = await rpc('vr_auth', { p_ok: true });
      if (fails >= 10) return json(req, { error: 'locked', message: 'Too many wrong PINs. Try again in 15 minutes.' }, 429);
      if (!(await pinMatches(me, body.current))) { await rpc('vr_auth', { p_ok: false }); return json(req, { error: 'bad_pin', message: 'The current PIN is wrong.' }, 401); }
      const np = String(body.pin || ''), why = weakPin(np) || (np === body.current ? 'Choose a PIN different from the old one.' : '');
      if (why) return json(req, { error: 'weak_pin', message: why }, 400);
      const list = await admins(true), i = list.findIndex((x) => x.id === me.id);
      if (i < 0) return json(req, { error: 'auth' }, 401);
      list[i] = { ...list[i], ...(await hashPin(np)), ver: list[i].ver + 1, temp: false, at: new Date().toISOString() };
      await saveAdmins(list);
      return json(req, { ok: true, token: await makeToken(list[i]), pin_len: list[i].len });
    }
    if (me.temp) return json(req, { error: 'must_change_pin', message: 'Choose your own PIN first.' }, 403);

    if (route === 'admin_add') {
      const list = await admins(true), name = cleanName(body.name);
      if (!name) return json(req, { error: 'bad_name', message: 'Type a name.' }, 400);
      if (list.length >= 15) return json(req, { error: 'too_many', message: 'Up to 15 admins.' }, 400);
      if (list.some((x) => x.name.toLowerCase() === name.toLowerCase())) return json(req, { error: 'bad_name', message: 'There is already an admin with this name.' }, 400);
      const code = startCode(), a: Admin = { id: 'a' + digits(6), name, ...(await hashPin(code)), ver: 1, temp: true, at: new Date().toISOString() };
      while (list.some((x) => x.id === a.id)) a.id = 'a' + digits(6);
      await saveAdmins([...list, a]);
      return json(req, { ok: true, code, admin: pub(a), admins: [...list, a].map(pub) });
    }
    if (route === 'admin_reset' || route === 'admin_remove' || route === 'admin_rename') {
      const list = await admins(true), i = list.findIndex((x) => x.id === body.id);
      if (i < 0) return json(req, { error: 'not_found', message: 'Admin not found.' }, 404);
      if (route !== 'admin_rename' && list[i].id === me.id) return json(req, { error: 'self', message: route === 'admin_remove' ? 'You cannot remove yourself.' : 'Use Change PIN for your own PIN.' }, 400);
      if (route === 'admin_rename') {
        const name = cleanName(body.name);
        if (!name) return json(req, { error: 'bad_name', message: 'Type a name.' }, 400);
        if (list.some((x, j) => j !== i && x.name.toLowerCase() === name.toLowerCase())) return json(req, { error: 'bad_name', message: 'There is already an admin with this name.' }, 400);
        list[i] = { ...list[i], name }; await saveAdmins(list);
        return json(req, { ok: true, admins: list.map(pub) });
      }
      const id = list[i].id;
      if (route === 'admin_remove') { list.splice(i, 1); await saveAdmins(list); await dropSubsOf(id); return json(req, { ok: true, admins: list.map(pub) }); }
      const code = startCode();
      list[i] = { ...list[i], ...(await hashPin(code)), ver: list[i].ver + 1, temp: true, at: new Date().toISOString() };
      await saveAdmins(list); await dropSubsOf(id);
      return json(req, { ok: true, code, admins: list.map(pub) });
    }
    if (route === 'sync') {
      const changes = Array.isArray(body.changes) ? body.changes.slice(0, 2000) : [];
      const since = typeof body.since === 'string' && body.since ? body.since : null;
      const out = await rpc('vr_sync', { p_changes: changes, p_since: since });
      return json(req, out);
    }
    if (route === 'subscribe') {
      const s = body.sub;
      if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || !s.keys || !s.keys.p256dh || !s.keys.auth) return json(req, { error: 'bad_sub' }, 400);
      await db.upsertSub({ endpoint: s.endpoint, sub: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth }, admin: me.id }, device: (me.name + ' · ' + String(body.device || 'Phone')).slice(0, 80), fails: 0, last_err: null });
      return json(req, { ok: true });
    }
    if (route === 'unsubscribe') {
      if (typeof body.endpoint === 'string') await db.delSub(body.endpoint);
      return json(req, { ok: true });
    }
    if (route === 'status') {
      const st = await rpc('vr_status', {});
      return json(req, { ...st, me: { id: me.id, name: me.name }, admins: (await admins()).map(pub), vapid: (await secrets()).pub, server_time: new Date().toISOString(), offsets: OFFS_TXT });
    }
    if (route === 'test') {
      const rows = typeof body.endpoint === 'string' ? await db.sub(body.endpoint) : [];
      if (!rows.length) return json(req, { error: 'not_registered', message: 'This phone is not registered for server alerts yet.' }, 404);
      const delay = Math.min(Math.max(+body.delay || 0, 0), 60);
      const msg = { title: delay ? 'Test from server (' + delay + ' s later)' : 'Test from server', body: 'Server notifications work on this phone. Alerts come ' + OFFS_TXT + '.', id: '', tag: 'vr-test', kind: 'test' };
      if (delay) { later(sleep(delay * 1000).then(() => deliver(rows[0], msg))); return json(req, { ok: true, scheduled: delay }); }
      const res = await deliver(rows[0], msg);
      return json(req, res, res.ok ? 200 : 502);
    }
    return json(req, { error: 'not_found' }, 404);
  } catch (e) {
    return json(req, { error: 'server', message: String(e).slice(0, 300) }, 500);
  }
}

if ((globalThis as any).Deno && !(globalThis as any).__VR_TEST__) (globalThis as any).Deno.serve(handle);
