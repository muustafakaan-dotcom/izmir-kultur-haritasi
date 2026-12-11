// Takip: favori sahneler, oyuncular/sanatçılar ve topluluklar (tiyatro grubu, yapım şirketi).
// Hepsi cihazda (localStorage). Bildirim açıksa liste sunucuya da gönderilir (push.js).

const KEY = 'ikh.takip.v1'
const SEEN = 'ikh.takip.gorulen.v1'

export const TUR = { mekan: 'Sahne', kisi: 'Sanatçı', topluluk: 'Topluluk' }

const norm = s => String(s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i')
  .replace(/[^a-z0-9]+/g, ' ').trim()
export const idOf = (tur, deger) => `${tur}:${tur === 'mekan' ? deger : norm(deger)}`

let items = load(KEY, [])
let seen = new Set(load(SEEN, null) || [])
let seenInit = load(SEEN, null) != null
const listeners = new Set()

function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
function save() {
  localStorage.setItem(KEY, JSON.stringify(items))
  listeners.forEach(fn => fn())
}
const saveSeen = () => localStorage.setItem(SEEN, JSON.stringify([...seen]))

export const onChange = fn => listeners.add(fn)
export const all = () => items.slice()
export const count = () => items.length
export const has = id => items.some(i => i.id === id)

// extra: mekan için { venues: [...] } — sunucu, sahneyi kümelemeden bu kimliklerle eşleştirir
export function toggle(tur, deger, ad, extra = {}) {
  const id = idOf(tur, deger)
  if (has(id)) { items = items.filter(i => i.id !== id); save(); return false }
  items.push({ id, tur, ad: ad || deger, t: Date.now(), ...extra })
  save()
  return true
}
export function remove(id) { items = items.filter(i => i.id !== id); save() }

// Bir etkinliğin hangi takiplere uyduğu. e.sessions[].loc = sahnenin harita konumu (mekan kümesi)
export function reasons(e) {
  if (!items.length) return []
  const out = []
  for (const f of items) {
    if (f.tur === 'mekan' && e.sessions.some(s => s.loc && `mekan:${s.loc}` === f.id)) out.push(f)
    else if (f.tur === 'kisi' && (e.performers || []).some(p => idOf('kisi', p) === f.id)) out.push(f)
    else if (f.tur === 'topluluk' && e.organizer && idOf('topluluk', e.organizer) === f.id) out.push(f)
  }
  return out
}
export const matches = e => reasons(e).length > 0

// "Yeni" = takip ettiklerinle eşleşen ve daha önce görmediğin etkinlik.
// İlk açılışta (ya da ilk takipte) mevcut olanlar görülmüş sayılır; yalnızca sonradan gelenler yeni olur.
export function isNew(e) { return seenInit && !seen.has(e.id) && matches(e) }
export function markSeen(events) {
  let dirty = !seenInit
  for (const e of events) if (matches(e) && !seen.has(e.id)) { seen.add(e.id); dirty = true }
  seenInit = true
  if (dirty) saveSeen()
}
// Yeni takip eklenince o anki eşleşmeler "yeni" sayılmasın (zaten listede görüyorsun)
export function absorb(events) { markSeen(events) }
// Artık veri dosyasında olmayan kimlikleri at (liste şişmesin)
export function prune(events) {
  const ids = new Set(events.map(e => e.id))
  const before = seen.size
  seen = new Set([...seen].filter(id => ids.has(id)))
  if (seen.size !== before) saveSeen()
}
