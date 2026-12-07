// Anı defteri deposu: her şey bu cihazda, IndexedDB'de durur. Sunucuya hiçbir şey gitmez.
const DB = 'ikh-ani-defteri'
let dbP
function db() {
  return (dbP ||= new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => {
      r.result.createObjectStore('gunler', { keyPath: 'id' })
      r.result.createObjectStore('dosyalar', { keyPath: 'id' })
      r.result.createObjectStore('ayar')
    }
    r.onsuccess = () => ok(r.result)
    r.onerror = () => { dbP = null; no(r.error) }
  }))
}
async function islem(store, mode, fn) {
  const d = await db()
  return new Promise((ok, no) => {
    const tx = d.transaction(store, mode)
    const req = fn(tx.objectStore(store))
    tx.oncomplete = () => ok(req?.result)
    tx.onerror = tx.onabort = () => no(tx.error || new Error('Kayıt yapılamadı'))
  })
}
const oku = (s, k) => islem(s, 'readonly', o => o.get(k))
const yaz = (s, v, k) => islem(s, 'readwrite', o => (k === undefined ? o.put(v) : o.put(v, k)))

export const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export const gunId = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const gunTarih = id => { const [y, m, g] = id.split('-').map(Number); return new Date(y, m - 1, g, 12) }

// ── günler (bellekte de tutulur; çizim eşzamanlı okusun)
export const gunler = new Map()
export const sirali = () => [...gunler.values()].sort((a, b) => a.id.localeCompare(b.id))
export async function yukle() {
  for (const g of await islem('gunler', 'readonly', o => o.getAll())) gunler.set(g.id, g)
}
export function gunAc(id) {
  let g = gunler.get(id)
  if (!g) { g = { id, baslik: '', duraklar: [], sayfa: 1, esyalar: [], cizim: {}, harita: null }; gunler.set(id, g) }
  return g
}
let kaliciSoruldu = false
export async function kaydet(g) {
  g.degisti = Date.now()
  if (!kaliciSoruldu) { kaliciSoruldu = true; navigator.storage?.persist?.().catch(() => {}) }
  await yaz('gunler', g)
}
const dosyalari = g => [...g.esyalar.map(e => e.dosya), g.harita?.dosya].filter(Boolean)
export async function gunSil(id) {
  const g = gunler.get(id); if (!g) return
  gunler.delete(id)
  await islem('gunler', 'readwrite', o => o.delete(id))
  for (const d of dosyalari(g)) await dosyaSil(d)
}

// ── dosyalar: { id, blob, kucuk? }
export const dosya = id => oku('dosyalar', id)
export const dosyaYaz = d => yaz('dosyalar', d)
export const dosyaSil = id => islem('dosyalar', 'readwrite', o => o.delete(id))
export const ayar = k => oku('ayar', k)
export const ayarYaz = (k, v) => yaz('ayar', v, k)

// ── yedek: [imza 8][json uzunluğu 4][json][dosyalar peş peşe]  (base64 yok, bellek şişmez)
const IMZA = 'ANIDEFT1'
export async function yedekAl() {
  const parcalar = [], liste = []
  let yer = 0
  const ekle = b => { const p = [yer, b.size, b.type]; parcalar.push(b); yer += b.size; return p }
  for (const g of gunler.values()) {
    for (const id of dosyalari(g)) {
      const d = await dosya(id)
      if (d) liste.push({ id, blob: ekle(d.blob), kucuk: d.kucuk ? ekle(d.kucuk) : null })
    }
  }
  const json = new TextEncoder().encode(JSON.stringify({
    gunler: [...gunler.values()], dosyalar: liste, ad: await ayar('ad') || '', biletler: await ayar('biletler') || [],
  }))
  const boy = new DataView(new ArrayBuffer(4)); boy.setUint32(0, json.length)
  return new Blob([IMZA, boy.buffer, json, ...parcalar], { type: 'application/octet-stream' })
}
export async function yedekYukle(f) {
  const hata = () => new Error('Bu dosya bir anı defteri yedeği değil ya da bozuk.')
  if (f.size < 12 || await f.slice(0, 8).text() !== IMZA) throw hata()
  const n = new DataView(await f.slice(8, 12).arrayBuffer()).getUint32(0)
  let y
  try { y = JSON.parse(await f.slice(12, 12 + n).text()) } catch { throw hata() }
  if (!Array.isArray(y.gunler) || !Array.isArray(y.dosyalar)) throw hata()
  const son = y.dosyalar.reduce((m, d) => Math.max(m, d.blob[0] + d.blob[1], d.kucuk ? d.kucuk[0] + d.kucuk[1] : 0), 0)
  if (12 + n + son > f.size) throw new Error('Yedek dosyası eksik inmiş; hiçbir şey değiştirilmedi.')
  // aynı gün iki yerde de varsa en son değiştirilen kalır
  const alinacak = y.gunler.filter(g => /^\d{4}-\d\d-\d\d$/.test(g.id) && Array.isArray(g.esyalar) && Array.isArray(g.duraklar) && g.cizim
    && !(gunler.has(g.id) && (gunler.get(g.id).degisti || 0) >= (g.degisti || 0)))
  const gerek = new Set(alinacak.flatMap(dosyalari))
  const kes = async ([a, b, tip]) => new Blob([await f.slice(12 + n + a, 12 + n + a + b).arrayBuffer()], { type: tip })
  for (const d of y.dosyalar) {
    if (gerek.has(d.id)) await dosyaYaz({ id: d.id, blob: await kes(d.blob), kucuk: d.kucuk ? await kes(d.kucuk) : null })
  }
  for (const g of alinacak) { await yaz('gunler', g); gunler.set(g.id, g) }
  if (y.ad && !await ayar('ad')) await ayarYaz('ad', String(y.ad).slice(0, 30))
  await ayarYaz('biletler', [...new Set([...(await ayar('biletler') || []), ...(y.biletler || [])])])
  return alinacak.length
}

// ── fotoğrafı küçült (telefonun yerini doldurmasın)
async function olcekle(bmp, enCok, kalite) {
  const o = Math.min(1, enCok / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * o); c.height = Math.round(bmp.height * o)
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('Fotoğraf işlenemedi'))), 'image/jpeg', kalite))
}
export async function fotoEkle(blob) {
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' })
  const d = { id: 'f-' + yeniId(), blob: await olcekle(bmp, 1600, 0.82), kucuk: await olcekle(bmp, 640, 0.8) }
  const en = bmp.width / bmp.height
  bmp.close()
  await dosyaYaz(d)
  return { dosya: d.id, en }
}

// ── hesaplar
export function metre(a, b) {
  const r = Math.PI / 180, dy = (b.lat - a.lat) * r, dx = (b.lng - a.lng) * r
  const h = Math.sin(dy / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dx / 2) ** 2
  return 12742000 * Math.asin(Math.sqrt(h))
}
export const gunKm = g => g.duraklar.reduce((t, d, i, a) => (i ? t + metre(a[i - 1], d) : 0), 0) / 1000
export const kmYaz = km => km.toLocaleString('tr-TR', { maximumFractionDigits: km < 10 ? 1 : 0 })
export const doluMu = g => !!(g.esyalar.length || g.duraklar.length || g.baslik || Object.values(g.cizim).some(c => c.length))
export function yilOzeti(yil) {
  const gs = sirali().filter(g => g.id.startsWith(yil + '-') && doluMu(g))
  const e = gs.flatMap(g => g.esyalar), say = t => e.filter(x => x.t === t).length
  const yerler = new Set([...e.filter(x => x.t === 'damga').map(x => x.yer), ...gs.flatMap(g => g.duraklar.map(d => d.yer))].filter(Boolean))
  return {
    yil, gun: gs.length, etkinlik: say('bilet'), yer: yerler.size, km: gs.reduce((t, g) => t + gunKm(g), 0),
    foto: say('foto'), ses: say('ses'), aylar: Array.from({ length: 12 }, (_, i) => gs.filter(g => +g.id.slice(5, 7) === i + 1).length),
    fotolar: e.filter(x => x.t === 'foto'), enler: e.filter(x => x.t === 'bilet' && x.puan).sort((a, b) => b.puan - a.puan).slice(0, 4),
  }
}
