// Defterin bütün görselleri tuvale çizilir: ekrandaki sayfa ile paylaşılan görsel birebir aynı olur.
// Birim: sayfa genişliği = 1000, yüksekliği = 1470.
import * as D from './depo.js'
import kagitUrl from './doku/paper-grain.webp'

export const W = 1000, H = 1470
const MUREKKEP = '#2b3a4d', SOLUK = '#7b6f5c', KIREMIT = '#b8492c'
const EL = 'Caveat, "Segoe Print", cursive', SERIF = 'Fraunces, Georgia, serif', SANS = 'Inter, system-ui, sans-serif'
const tarihYaz = o => new Intl.DateTimeFormat('tr-TR', o)
const fGun = tarihYaz({ day: 'numeric', month: 'long', year: 'numeric' }), fHafta = tarihYaz({ weekday: 'long' })
const fKisa = tarihYaz({ day: 'numeric', month: 'short', year: 'numeric' }), fSaat = tarihYaz({ hour: '2-digit', minute: '2-digit' })
const buyuk = s => s.toLocaleUpperCase('tr')

// ── resim önbelleği (küçük boylar; en eski atılır)
const onbellek = new Map()
export function resim(id, boy = 'kucuk') {
  const k = id + boy
  let p = onbellek.get(k)
  if (p) onbellek.delete(k)
  else p = D.dosya(id).then(d => (d ? createImageBitmap(d[boy] || d.blob) : null)).catch(() => null)
  if (boy === 'blob') return p // büyük boy bellekte tutulmaz
  onbellek.set(k, p)
  if (onbellek.size > 50) onbellek.delete(onbellek.keys().next().value)
  return p
}
let kagitP
const kagit = () => (kagitP ||= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = kagitUrl }))
let fontP
export const fontlar = () => (fontP ||= Promise.race([
  Promise.all(['600 40px Caveat', '600 40px Fraunces', '600 40px Inter', '500 40px Inter'].map(f => document.fonts.load(f, 'Ağşıİ'))).catch(() => {}),
  new Promise(ok => setTimeout(ok, 3000)),
]))

// ── yardımcılar
const olcekOku = c => { const m = c.getTransform(); return Math.hypot(m.a, m.b) }
function satirlar(c, metin, en, enCok = 99) {
  const out = []
  for (const par of String(metin || '').split('\n')) {
    let s = ''
    for (let k of par.split(' ')) {
      while (c.measureText(k).width > en && k.length > 1) { // tek parça çok uzun kelime
        let n = k.length - 1
        while (n > 1 && c.measureText(k.slice(0, n)).width > en) n--
        if (s) { out.push(s); s = '' }
        out.push(k.slice(0, n)); k = k.slice(n)
      }
      const y = s ? s + ' ' + k : k
      if (c.measureText(y).width > en && s) { out.push(s); s = k } else s = y
    }
    out.push(s)
  }
  if (out.length > enCok) { out.length = enCok; out[enCok - 1] = out[enCok - 1].replace(/.{0,2}$/, '…') }
  return out
}
function yazi(c, s, x, y, font, renk, hiza = 'left', enCok) {
  c.font = font; c.fillStyle = renk; c.textAlign = hiza
  if (enCok) s = satirlar(c, s, enCok, 1)[0]
  c.fillText(s, x, y)
}
const rast = s => { let h = 7; for (const k of s) h = (h * 31 + k.charCodeAt(0)) >>> 0; return () => ((h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 4294967296) }
function kapla(c, im, x, y, w, h) {
  const o = Math.max(w / im.width, h / im.height), sw = w / o, sh = h / o
  c.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h)
}
function bant(c, x, y, w, d, renk = 'rgba(236,214,150,.72)') {
  c.save(); c.translate(x, y); c.rotate(d); c.fillStyle = renk
  c.beginPath(); c.moveTo(-w / 2, -21); c.lineTo(w / 2, -21)
  for (let i = 0; i < 6; i++) c.lineTo(w / 2 - (i % 2 ? 0 : 6), -21 + (i + 1) * 7)
  c.lineTo(-w / 2, 21)
  for (let i = 0; i < 6; i++) c.lineTo(-w / 2 + (i % 2 ? 0 : 6), 21 - (i + 1) * 7)
  c.fill(); c.restore()
}
function golge(c, b = 22, y = 8, a = 0.32) { const o = olcekOku(c); c.shadowColor = `rgba(50,32,12,${a})`; c.shadowBlur = b * o; c.shadowOffsetY = y * o }
const golgesiz = c => { c.shadowColor = 'transparent' }
function yildiz(c, x, y, r, dolu) {
  c.beginPath()
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) }
  c.closePath(); c.lineWidth = 2.5; c.strokeStyle = c.fillStyle = '#c07a12'
  if (dolu) c.fill(); else c.stroke()
}
// noktalardan geçen yumuşak yol
export function yol(n, adim = 24) {
  if (n.length < 2) return n
  const out = []
  for (let i = 0; i < n.length - 1; i++) {
    const a = n[i - 1] || n[i], b = n[i], d = n[i + 1], e = n[i + 2] || d
    for (let k = 0; k < adim; k++) {
      const t = k / adim, t2 = t * t, t3 = t2 * t
      out.push([0, 1].map(j => {
        const m1 = (d[j] - a[j]) * 0.35, m2 = (e[j] - b[j]) * 0.35
        return (2 * t3 - 3 * t2 + 1) * b[j] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * d[j] + (t3 - t2) * m2
      }))
    }
  }
  out.push(n[n.length - 1])
  return out
}

// ── eşyalar
const YAZI_PUNTO = 50, YAZI_ARA = 56, PAY = 34
const YAZI_FONT = `600 ${YAZI_PUNTO}px ${EL}`
const olcum = document.createElement('canvas').getContext('2d')
export function olcu(e) {
  switch (e.t) {
    case 'foto': return e.en >= 1 ? [470, 430 / Math.min(e.en, 1.5) + (e.not ? 100 : 78)] : [370, 330 / Math.max(e.en, 0.72) + (e.not ? 100 : 78)]
    case 'ses': return [400, 255]
    case 'bilet': return [600, 250]
    case 'damga': return [270, 270]
    default: olcum.font = YAZI_FONT; return [580, satirlar(olcum, e.metin, 510).length * YAZI_ARA + 74]
  }
}
export const etiket = e => ({ foto: 'Fotoğraf ' + (e.not || ''), ses: 'Ses kaydı ' + (e.not || ''), bilet: 'Bilet: ' + e.baslik, damga: 'Damga: ' + e.ad, yazi: 'Yazı: ' + e.metin })[e.t]

const CIZ = {
  async foto(c, e, w, h, boy) {
    golge(c); c.fillStyle = '#fdfbf5'; c.fillRect(-w / 2, -h / 2, w, h); golgesiz(c)
    const k = 20, alt = e.not ? 80 : 58, im = await resim(e.dosya, boy)
    c.fillStyle = '#d8d0c0'; c.fillRect(-w / 2 + k, -h / 2 + k, w - 2 * k, h - k - alt)
    if (im) kapla(c, im, -w / 2 + k, -h / 2 + k, w - 2 * k, h - k - alt)
    if (e.not) yazi(c, e.not, 0, h / 2 - 26, `600 46px ${EL}`, MUREKKEP, 'center', w - 44)
    const r = rast(e.id)
    bant(c, (r() - 0.5) * w * 0.3, -h / 2 + 2, 150, (r() - 0.5) * 0.22, r() > 0.5 ? 'rgba(143,186,196,.7)' : undefined)
  },
  async yazi(c, e, w, h) {
    if (e.kagit !== 'yok') {
      golge(c, 16, 6, 0.25); c.fillStyle = { mavi: '#d8e6ea', sari: '#f8e7a4' }[e.kagit] || '#fffdf6'
      c.fillRect(-w / 2, -h / 2, w, h); golgesiz(c)
      c.strokeStyle = 'rgba(70,100,130,.16)'; c.lineWidth = 2
      for (let y = -h / 2 + 88; y < h / 2 - 12; y += YAZI_ARA) { c.beginPath(); c.moveTo(-w / 2, y); c.lineTo(w / 2, y); c.stroke() }
      bant(c, 0, -h / 2, 130, 0.03)
    }
    c.font = YAZI_FONT
    satirlar(c, e.metin, 510).forEach((m, i) => yazi(c, m, -w / 2 + 35, -h / 2 + 77 + i * YAZI_ARA, YAZI_FONT, MUREKKEP))
  },
  async ses(c, e, w, h) {
    const x = -w / 2, y = -h / 2
    golge(c); c.fillStyle = '#2f4858'; c.beginPath(); c.roundRect(x, y, w, h, 18); c.fill(); golgesiz(c)
    c.fillStyle = '#f4e8cd'; c.beginPath(); c.roundRect(x + 24, y + 20, w - 48, 168, 8); c.fill()
    c.fillStyle = KIREMIT; c.fillRect(x + 24, y + 78, w - 48, 9); c.fillStyle = '#dba23a'; c.fillRect(x + 24, y + 87, w - 48, 9)
    yazi(c, e.not || 'Ses kaydı', x + 42, y + 64, `600 46px ${EL}`, MUREKKEP, 'left', w - 84)
    c.fillStyle = '#22333f'; c.beginPath(); c.roundRect(-112, y + 108, 224, 68, 34); c.fill()
    for (const k of [-74, 74]) { c.fillStyle = '#f4e8cd'; c.beginPath(); c.arc(k, y + 142, 25, 0, 7); c.fill() }
    const sn = Math.round(e.sure)
    yazi(c, `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, '0')}`, 0, y + 153, `600 30px ${SANS}`, '#f4e8cd', 'center')
    c.fillStyle = '#263b48'; c.beginPath(); c.moveTo(-120, h / 2); c.lineTo(-98, h / 2 - 46); c.lineTo(98, h / 2 - 46); c.lineTo(120, h / 2); c.fill()
  },
  async bilet(c, e, w, h) {
    const x = -w / 2, y = -h / 2, kes = w - 130
    golge(c, 16, 6); c.fillStyle = '#f6dfc0'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w - 14, y)
    for (let i = 0; i < 14; i++) c.lineTo(x + w - (i % 2 ? 14 : 0), y + (i + 1) * h / 14) // koparılmış kenar
    c.lineTo(x, y + h); c.closePath(); c.fill(); golgesiz(c)
    c.fillStyle = KIREMIT; c.fillRect(x, y, 20, h)
    c.strokeStyle = 'rgba(120,70,40,.5)'; c.lineWidth = 3; c.setLineDash([9, 9]); c.beginPath(); c.moveTo(x + kes, y + 10); c.lineTo(x + kes, y + h - 10); c.stroke(); c.setLineDash([])
    const st = new Date(e.start)
    yazi(c, buyuk(e.tur || 'Etkinlik'), x + 44, y + 44, `600 24px ${SANS}`, KIREMIT)
    c.font = `600 40px ${SERIF}`
    satirlar(c, e.baslik, kes - 70, 2).forEach((m, i) => yazi(c, m, x + 44, y + 90 + i * 43, `600 40px ${SERIF}`, '#3a2a1c'))
    yazi(c, e.mekan || '', x + 44, y + 174, `500 26px ${SANS}`, '#6b5340', 'left', kes - 70)
    if (e.puan) for (let i = 0; i < 5; i++) yildiz(c, x + 58 + i * 38, y + 213, 16, i < e.puan)
    if (e.not) yazi(c, e.not, x + (e.puan ? 250 : 44), y + 225, `600 38px ${EL}`, MUREKKEP, 'left', kes - (e.puan ? 264 : 70))
    c.save(); c.translate(x + kes + 60, 0); c.rotate(-Math.PI / 2)
    yazi(c, fKisa.format(st), 0, -4, `600 30px ${SERIF}`, '#3a2a1c', 'center')
    yazi(c, fSaat.format(st), 0, 32, `500 25px ${SANS}`, '#6b5340', 'center')
    c.restore()
  },
  async damga(c, e) { damga(c, e, 125) },
}
function damga(c, e, r, bos) {
  const renk = bos ? 'rgba(110,95,70,.5)' : e.tip === 'oren' ? '#8d6a14' : '#2e5b86'
  c.save(); c.globalAlpha *= bos ? 1 : 0.86; c.strokeStyle = c.fillStyle = renk; c.scale(r / 125, r / 125)
  if (bos) c.setLineDash([7, 9])
  c.lineWidth = bos ? 3 : 6; c.beginPath(); c.arc(0, 0, 121, 0, 7); c.stroke()
  if (!bos) { c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 109, 0, 7); c.stroke() }
  c.setLineDash([])
  c.lineWidth = 5; c.lineJoin = c.lineCap = 'round'; c.beginPath()
  if (e.tip === 'oren') { // kemer
    c.moveTo(-34, -26); c.lineTo(-34, -56); c.arc(0, -56, 34, Math.PI, 0); c.lineTo(34, -26)
    c.moveTo(-15, -26); c.lineTo(-15, -52); c.arc(0, -52, 15, Math.PI, 0); c.lineTo(15, -26)
  } else { // alınlık ve sütunlar
    c.moveTo(-40, -64); c.lineTo(0, -88); c.lineTo(40, -64); c.closePath()
    for (const x of [-28, -9, 9, 28]) { c.moveTo(x, -58); c.lineTo(x, -34) }
    c.moveTo(-42, -27); c.lineTo(42, -27)
  }
  c.stroke()
  c.font = `600 27px ${SERIF}`
  const s = satirlar(c, e.ad, 186, 3)
  s.forEach((m, i) => yazi(c, m, 0, 34 + (i - (s.length - 1) / 2) * 28, `600 27px ${SERIF}`, renk, 'center'))
  if (!bos) {
    yazi(c, fKisa.format(D.gunTarih(e.tarih)), 0, 92, `600 20px ${SANS}`, renk, 'center')
    c.globalCompositeOperation = 'destination-out' // mürekkep tam basmamış gibi
    const z = rast(e.ad)
    for (let i = 0; i < 90; i++) { c.globalAlpha = z() * 0.7; c.beginPath(); c.arc((z() - 0.5) * 250, (z() - 0.5) * 250, z() * 2.6, 0, 7); c.fill() }
  }
  c.restore()
}
// her eşya kendi tuvaline çizilir (damganın silik noktaları kâğıdı delmesin)
export async function esyaTuval(e, olcek, boy) {
  const [w, h] = olcu(e)
  const t = document.createElement('canvas')
  t.width = Math.ceil((w + 2 * PAY) * olcek); t.height = Math.ceil((h + 2 * PAY) * olcek)
  const c = t.getContext('2d')
  c.scale(olcek, olcek); c.translate(w / 2 + PAY, h / 2 + PAY)
  await CIZ[e.t](c, e, w, h, boy)
  return t
}
export { PAY }

// ── sayfa zeminleri
async function kagitZemin(c) {
  c.fillStyle = '#f3e8ce'; c.fillRect(0, 0, W, H)
  const im = await kagit()
  if (im) { c.fillStyle = c.createPattern(im, 'repeat'); c.fillRect(0, 0, W, H) }
  const g = c.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 980)
  g.addColorStop(0, 'rgba(150,110,60,0)'); g.addColorStop(1, 'rgba(130,90,40,.24)')
  c.fillStyle = g; c.fillRect(0, 0, W, H)
}
export const HARITA = { x: 60, y: 285, w: 880, h: 620 }

async function rotaSayfasi(c, g) {
  const t = D.gunTarih(g.id)
  yazi(c, buyuk(fHafta.format(t)), 64, 92, `600 30px ${SANS}`, KIREMIT)
  yazi(c, fGun.format(t), 62, 158, `600 62px ${SERIF}`, '#33291e')
  yazi(c, g.baslik || 'Güne bir ad ver…', 64, 236, `600 66px ${EL}`, g.baslik ? MUREKKEP : 'rgba(90,75,55,.5)', 'left', 872)
  const { x, y, w, h } = HARITA
  c.save(); golge(c, 18, 6, 0.28); c.fillStyle = '#e9d8b2'; c.fillRect(x, y, w, h); golgesiz(c)
  const im = g.harita && g.harita.imza === imza(g) ? await resim(g.harita.dosya) : null
  if (im) c.drawImage(im, x, y, w, h)
  c.beginPath(); c.rect(x, y, w, h); c.clip()
  if (!im) {
    c.strokeStyle = 'rgba(120,90,50,.13)'; c.lineWidth = 3
    for (let i = 1; i < 12; i++) { c.beginPath(); c.ellipse(x + w * 0.7, y + h * 0.3, i * 62, i * 43, 0.5, 0, 7); c.stroke() }
  }
  const eski = c.createRadialGradient(x + w / 2, y + h / 2, 200, x + w / 2, y + h / 2, 560)
  eski.addColorStop(0, 'rgba(120,75,25,0)'); eski.addColorStop(1, 'rgba(105,62,18,.42)')
  c.fillStyle = eski; c.fillRect(x, y, w, h)
  c.lineWidth = 2
  for (const k of [1, 2]) { // katlama izleri
    c.strokeStyle = 'rgba(90,60,25,.16)'; c.beginPath(); c.moveTo(x + w * k / 3, y); c.lineTo(x + w * k / 3, y + h); c.stroke()
    c.strokeStyle = 'rgba(255,245,220,.35)'; c.beginPath(); c.moveTo(x + w * k / 3 + 2, y); c.lineTo(x + w * k / 3 + 2, y + h); c.stroke()
  }
  const n = haritaNokta(g).map(([a, b]) => [x + a * w, y + b * h])
  if (n.length > 1) {
    c.lineCap = 'round'; c.lineJoin = 'round'
    for (const [renk, kal, tire] of [['rgba(255,248,228,.8)', 15, []], [KIREMIT, 7, [20, 17]]]) {
      c.strokeStyle = renk; c.lineWidth = kal; c.setLineDash(tire); c.beginPath()
      yol(n).forEach(p => c.lineTo(...p)); c.stroke()
    }
    c.setLineDash([])
  }
  n.forEach(([a, b], i) => {
    c.fillStyle = KIREMIT; c.strokeStyle = '#fff8e6'; c.lineWidth = 5; c.beginPath(); c.arc(a, b, 24, 0, 7); c.fill(); c.stroke()
    yazi(c, String(i + 1), a, b + 11, `600 30px ${SANS}`, '#fff8e6', 'center')
  })
  if (!n.length) yazi(c, 'Durak ekledikçe rotan burada çizilir', x + w / 2, y + h / 2 + 14, `600 52px ${EL}`, 'rgba(90,65,35,.75)', 'center')
  if (im) yazi(c, '© OpenStreetMap · OpenMapTiles · OpenFreeMap', x + w - 12, y + h - 12, `500 17px ${SANS}`, 'rgba(70,50,25,.8)', 'right')
  c.restore()
  c.strokeStyle = 'rgba(90,60,25,.5)'; c.lineWidth = 3; c.strokeRect(x, y, w, h)
  const cok = g.duraklar.length > 6, goster = g.duraklar.slice(0, cok ? 5 : 6)
  goster.forEach((d, i) => {
    const yy = 978 + i * 62
    yazi(c, i + 1 + '.', 66, yy, `600 46px ${EL}`, KIREMIT)
    yazi(c, (d.saat ? d.saat + '  ' : '') + d.ad, 112, yy, `600 46px ${EL}`, MUREKKEP, 'left', 530)
  })
  if (cok) yazi(c, `ve ${g.duraklar.length - 5} durak daha`, 112, 978 + 5 * 62, `600 44px ${EL}`, SOLUK)
  if (g.duraklar.length > 1) yazi(c, `≈ ${D.kmYaz(D.gunKm(g))} km`, 66, 978 + Math.min(g.duraklar.length, 6) * 62 + 8, `600 38px ${SERIF}`, SOLUK)
}
export const imza = g => g.duraklar.map(d => d.lng.toFixed(5) + ',' + d.lat.toFixed(5)).join(';')
// harita görüntüsü yoksa (çevrimdışı) duraklar yine doğru oranla dizilir
function haritaNokta(g) {
  if (!g.duraklar.length) return []
  if (g.harita?.imza === imza(g)) return g.harita.nokta
  const m = g.duraklar.map(d => [d.lng, Math.log(Math.tan(Math.PI / 4 + d.lat * Math.PI / 360)) * 180 / Math.PI])
  const a = [0, 1].map(j => Math.min(...m.map(p => p[j]))), b = [0, 1].map(j => Math.max(...m.map(p => p[j])))
  const o = Math.max((b[0] - a[0]) / 660, (b[1] - a[1]) / 420, 1e-5)
  return m.map(p => [0.5 + (p[0] - (a[0] + b[0]) / 2) / o / HARITA.w, 0.5 - (p[1] - (a[1] + b[1]) / 2) / o / HARITA.h])
}

async function damgaSayfasi(c, p) {
  yazi(c, 'Damgalar', 64, 128, `600 70px ${SERIF}`, '#33291e')
  yazi(c, `${p.kazanilan.size} / ${p.toplam}`, 936, 128, `600 54px ${SERIF}`, KIREMIT, 'right')
  yazi(c, p.alt, 64, 184, `600 44px ${EL}`, SOLUK)
  const o = olcekOku(c)
  p.yerler.forEach((y, i) => {
    const k = p.kazanilan.get(y.id)
    const t = document.createElement('canvas')
    t.width = t.height = Math.ceil(260 * o)
    const tc = t.getContext('2d'); tc.scale(o, o); tc.translate(130, 130)
    if (k) tc.rotate((rast(y.id)() - 0.5) * 0.5)
    damga(tc, { ad: y.short || y.name, tip: y.type, tarih: k }, 112, !k)
    c.drawImage(t, 65 + (i % 3) * 305, 205 + Math.floor(i / 3) * 246, 260, 260)
  })
}
async function ozetSayfasi(c, p) {
  const o = D.yilOzeti(p.yil)
  if (!p.no) {
    yazi(c, p.yil, 500, 250, `600 210px ${SERIF}`, KIREMIT, 'center')
    yazi(c, 'İzmir’de bir yılım', 500, 336, `600 74px ${EL}`, MUREKKEP, 'center')
    const k = [[o.etkinlik, 'etkinlik'], [o.yer, 'müze ve ören yeri'], ['≈ ' + D.kmYaz(o.km), 'km rota'], [o.gun, 'anı günü'], [o.foto, 'fotoğraf'], [o.ses, 'ses kaydı']]
    k.forEach(([n, a], i) => {
      const x = 270 + (i % 2) * 460, y = 500 + Math.floor(i / 2) * 200
      yazi(c, String(n), x, y, `600 100px ${SERIF}`, '#33291e', 'center'); yazi(c, a, x, y + 54, `600 46px ${EL}`, SOLUK, 'center')
    })
    const en = Math.max(1, ...o.aylar)
    o.aylar.forEach((n, i) => {
      const x = 92 + i * 70, h = Math.max(n / en * 190, 5)
      c.fillStyle = n ? '#2f7d92' : 'rgba(90,70,40,.16)'; c.fillRect(x, 1320 - h, 46, h)
      yazi(c, 'OŞMNMHTAEEKA'[i], x + 23, 1360, `600 30px ${SANS}`, SOLUK, 'center')
      if (n) yazi(c, String(n), x + 23, 1308 - h, `600 28px ${SANS}`, MUREKKEP, 'center')
    })
    yazi(c, 'Aylara göre anı günü', 500, 1418, `600 42px ${EL}`, SOLUK, 'center')
    return
  }
  yazi(c, 'Yılın kareleri', 64, 128, `600 70px ${SERIF}`, '#33291e')
  const adim = Math.max(1, o.fotolar.length / 4), sec = [0, 1, 2, 3].map(i => o.fotolar[Math.floor(i * adim)]).filter(Boolean)
  const yer = [[275, 400, -0.07], [725, 430, 0.05], [280, 810, 0.04], [715, 845, -0.05]]
  for (const [i, f] of sec.entries()) await esyaKoy(c, { ...f, x: yer[i][0], y: yer[i][1], d: yer[i][2], o: 0.84 })
  if (!sec.length) yazi(c, 'Fotoğraf ekledikçe burası dolar', 500, 600, `600 54px ${EL}`, SOLUK, 'center')
  yazi(c, 'En sevdiklerim', 64, 1120, `600 50px ${SERIF}`, '#33291e')
  if (!o.enler.length) yazi(c, 'Gittiğin etkinliklere yıldız verince listelenir', 64, 1185, `600 46px ${EL}`, SOLUK)
  o.enler.forEach((e, i) => {
    for (let k = 0; k < 5; k++) yildiz(c, 80 + k * 34, 1176 + i * 62, 14, k < e.puan)
    yazi(c, e.baslik, 262, 1190 + i * 62, `600 46px ${EL}`, MUREKKEP, 'left', 670)
  })
}
async function esyaKoy(c, e, boy) {
  const t = await esyaTuval(e, olcekOku(c) * e.o, boy), [w, h] = olcu(e)
  c.save(); c.translate(e.x, e.y); c.rotate(e.d); c.scale(e.o, e.o)
  c.drawImage(t, -w / 2 - PAY, -h / 2 - PAY, w + 2 * PAY, h + 2 * PAY); c.restore()
}
export function cizgiler(c, liste) {
  c.lineCap = c.lineJoin = 'round'
  for (const { r, k, p } of liste || []) {
    c.strokeStyle = r; c.lineWidth = k; c.beginPath(); c.moveTo(p[0], p[1])
    if (p.length < 4) c.lineTo(p[0] + 0.1, p[1])
    for (let i = 2; i < p.length; i += 2) {
      const son = i + 2 >= p.length
      c.quadraticCurveTo(p[i], p[i + 1], son ? p[i] : (p[i] + p[i + 2]) / 2, son ? p[i + 1] : (p[i + 1] + p[i + 3]) / 2)
    }
    c.stroke()
  }
}
// p: { tip:'gun'|'damga'|'ozet', … } → zemin; tam=true ise eşyalar ve çizimler de (paylaşım)
export async function sayfa(c, p, tam) {
  await fontlar()
  await kagitZemin(c)
  if (p.tip === 'damga') return damgaSayfasi(c, p)
  if (p.tip === 'ozet') return ozetSayfasi(c, p)
  const g = p.tip === 'gun' && D.gunler.get(p.gun)
  if (!g) return
  if (p.s === 0) await rotaSayfasi(c, g)
  else {
    c.fillStyle = 'rgba(80,95,120,.2)'
    for (let y = 70; y < H - 30; y += 50) for (let x = 50; x < W; x += 50) c.fillRect(x - 1.5, y - 1.5, 3.5, 3.5)
    if (!tam && !g.esyalar.some(e => e.s === p.s) && !g.cizim[p.s]?.length) {
      yazi(c, 'Bu sayfa senin.', 500, 690, `600 74px ${EL}`, 'rgba(90,75,55,.6)', 'center')
      yazi(c, 'Düzenle’ye dokun; fotoğraf, ses, yazı ekle.', 500, 764, `600 50px ${EL}`, 'rgba(90,75,55,.6)', 'center')
    }
  }
  if (tam) { for (const e of g.esyalar) if (e.s === p.s) await esyaKoy(c, e, 'blob'); cizgiler(c, g.cizim[p.s]) }
}

// ── Instagram hikâyesi: 1080 × 1920
export async function hikaye(p) {
  const t = document.createElement('canvas'); t.width = 1080; t.height = 1920
  const c = t.getContext('2d')
  const g = c.createRadialGradient(480, 700, 100, 540, 960, 1250)
  g.addColorStop(0, '#2c7186'); g.addColorStop(1, '#0d2f40'); c.fillStyle = g; c.fillRect(0, 0, 1080, 1920)
  const o = 0.95, s = document.createElement('canvas'); s.width = W * o; s.height = H * o
  const sc = s.getContext('2d'); sc.scale(o, o); await sayfa(sc, p, true)
  yazi(c, 'İzmir', 540, 170, `600 104px ${SERIF}`, '#f0d58f', 'center')
  yazi(c, p.tip === 'gun' ? fGun.format(D.gunTarih(p.gun)) : 'anı defterim', 540, 238, `600 58px ${EL}`, '#f6ead0', 'center')
  c.save(); c.translate(540, 1000); c.rotate(-0.015); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 50; c.shadowOffsetY = 22
  c.drawImage(s, -s.width / 2, -s.height / 2); c.restore()
  yazi(c, 'izmir kültür haritası · anı defteri', 540, 1812, `500 30px ${SANS}`, 'rgba(246,234,208,.7)', 'center')
  return new Promise((ok, no) => t.toBlob(b => (b ? ok(b) : no(new Error('Görsel hazırlanamadı'))), 'image/jpeg', 0.92))
}
