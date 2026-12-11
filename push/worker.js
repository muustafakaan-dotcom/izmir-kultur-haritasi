// İzmir Kültür Haritası · bildirim sunucusu (Cloudflare Worker + KV, ücretsiz plan)
//
//  GET    /anahtar  → VAPID açık anahtarı (ilk çağrıda üretilip KV'ye yazılır)
//  POST   /abone    → { sub, reminders, follows }  telefonun abonelik bilgisi + hatırlatmalar + takip listesi
//  DELETE /abone    → { endpoint }                 bildirimi kapat
//  POST   /dene     → { endpoint }                 deneme bildirimi
//  cron (5 dk)      → zamanı gelen hatırlatmalar; 30 dakikada bir takip edilenlerin yeni etkinlikleri
//
// Web Push şifreleme (RFC 8291, aes128gcm) ve VAPID (RFC 8292) kütüphanesiz, WebCrypto ile.

const SITE = 'https://muustafakaan-dotcom.github.io/izmir-kultur-haritasi/'
const ORIGINS = ['https://muustafakaan-dotcom.github.io', 'http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173']
// Yalnızca bilinen push servislerine istek atılır (sunucu başka adreslere istek atmak için kullanılamasın)
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com|push\.api\.chrome\.com)$/
const WINDOW = 5 * 60e3

// ───────────────────────────── yardımcılar
const te = s => new TextEncoder().encode(s)
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o }
const b64u = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const b64uDec = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0))
const norm = s => String(s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i')
  .replace(/[^a-z0-9]+/g, ' ').trim()
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data))
}
async function kvKey(endpoint) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te(endpoint)))
  return 's:' + [...h.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('')
}

// ───────────────────────────── VAPID
let V = null
async function vapid(env) {
  if (V) return V
  let s = await env.KV.get('meta:vapid', 'json')
  if (!s) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
    s = { jwk: await crypto.subtle.exportKey('jwk', kp.privateKey), pub: b64u(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey))) }
    await env.KV.put('meta:vapid', JSON.stringify(s))
  }
  V = { pub: s.pub, key: await crypto.subtle.importKey('jwk', s.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) }
  return V
}
async function vapidJwt(v, aud) {
  const enc = o => b64u(te(JSON.stringify(o)))
  const unsigned = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE })}`
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, te(unsigned)))
  return `${unsigned}.${b64u(sig)}`
}

// ───────────────────────────── şifreleme (RFC 8291)
export async function encrypt(p256dh, auth, payload) {
  const ua = b64uDec(p256dh), secret = b64uDec(auth)
  const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey))
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, kp.privateKey, 256))
  const prkKey = await hmac(secret, ecdh)
  const ikm = await hmac(prkKey, cat(te('WebPush: info\0'), ua, asPub, new Uint8Array([1])))
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const prk = await hmac(salt, ikm)
  const cek = (await hmac(prk, cat(te('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16)
  const nonce = (await hmac(prk, cat(te('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12)
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(payload, new Uint8Array([2]))))
  const head = new Uint8Array(21 + 65)
  head.set(salt, 0); new DataView(head.buffer).setUint32(16, 4096); head[20] = 65; head.set(asPub, 21)
  return cat(head, ct)
}

async function send(env, sub, msg) {
  const v = await vapid(env)
  const body = await encrypt(sub.keys.p256dh, sub.keys.auth, te(JSON.stringify(msg)))
  const r = await fetch(sub.endpoint, {
    method: 'POST', body,
    headers: {
      TTL: String(msg.ttl || 6 * 3600), Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
      Authorization: `vapid t=${await vapidJwt(v, new URL(sub.endpoint).origin)}, k=${v.pub}`,
    },
  })
  return r.status
}

// ───────────────────────────── mesajlar
const tz = o => new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', ...o })
const fTime = tz({ hour: '2-digit', minute: '2-digit' }), fDay = tz({ weekday: 'short', day: 'numeric', month: 'short' })
const LEAD = { 10080: 'Bir hafta sonra', 1440: 'Yarın', 180: '3 saat sonra', 60: '1 saat sonra' }
const evUrl = id => `${SITE}#e=${encodeURIComponent(id)}`

function reminderMsg(r, min) {
  const st = new Date(r.start)
  const when = min === 1440 ? `Yarın ${fTime.format(st)}` : min >= 10080 ? fDay.format(st) + ' ' + fTime.format(st) : `${LEAD[min] || ''} · ${fTime.format(st)}`
  return { title: r.title, body: [when, r.venue].filter(Boolean).join(' · '), url: evUrl(r.eventId), tag: `${r.key}|${min}`, ttl: Math.min(min, 180) * 60 }
}

function followMatches(e, follows) {
  return follows.filter(f =>
    (f.tur === 'mekan' && e.sessions.some(s => (f.venues || []).includes(s.venue))) ||
    (f.tur === 'kisi' && (e.performers || []).some(p => `kisi:${norm(p)}` === f.id)) ||
    (f.tur === 'topluluk' && e.organizer && `topluluk:${norm(e.organizer)}` === f.id))
}

function newMsg(fresh, follows, venues) {
  const e = fresh[0], s = e.sessions[0]
  const why = followMatches(e, follows)[0]?.ad
  if (fresh.length === 1) {
    return { title: `Yeni: ${e.title}`, body: [why && `★ ${why}`, fDay.format(new Date(s.start)) + ' ' + fTime.format(new Date(s.start)), venues[s.venue]?.name].filter(Boolean).join(' · '), url: evUrl(e.id), tag: 'yeni-' + e.id, ttl: 86400 }
  }
  return { title: `Takip ettiklerinden ${fresh.length} yeni etkinlik`, body: fresh.slice(0, 4).map(x => x.title).join(' · '), url: `${SITE}#takip`, tag: 'yeni', ttl: 86400 }
}

// ───────────────────────────── cron
async function loadEvents() {
  const r = await fetch(`${SITE}data/events.json?t=${Date.now()}`)
  if (!r.ok) throw new Error('events.json ' + r.status)
  return r.json()
}

async function listSubs(env) {
  const out = []; let cursor
  do { const r = await env.KV.list({ prefix: 's:', cursor }); out.push(...r.keys); cursor = r.list_complete ? null : r.cursor } while (cursor)
  return out
}

async function run(env, t) {
  const from = t - WINDOW
  let data = null
  if (new Date(t).getUTCMinutes() % 30 < 5) {
    try {
      const d = await loadEvents()
      if (d.generatedAt !== await env.KV.get('meta:gen')) data = d
    } catch (err) { console.log('veri alınamadı', err.message) }
  }
  for (const k of await listSubs(env)) {
    const rec = await env.KV.get(k.name, 'json'); if (!rec?.sub) continue
    const msgs = []
    for (const r of rec.reminders || []) {
      for (const m of r.alerts || []) { const at = Date.parse(r.start) - m * 6e4; if (at > from && at <= t) msgs.push(reminderMsg(r, m)) }
    }
    let dirty = false
    if (data && rec.follows?.length) {
      const matched = data.events.filter(e => followMatches(e, rec.follows).length)
      const seen = new Set(rec.seen || [])
      const fresh = rec.seen ? matched.filter(e => !seen.has(e.id)) : []
      if (fresh.length) msgs.push(newMsg(fresh, rec.follows, data.venues))
      const live = new Set(data.events.map(e => e.id))
      const next = [...new Set([...(rec.seen || []).filter(id => live.has(id)), ...matched.map(e => e.id)])]
      if (next.length !== (rec.seen || []).length || fresh.length || !rec.seen) { rec.seen = next; dirty = true }
    }
    for (const msg of msgs) {
      const st = await send(env, rec.sub, msg).catch(err => (console.log('gönderilemedi', err.message), 0))
      if (st === 404 || st === 410) { await env.KV.delete(k.name); dirty = false; break }
    }
    if (dirty) await env.KV.put(k.name, JSON.stringify(rec))
  }
  if (data) await env.KV.put('meta:gen', data.generatedAt)
}

// ───────────────────────────── istekler
const clip = (a, n) => (Array.isArray(a) ? a.slice(0, n) : [])
const str = (s, n = 200) => String(s ?? '').slice(0, n)

function cleanSub(s) {
  const u = new URL(s?.endpoint)
  if (u.protocol !== 'https:' || !PUSH_HOSTS.test(u.hostname)) throw new Error('geçersiz abonelik')
  if (!s.keys?.p256dh || !s.keys?.auth) throw new Error('abonelik anahtarı yok')
  return { endpoint: u.href, keys: { p256dh: str(s.keys.p256dh), auth: str(s.keys.auth) } }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    const origin = req.headers.get('origin') || ''
    const cors = {
      'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
      'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS', 'access-control-allow-headers': 'content-type', vary: 'origin',
    }
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8' } })
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
    try {
      if (url.pathname === '/anahtar') return json({ key: (await vapid(env)).pub })

      if (url.pathname === '/abone' && req.method === 'POST') {
        const text = await req.text()
        if (text.length > 200e3) return json({ error: 'çok büyük' }, 413)
        const b = JSON.parse(text)
        const sub = cleanSub(b.sub)
        const key = await kvKey(sub.endpoint)
        const prev = await env.KV.get(key, 'json')
        const reminders = clip(b.reminders, 300).map(r => ({
          key: str(r.key, 300), eventId: str(r.eventId), title: str(r.title), start: str(r.start, 40), venue: str(r.venue),
          alerts: clip(r.alerts, 6).map(Number).filter(m => m > 0 && m <= 20160),
        })).filter(r => !isNaN(Date.parse(r.start)))
        const follows = clip(b.follows, 200).map(f => ({ id: str(f.id), tur: str(f.tur, 20), ad: str(f.ad), venues: clip(f.venues, 20).map(v => str(v)) }))
        let seen = prev?.seen || null
        // takip listesi değiştiyse mevcut eşleşmeleri "görülmüş" say: yalnızca bundan sonra eklenenler bildirilsin
        if (follows.length && JSON.stringify(follows) !== JSON.stringify(prev?.follows || [])) {
          try {
            const d = await loadEvents()
            seen = [...new Set([...(seen || []), ...d.events.filter(e => followMatches(e, follows).length).map(e => e.id)])]
          } catch { /* cron ilk turda halleder */ }
        }
        await env.KV.put(key, JSON.stringify({ sub, reminders, follows, seen, t: Date.now() }))
        return json({ ok: true, reminders: reminders.length, follows: follows.length })
      }

      if (url.pathname === '/abone' && req.method === 'DELETE') {
        const b = await req.json()
        await env.KV.delete(await kvKey(cleanSub({ endpoint: b.endpoint, keys: { p256dh: 'x', auth: 'x' } }).endpoint))
        return json({ ok: true })
      }

      if (url.pathname === '/dene' && req.method === 'POST') {
        const b = await req.json()
        const rec = await env.KV.get(await kvKey(new URL(b.endpoint).href), 'json')
        if (!rec) return json({ error: 'abonelik bulunamadı' }, 404)
        const st = await send(env, rec.sub, { title: 'İzmir Kültür', body: 'Bildirimler çalışıyor ✓ Hatırlatmaların ve takip ettiklerin buraya gelecek.', url: SITE, tag: 'deneme', ttl: 600 })
        return json({ ok: st >= 200 && st < 300, status: st })
      }
      if (url.pathname === '/') return json({ ok: true, ad: 'İzmir Kültür Haritası bildirim sunucusu' })
      return json({ error: 'bulunamadı' }, 404)
    } catch (err) {
      return json({ error: String(err.message || err) }, 400)
    }
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(run(env, ev.scheduledTime)) },
}
