// Örnek gün: defter boşken her şeyin nasıl göründüğünü göstermek için (resimler ve ses kodla üretilir)
import * as D from './depo.js'

function tuval(w, h, ciz) {
  const t = document.createElement('canvas'); t.width = w; t.height = h
  ciz(t.getContext('2d'), w, h)
  return new Promise(ok => t.toBlob(ok, 'image/jpeg', 0.9))
}
const gecis = (c, h, renkler) => { const g = c.createLinearGradient(0, 0, 0, h); renkler.forEach((r, i) => g.addColorStop(i / (renkler.length - 1), r)); return g }

const konak = () => tuval(900, 1100, (c, w, h) => {
  c.fillStyle = gecis(c, h * 0.72, ['#31507a', '#c0657a', '#f2a65e', '#ffe0a0']); c.fillRect(0, 0, w, h)
  c.fillStyle = '#fff1c4'; c.beginPath(); c.arc(640, 690, 62, 0, 7); c.fill()
  c.fillStyle = '#5b4a6b'; c.beginPath(); c.moveTo(0, 750); c.lineTo(180, 690); c.lineTo(390, 735); c.lineTo(600, 700); c.lineTo(900, 745); c.lineTo(900, 780); c.lineTo(0, 780); c.fill()
  c.fillStyle = gecis(c, h, ['#31507a', '#e79a63', '#7a5a78']); c.fillRect(0, 765, w, 200)
  c.fillStyle = 'rgba(255,236,180,.6)'; for (let i = 0; i < 22; i++) c.fillRect(640 - 70 + (i * 37) % 90 - i, 775 + i * 8, 60 - i, 3)
  c.fillStyle = '#2a2136'; c.fillRect(0, 950, w, 150)
  // saat kulesi silueti
  const x = 300; c.fillRect(x - 100, 910, 200, 50); c.fillRect(x - 78, 800, 156, 115); c.fillRect(x - 50, 560, 100, 250); c.fillRect(x - 60, 548, 120, 16)
  c.fillRect(x - 60, 690, 120, 12); c.fillRect(x - 36, 470, 72, 85); c.beginPath(); c.arc(x, 472, 40, Math.PI, 0); c.fill(); c.fillRect(x - 3, 385, 6, 55)
  for (const k of [-78, 78]) { c.beginPath(); c.arc(x + k, 800, 22, Math.PI, 0); c.fill(); c.fillRect(x + k - 2, 750, 4, 35) }
  c.fillStyle = '#ffe0a0'; c.beginPath(); c.arc(x, 615, 27, 0, 7); c.fill(); c.strokeStyle = '#2a2136'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, 597); c.lineTo(x, 615); c.lineTo(x + 13, 622); c.stroke()
})
const agora = () => tuval(1200, 820, (c, w, h) => {
  c.fillStyle = gecis(c, h, ['#8fc3d6', '#d8e8e4', '#f2e3bd']); c.fillRect(0, 0, w, h)
  c.fillStyle = '#b9a56a'; c.fillRect(0, 610, w, 210); c.fillStyle = '#9aa463'; c.fillRect(0, 600, w, 34)
  for (let i = 0; i < 4; i++) {
    const x = 60 + i * 285
    c.fillStyle = '#d7bd8b'; c.fillRect(x, 240, 270, 400)
    c.fillStyle = '#6f5a45'; c.beginPath(); c.moveTo(x + 48, 640); c.lineTo(x + 48, 420); c.arc(x + 135, 420, 87, Math.PI, 0); c.lineTo(x + 222, 640); c.fill()
    c.strokeStyle = 'rgba(110,80,45,.4)'; c.lineWidth = 3; for (let k = 0; k < 4; k++) c.strokeRect(x + k * 67, 240 + (k % 2) * 8, 67, 48)
  }
  c.fillStyle = '#c4a775'; c.fillRect(40, 205, 1120, 42)
})
function dalga() { // 7 sn deniz sesi
  const hz = 16000, n = hz * 7, b = new DataView(new ArrayBuffer(44 + n * 2))
  const s = (o, t) => [...t].forEach((k, i) => b.setUint8(o + i, k.charCodeAt(0)))
  s(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true)
  b.setUint32(24, hz, true); b.setUint32(28, hz * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, n * 2, true)
  let y = 0
  for (let i = 0; i < n; i++) {
    const t = i / hz, kuvvet = (0.18 + 0.82 * Math.sin(Math.PI * t / 3.5) ** 2) * Math.min(1, t * 3, (7 - t) * 3)
    y += (Math.random() * 2 - 1 - y) * (0.07 + 0.1 * kuvvet)
    b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, y * kuvvet * 1.9)) * 32000, true)
  }
  return new Blob([b.buffer], { type: 'audio/wav' })
}

export async function ornekGun() {
  const t = new Date(); t.setDate(t.getDate() - 1)
  while (D.gunler.has(D.gunId(t))) t.setDate(t.getDate() - 1) // gerçek bir günün üstüne yazma
  const [f1, f2] = [await D.fotoEkle(await konak()), await D.fotoEkle(await agora())]
  const ses = 's-' + D.yeniId()
  await D.dosyaYaz({ id: ses, blob: dalga() })
  const id = D.gunId(t), bas = new Date(t); bas.setHours(20, 0, 0, 0)
  const g = D.gunAc(id), e = (t, s, x, y, d, o, ek) => ({ id: D.yeniId(), t, s, x, y, d, o, ...ek })
  g.baslik = 'Örnek gün: Agora’dan Kordon’a'
  g.duraklar = [
    { id: 'd1', ad: 'İzmir Agorası', lat: 38.4185, lng: 27.1393, saat: '14:10', yer: 'agora' },
    { id: 'd2', ad: 'Konak Meydanı', lat: 38.4189, lng: 27.1287, saat: '16:45' },
    { id: 'd3', ad: 'Kordon', lat: 38.4325, lng: 27.1392, saat: '18:00' },
    { id: 'd4', ad: 'Tiyatro', lat: 38.4292, lng: 27.1452, saat: '20:00' },
  ]
  g.esyalar = [
    e('damga', 0, 790, 1180, -0.2, 1.1, { yer: 'agora', ad: 'İzmir Agorası', tip: 'oren', tarih: id, durak: 'd1' }),
    e('foto', 1, 275, 300, -0.06, 1, { ...f2, not: 'kemerlerin serinliği', durak: 'd1' }),
    e('foto', 1, 735, 385, 0.05, 1.05, { ...f1, not: 'tam 5 dakika sürdü', durak: 'd2' }),
    e('yazi', 1, 350, 770, -0.02, 1, { metin: 'Güneş batarken herkes bir an sustu. Martılar bile. Bir çay daha söyledik.', kagit: 'krem', durak: 'd3' }),
    e('ses', 1, 735, 960, 0.07, 0.95, { dosya: ses, sure: 7, not: 'Kordon’da dalgalar', durak: 'd3' }),
    e('bilet', 1, 400, 1230, -0.04, 1.1, { baslik: 'Örnek Oyun', mekan: 'Örnek Sahne', tur: 'Tiyatro', start: bas.toISOString(), puan: 5, not: 'yine giderim', durak: 'd4' }),
  ]
  // bilete elle çizilmiş kalp
  const p = []
  for (let a = 0; a <= 6.4; a += 0.2) p.push(Math.round(835 + 3.6 * 16 * Math.sin(a) ** 3), Math.round(1245 - 3.6 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))))
  g.cizim = { 1: [{ r: '#b8492c', k: 8, p }] }
  g.ornek = true
  await D.kaydet(g)
  return g
}
