// Anı defteri: sayfalar, düzenleme, ses/foto/yazı/çizim, bilet, damga, paylaşım, yedek
import './defter.css'
import * as D from './depo.js'
import * as C from './ciz.js'
import * as M from './harita.js'
import { ornekGun } from './ornek.js'
import { PLACES } from '../data/places.js'

const P = d => `<path d="${d}"/>`
const IK = {
  foto: '<rect x="3" y="6.5" width="18" height="13" rx="2.5"/><circle cx="12" cy="13" r="3.6"/>' + P('M8 6.5l1.5-2.5h5L16 6.5'),
  ses: '<rect x="9" y="3" width="6" height="11" rx="3"/>' + P('M5.5 11a6.5 6.5 0 0013 0M12 17.5V21'),
  yazi: P('M5 19h14M7 15l8.5-8.5a1.8 1.8 0 012.5 2.5L9.5 17.5 6 18.5z'),
  ciz: P('M4 17c3-9 6-9 7-4s4 4 9-6'),
  durak: P('M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z') + '<circle cx="12" cy="10" r="2.3"/>',
  diger: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  tamam: P('M5 12.5l4.5 4.5L19 7.5'),
  gunler: '<rect x="3.5" y="5" width="17" height="15" rx="2"/>' + P('M3.5 10h17M8 3v4M16 3v4'),
  bugun: P('M12 5v14M5 12h14'),
  oynat: P('M8 5l11 7-11 7z'),
  paylas: P('M12 15V4M8 8l4-4 4 4M5 13v6h14v-6'),
  sil: P('M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7'),
  one: '<rect x="8" y="8" width="11" height="11" rx="1.5"/>' + P('M15 5H6a1 1 0 00-1 1v9'),
  sayfa: P('M5 12h13M13 7l5 5-5 5'),
  geri: P('M9 7L4.5 11.5 9 16M5 11.5h9a5 5 0 010 10h-2'),
}
const ik = k => `<svg viewBox="0 0 24 24">${IK[k]}</svg>`
const dugme = (k, ad, cls = '', is = k) => `<button data-b="${is}" class="${cls}">${ik(k)}<span>${ad}</span></button>`
const fUzun = new Intl.DateTimeFormat('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const fAy = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' })
const saatYaz = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
const sinir = (v, a, b) => Math.min(b, Math.max(a, v))
const KULE = '<svg class="kule" viewBox="0 0 100 190" aria-hidden="true"><path d="M50 4v16M44 34q6-14 6-14t6 14M40 34h20v22H40zM36 56h28v6H36zM38 62h24v54H38zM34 116h32v6H34zM28 122h44v40H28zM20 162h60v10H20zM12 172h76v10H12zM28 122q-4-12-8 0v40M72 122q4-12 8 0v40M42 162v-18q8-14 16 0v18M46 56V44q4-6 8 0v12"/><circle cx="50" cy="84" r="9"/><path d="M50 78v6l4 2"/></svg>'

let O, esc, R
let kok, sahneEl, altEl, seciliEl, flip = null, kitap = null
let sayfalar = [], pw = 0, tekli = false
let duzen = false, cizimModu = false, kalem = '#2b3a4d', secili = null
let ad = '', biletler = new Set(), sonrakiBilet = new Set()

const uyar = err => { console.error(err); O.toast(err?.name === 'QuotaExceededError' ? 'Telefonda yer kalmadı; kaydedilemedi.' : err?.message || 'Bir şey ters gitti.') }
const kaydet = g => D.kaydet(g).catch(uyar)

// ─────────────────────────── pencere
let pen, penTemizle
function pencere(html, act, temizle) {
  kapatPencere(true)
  penTemizle = temizle
  pen.innerHTML = `<div class="sheet__box pen" role="dialog" aria-modal="true">${html}<button class="sheet__x" data-act="kapat" aria-label="Kapat">×</button></div>`
  pen.hidden = false
  requestAnimationFrame(() => pen.classList.add('is-open'))
  pen.onclick = async ev => {
    if (ev.target === pen) return kapatPencere()
    const b = ev.target.closest('[data-act]'); if (!b) return
    if (b.dataset.act === 'kapat') return kapatPencere()
    try { await act?.(b.dataset.act, b, pen) } catch (err) { uyar(err) }
  }
}
function kapatPencere(hemen) {
  const t = penTemizle; penTemizle = null; t?.()
  pen.onclick = null; pen.classList.remove('is-open')
  if (hemen) { pen.hidden = true; pen.innerHTML = ''; return }
  setTimeout(() => { if (!pen.classList.contains('is-open')) { pen.hidden = true; pen.innerHTML = '' } }, 200)
}
const onay = (baslik, metin, dugmeAd, fn) => pencere(
  `<h2>${esc(baslik)}</h2><p class="muted">${esc(metin)}</p><button class="btn btn--main btn--wide tehlike" data-act="evet">${esc(dugmeAd)}</button><button class="btn btn--wide" data-act="kapat">Vazgeç</button>`,
  async a => { if (a === 'evet') { kapatPencere(); await fn() } })

// ─────────────────────────── kitap
function kazanilanlar() {
  const m = new Map()
  for (const g of D.sirali()) for (const e of g.esyalar) if (e.t === 'damga' && !m.has(e.yer)) m.set(e.yer, g.id)
  return m
}
function sayfalariKur() {
  sayfalar = [{ tip: 'kapak' }, { tip: 'sahip' }, { tip: 'icindekiler' }]
  const gs = D.sirali()
  for (const g of gs) for (let s = 0; s <= g.sayfa; s++) sayfalar.push({ tip: 'gun', gun: g.id, s })
  const toplam = PLACES.length
  for (const [tip, alt] of [['muze', 'Müzeler: oradayken “Buradayım”a dokun'], ['oren', 'Ören yerleri']]) {
    sayfalar.push({ tip: 'damga', yerler: PLACES.filter(p => p.type === tip), toplam, alt })
  }
  const yillar = [...new Set(gs.filter(D.doluMu).map(g => g.id.slice(0, 4)))]
  for (const yil of yillar.length ? yillar : [D.gunId().slice(0, 4)]) sayfalar.push({ tip: 'ozet', yil, no: 0 }, { tip: 'ozet', yil, no: 1 })
  sayfalar.push({ tip: 'arka' })
}
const anahtar = p => p && [p.tip, p.gun, p.s, p.yil, p.no, p.yerler?.[0].id].join('|')

function ozelSayfa(p) {
  if (p.tip === 'kapak') return `<span class="mentese"></span><span class="kose tr"></span><span class="kose br"></span><span class="lastik"></span>${KULE}<h1>Anı Defteri</h1><p>${ad ? esc(ad) : 'İzmir'}</p><em>Açmak için dokun</em>`
  if (p.tip === 'arka') return `<span class="mentese"></span><span class="kose tl"></span><span class="kose bl"></span>${KULE}<p>İzmir Kültür Haritası</p>`
  if (p.tip === 'sahip') {
    const n = D.sirali().filter(D.doluMu).length
    return `<div class="ic ic--sahip">${KULE}<p class="el">Bu defterin sahibi</p><button class="ad" data-is="ad">${ad ? esc(ad) : 'adını yaz'}</button><p class="el kucuk">${n ? `${n} gün, ${kazanilanlar().size} damga` : 'İlk sayfa seni bekliyor'}</p></div>`
  }
  const gs = D.sirali().reverse(), bek = bekleyenBiletler().length
  return `<div class="ic"><h2>İçindekiler</h2>
    ${bek ? `<button class="bekleyen" data-is="bilet">${bek} bilet deftere yapışmayı bekliyor</button>` : ''}
    <ol>${gs.slice(0, bek ? 8 : 9).map(g => `<li><button data-is="git" data-gun="${g.id}"><small>${esc(new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' }).format(D.gunTarih(g.id)))}</small><span>${esc(g.baslik || g.duraklar[0]?.ad || 'Adsız gün')}</span></button></li>`).join('')}</ol>
    ${gs.length ? '' : '<p class="el">Henüz bir anı yok.</p><button class="ic__btn" data-is="bugun">Bugünü yazmaya başla</button><button class="ic__btn ic__btn--bos" data-is="ornek">Örnek güne bak</button>'}
    ${gs.length > 8 ? '<button class="ic__btn ic__btn--bos" data-is="gunler">Bütün günler</button>' : ''}</div>`
}

function kitapKur(hedef) {
  const eski = hedef ?? anahtar(sayfalar[simdiki()])
  if (flip) { flip.destroy(); flip = null }
  secili = null
  sayfalariKur()
  tekli = innerWidth < 760 || (innerWidth < 1000 && innerHeight > innerWidth * 1.15)
  const oran = C.W / C.H
  pw = Math.floor(sinir(Math.min(tekli ? innerWidth - 20 : (innerWidth - 130) / 2, (innerHeight - 56 - 92) * oran), 150, 620))
  const ph = Math.floor(pw / oran)
  kok.style.setProperty('--pw', pw + 'px'); kok.style.setProperty('--ph', ph + 'px')
  kok.classList.toggle('tekli', tekli)
  sahneEl.innerHTML = '<div class="kitap"></div>'
  kitap = sahneEl.firstChild
  kitap.innerHTML = sayfalar.map((p, i) => {
    const kapak = p.tip === 'kapak' || p.tip === 'arka', cizili = ['gun', 'damga', 'ozet'].includes(p.tip)
    return `<div class="pf" data-i="${i}" data-density="${kapak ? 'hard' : 'soft'}"><div class="sy ${kapak ? 'kapak' : 'kagit'}">${cizili ? '<div class="zemin"></div><div class="esyalar"></div><div class="cizim"></div>' : ozelSayfa(p)}</div></div>`
  }).join('')
  kitap.querySelectorAll('.pf').forEach(el => {
    // sayfa çevirme kütüphanesi sayfayı kopyalıyor; tuvallerin içi de kopyalansın
    el.cloneNode = derin => {
      const k = Node.prototype.cloneNode.call(el, derin), a = el.querySelectorAll('canvas')
      k.querySelectorAll('canvas').forEach((t, i) => { if (a[i].width && a[i].height) t.getContext('2d').drawImage(a[i], 0, 0) })
      return k
    }
  })
  const bas = Math.max(0, sayfalar.findIndex(p => anahtar(p) === eski))
  flip = new window.St.PageFlip(kitap, {
    width: pw, height: ph, size: 'fixed', showCover: true, usePortrait: true, drawShadow: true, maxShadowOpacity: 0.5,
    flippingTime: 800, mobileScrollSupport: false, startPage: bas, swipeDistance: 25, disableFlipByClick: true, showPageCorners: !duzen,
  })
  flip.loadFromHTML(kitap.querySelectorAll('.pf'))
  flip.on('flip', guncelle) // yüklemeden sonra: yoksa kurulurken kapaktaymış gibi haber veriyor
  guncelle()
}
const simdiki = () => (flip ? flip.getCurrentPageIndex() : 0)
const yatay = () => flip?.getOrientation() === 'landscape'
function gorunen() { // ekrandaki sayfa numaraları
  const i = simdiki()
  if (!yatay() || i === 0 || i >= sayfalar.length - 1) return [i]
  const sol = i % 2 ? i : i - 1
  return [sol, sol + 1]
}
const aktifGun = () => D.gunler.get(gorunen().map(i => sayfalar[i]).find(p => p?.tip === 'gun')?.gun)
// yeni eşyanın gideceği sayfa: görünen anı sayfası, yoksa günün ilk anı sayfası
function hedefSayfa(g) { return gorunen().map(i => sayfalar[i]).filter(p => p.gun === g.id && p.s > 0).pop()?.s || 1 }

function git(i) {
  if (i < 0 || gorunen().includes(i) || flip.getState() !== 'read') return
  for (let k = i - 2; k <= i + 2; k++) sayfaCiz(k)
  flip.flip(i, 'bottom')
}
const gunIdx = (id, s = 0) => sayfalar.findIndex(p => p.gun === id && p.s === s)

function guncelle() {
  if (!flip) return
  const i = simdiki(), son = sayfalar.length - 1
  kitap.style.transform = yatay() ? `translateX(${i === 0 ? -pw / 2 : i >= son ? pw / 2 : 0}px)` : ''
  kok.querySelector('[data-b="once"]').disabled = i === 0
  kok.querySelector('[data-b="sonra"]').disabled = gorunen().includes(son)
  kitap.querySelectorAll('.pf').forEach(el => {
    const k = +el.dataset.i
    if (Math.abs(k - i) <= 4) sayfaCiz(k)
    else if (el.cizildi) { el.cizildi = false; el.surum = (el.surum || 0) + 1; el.querySelectorAll('canvas').forEach(c => { c.width = 0; c.remove() }) } // belleği boşalt
  })
  if (duzen && !aktifGun()) duzenle(false)
  else altCiz()
}

// ─────────────────────────── sayfa çizimi
const pfEl = i => kitap?.querySelector(`.pf[data-i="${i}"]`)
const cozunur = () => Math.min(2, devicePixelRatio || 1) * pw / C.W
async function sayfaCiz(i, zorla) {
  const p = sayfalar[i], el = pfEl(i)
  if (!el || !['gun', 'damga', 'ozet'].includes(p.tip) || (el.cizildi && !zorla)) return
  el.cizildi = true
  const surum = el.surum = (el.surum || 0) + 1
  if (p.tip === 'damga') p.kazanilan = kazanilanlar()
  const t = document.createElement('canvas'), o = cozunur()
  t.width = Math.round(C.W * o); t.height = Math.round(C.H * o)
  const c = t.getContext('2d'); c.scale(o, o)
  try {
    await C.sayfa(c, p)
    const g = D.gunler.get(p.gun)
    const es = g ? await Promise.all(g.esyalar.filter(e => e.s === p.s).map(esyaEl)) : []
    if (el.surum !== surum) return
    el.querySelector('.zemin').replaceChildren(t)
    el.querySelector('.esyalar').replaceChildren(...es)
    cizimCiz(el, p)
    if (g && p.s === 0) M.haritaHazirla(g, () => sayfaCiz(gunIdx(g.id), true))
  } catch (err) { el.cizildi = false; console.error(err) }
}
const tazele = (g, s) => sayfaCiz(gunIdx(g.id, s), true)
function cizimCiz(el, p) {
  const liste = D.gunler.get(p.gun)?.cizim[p.s], kap = el.querySelector('.cizim')
  if (!liste?.length) return kap.replaceChildren()
  const o = cozunur()
  let t = kap.firstChild
  if (!t) { t = document.createElement('canvas'); t.width = Math.round(C.W * o); t.height = Math.round(C.H * o); kap.append(t) }
  const c = t.getContext('2d')
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, t.width, t.height); c.scale(o, o)
  C.cizgiler(c, liste)
}
async function esyaEl(e) {
  const el = document.createElement('div'), [w] = C.olcu(e)
  el.className = 'esya'; el.dataset.e = e.id; el.dataset.t = e.t
  el.setAttribute('role', 'img'); el.setAttribute('aria-label', C.etiket(e))
  el.append(await C.esyaTuval(e, cozunur() * e.o))
  if (e.t === 'ses') el.insertAdjacentHTML('beforeend', '<i class="makara"></i><i class="makara sag"></i>')
  el.insertAdjacentHTML('beforeend', '<b class="tutamac"></b>')
  el.style.setProperty('--w', (w + 2 * C.PAY) / C.W)
  if (calan?.id === e.id) el.classList.add('caliyor')
  if (secili === e.id) el.classList.add('secili')
  yerlestir(el, e)
  return el
}
function yerlestir(el, e) {
  el.style.left = e.x / C.W * 100 + '%'; el.style.top = e.y / C.H * 100 + '%'
  el.style.setProperty('--o', e.o)
  el.style.transform = `translate(-50%,-50%) rotate(${e.d}rad)`
}
// boş yer bul: var olanlarla en az çakışan nokta
function yerBul(g, s, e) {
  const [w, h] = C.olcu(e).map(v => v * e.o)
  const kutular = g.esyalar.filter(x => x.s === s && x !== e).map(x => { const [a, b] = C.olcu(x); return [x.x, x.y, a * x.o, b * x.o] })
  let en = [Infinity]
  const ust = s === 0 ? 960 : 60
  for (let y = ust + h / 2; y <= Math.max(ust + h / 2, C.H - 50 - h / 2); y += 45) {
    for (let x = 45 + w / 2; x <= Math.max(45 + w / 2, C.W - 45 - w / 2); x += 45) {
      const ceza = kutular.reduce((t, k) => t + Math.max(0, (w + k[2]) / 2 - Math.abs(x - k[0])) * Math.max(0, (h + k[3]) / 2 - Math.abs(y - k[1])), 0)
        + y * 2 + (s === 0 ? (C.W - x) * 60 : 0)
      if (ceza < en[0]) en = [ceza, x, y]
    }
  }
  e.x = en[1]; e.y = en[2]
}
function esyaYap(g, t, ek, s = hedefSayfa(g)) {
  const e = { id: D.yeniId(), t, s, o: 1, d: (Math.random() - 0.5) * 0.14, durak: g.duraklar.at(-1)?.id, ...ek }
  yerBul(g, s, e)
  g.esyalar.push(e)
  return e
}

// ─────────────────────────── alt çubuk
function altCiz() {
  const g = aktifGun()
  kok.classList.toggle('duzen', duzen); kok.classList.toggle('cizimde', cizimModu)
  if (cizimModu) {
    altEl.innerHTML = ['#2b3a4d', '#b8492c', '#2f7d92', '#c08a1e'].map(r => `<button data-kalem="${r}" class="kalem${r === kalem ? ' is-on' : ''}" style="--r:${r}" aria-label="Kalem rengi"></button>`).join('') + dugme('geri', 'Geri al') + dugme('tamam', 'Bitti', 'ana', 'cizBitti')
  } else if (duzen) {
    altEl.innerHTML = dugme('foto', 'Foto') + dugme('ses', 'Ses') + dugme('yazi', 'Yazı') + dugme('ciz', 'Çiz') + dugme('durak', 'Durak') + dugme('diger', 'Diğer') + dugme('tamam', 'Bitti', 'ana')
  } else {
    altEl.innerHTML = dugme('gunler', 'Günler') + (g ? dugme('yazi', 'Düzenle', 'ana', 'duzenle') : dugme('bugun', 'Bugün', 'ana')) + dugme('oynat', 'Oynat') + dugme('paylas', 'Paylaş')
    altEl.querySelector('[data-b="oynat"]').disabled = !g || !(g.esyalar.length || g.duraklar.length)
    altEl.querySelector('[data-b="paylas"]').disabled = !gorunen().some(i => paylasilir(sayfalar[i]))
  }
  seciliCiz()
}
function seciliBul() { const g = aktifGun(); return [g, g?.esyalar.find(e => e.id === secili)] }
function seciliCiz() {
  kitap?.querySelectorAll('.esya').forEach(el => el.classList.toggle('secili', duzen && el.dataset.e === secili))
  const [g, e] = seciliBul()
  seciliEl.hidden = !duzen || cizimModu || !e
  if (seciliEl.hidden) return
  seciliEl.innerHTML = (e.t === 'damga' ? '' : dugme('yazi', e.t === 'yazi' ? 'Yaz' : 'Not')) + dugme('one', 'Öne al') + (g.sayfa > 0 ? dugme('sayfa', 'Sayfa') : '') + dugme('sil', 'Sil')
}
function duzenle(ac) {
  duzen = ac; cizimModu = false; secili = null
  if (flip) flip.getSettings().showPageCorners = !ac
  altCiz()
}

// ─────────────────────────── açma, kapama, tuşlar
let sfP
const sfYukle = () => (sfP ||= new Promise((ok, no) => {
  const s = document.createElement('script')
  s.src = import.meta.env.BASE_URL + 'defter/page-flip.js'
  s.onload = ok; s.onerror = () => { sfP = null; s.remove(); no(new Error('Defter yüklenemedi; bağlantını kontrol et.')) }
  document.head.append(s)
}))
export async function ac(gun, s = 0) {
  try { await Promise.all([hazir, sfYukle(), C.fontlar()]) } catch (err) { return uyar(err) }
  kok.hidden = false
  document.body.classList.add('defter-acik')
  if (gun && !D.gunler.has(gun)) gun = null
  kitapKur(gun ? anahtar({ tip: 'gun', gun, s }) : undefined)
}
export function kapat() {
  sesDur(); duzenle(false); kapatPencere()
  kok.hidden = true
  document.body.classList.remove('defter-acik')
  if (M.aniAcik()) aniHaritasi(true)
}
async function gunuYaz(id) {
  const yeni = !D.gunler.has(id), g = D.gunAc(id)
  if (yeni) { await kaydet(g); kitapKur() }
  git(gunIdx(id, tekli ? (yeni ? 0 : 1) : 0))
  return g
}

function tik(ev) {
  const b = ev.target.closest('[data-b],[data-kalem]'); if (!b || b.disabled) return
  // tarayıcı, çizgiden hemen sonraki dokunuşta click göndermiyor: bu düğmeler parmak değince çalışır (klavyede click, detail 0)
  const aninda = b.dataset.kalem || b.dataset.b === 'geri'
  if (ev.type === 'pointerdown' ? !aninda : aninda && ev.detail) return
  if (b.dataset.kalem) { kalem = b.dataset.kalem; return altCiz() }
  const g = aktifGun(), is = b.dataset.b
  if (b.parentElement === seciliEl) return seciliIs(is)
  const isler = {
    kapat, ayar: ayarlar, gunler: gunlerPenceresi,
    once: () => flip.flipPrev(), sonra: () => flip.flipNext(),
    bugun: () => gunuYaz(D.gunId()), duzenle: () => duzenle(true), tamam: () => duzenle(false),
    oynat: () => gunuOynat(g), paylas: paylasPenceresi,
    foto: () => kok.querySelector('#dFoto').click(), ses: () => sesPenceresi(g), yazi: () => yaziPenceresi(g),
    ciz: () => { cizimModu = true; secili = null; altCiz() }, cizBitti: () => { cizimModu = false; altCiz() },
    geri: () => cizimGeri(g), durak: () => durakPenceresi(g), diger: () => digerPenceresi(g),
  }
  Promise.resolve(isler[is]?.()).catch(uyar)
}
async function kitapIs(b) { // kitabın içindeki düğmeler
  const is = b.dataset.is
  if (is === 'ad') return adPenceresi()
  if (is === 'git') return git(gunIdx(b.dataset.gun))
  if (is === 'gunler') return gunlerPenceresi()
  if (is === 'bilet') { sonrakiBilet.clear(); return biletSor() }
  if (is === 'bugun') return gunuYaz(D.gunId())
  if (is === 'ornek') { const g = await ornekGun(); kitapKur(); git(gunIdx(g.id)) }
}

// ─────────────────────────── dokunma: okurken aç/çal, düzenlerken taşı/döndür/büyüt
const sayfaNokta = (ev, el) => { const r = el.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * C.W, (ev.clientY - r.top) / r.height * C.H] }
function dokunmaKur() {
  // düzenlerken sayfa parmakla dönmesin
  for (const t of ['mousedown', 'touchstart']) sahneEl.addEventListener(t, e => { if (duzen) e.stopPropagation() }, { capture: true, passive: true })
  let bas = null, tut = null, cizgi = null
  const parmak = new Map()
  sahneEl.addEventListener('pointerdown', ev => {
    if (ev.button) return
    const pf = ev.target.closest('.pf')
    bas = { x: ev.clientX, y: ev.clientY, t: Date.now(), el: ev.target, pf }
    const p = pf && sayfalar[+pf.dataset.i], g = aktifGun()
    if (!duzen || !g || p?.gun !== g.id) return
    if (cizimModu) {
      if (cizgi) return
      const [x, y] = sayfaNokta(ev, pf)
      cizgi = { id: ev.pointerId, pf, p, g, s: { r: kalem, k: 7, p: [Math.round(x), Math.round(y)] } }
      ;(g.cizim[p.s] ||= []).push(cizgi.s)
      cizimCiz(pf, p)
      return
    }
    const el = ev.target.closest('.esya')
    if (!tut) {
      if (!el) return
      const e = g.esyalar.find(x => x.id === el.dataset.e); if (!e) return
      secili = e.id; seciliCiz()
      tut = { e, el, g, pf, kol: ev.target.classList.contains('tutamac'), oynadi: false }
    }
    parmak.set(ev.pointerId, [ev.clientX, ev.clientY])
    tutBasla()
  })
  function tutBasla() {
    const { e, pf } = tut, r = pf.getBoundingClientRect(), n = [...parmak.values()]
    tut.ilk = { x: e.x, y: e.y, o: e.o, d: e.d }
    tut.olcek = C.W / r.width
    if (tut.kol && n.length === 1) n.unshift([r.left + e.x / tut.olcek, r.top + e.y / tut.olcek])
    tut.n = n
  }
  const aci = ([a, b]) => Math.atan2(b[1] - a[1], b[0] - a[0]), boy = ([a, b]) => Math.max(8, Math.hypot(b[0] - a[0], b[1] - a[1]))
  addEventListener('pointermove', ev => {
    if (cizgi?.id === ev.pointerId) {
      const [x, y] = sayfaNokta(ev, cizgi.pf).map(Math.round), p = cizgi.s.p
      if (Math.hypot(x - p.at(-2), y - p.at(-1)) > 5) { p.push(x, y); cizimCiz(cizgi.pf, cizgi.p) }
      return
    }
    if (!tut || !parmak.has(ev.pointerId)) return
    parmak.set(ev.pointerId, [ev.clientX, ev.clientY])
    const { e, ilk, n, olcek } = tut, s = [...parmak.values()]
    if (s.length === 1 && !tut.kol && !tut.oynadi && Math.hypot(s[0][0] - n[0][0], s[0][1] - n[0][1]) < 5) return
    tut.oynadi = true
    if (n.length > 1) {
      const y = tut.kol ? [n[0], s[0]] : s
      e.o = sinir(ilk.o * boy(y) / boy(n), 0.45, 2); e.d = ilk.d + aci(y) - aci(n)
      if (!tut.kol) { e.x = ilk.x + ((y[0][0] + y[1][0]) - (n[0][0] + n[1][0])) / 2 * olcek; e.y = ilk.y + ((y[0][1] + y[1][1]) - (n[0][1] + n[1][1])) / 2 * olcek }
    } else { e.x = ilk.x + (s[0][0] - n[0][0]) * olcek; e.y = ilk.y + (s[0][1] - n[0][1]) * olcek }
    if (Math.abs(e.d % (Math.PI / 2)) < 0.03) e.d = Math.round(e.d / (Math.PI / 2)) * Math.PI / 2 // düz konuma yapış
    yerlestir(tut.el, e)
  })
  const birak = ev => {
    if (cizgi?.id === ev.pointerId) { kaydet(cizgi.g); if (cizgi.g.cizim[cizgi.p.s].length === 1) tazele(cizgi.g, cizgi.p.s); cizgi = null; bas = null; return }
    if (tut && parmak.delete(ev.pointerId)) {
      if (parmak.size) return tutBasla()
      const { e, g, oynadi } = tut
      tut = null
      if (!oynadi) return
      bas = null
      // yan sayfaya taşındıysa o sayfaya geçir
      const eski = e.s, yon = e.x > C.W ? 1 : e.x < 0 ? -1 : 0
      if (yon && gorunen().some(i => sayfalar[i].gun === g.id && sayfalar[i].s === e.s + yon)) { e.s += yon; e.x -= yon * C.W }
      e.x = sinir(e.x, 40, C.W - 40); e.y = sinir(e.y, 40, C.H - 40)
      kaydet(g); tazele(g, e.s); if (eski !== e.s) tazele(g, eski)
      return
    }
    if (!bas || ev.type === 'pointercancel') { bas = null; return }
    const { x, y, t, el, pf } = bas; bas = null
    if (Math.hypot(ev.clientX - x, ev.clientY - y) > 9 || Date.now() - t > 600) return
    if (pf) dokun(ev, el, pf)
  }
  addEventListener('pointerup', birak); addEventListener('pointercancel', birak)
}
function dokun(ev, el, pf) {
  const i = +pf.dataset.i, p = sayfalar[i]
  if (el.closest('[data-is]')) return // düğmeler click ile çalışır
  if (p.tip === 'kapak') return flip.getState() === 'read' && simdiki() === 0 && flip.flipNext()
  const g = D.gunler.get(p.gun); if (!g) return
  const e = g.esyalar.find(x => x.id === el.closest('.esya')?.dataset.e), [x, y] = sayfaNokta(ev, pf)
  const h = C.HARITA, haritada = p.s === 0 && y > h.y && y < h.y + h.h, baslikta = p.s === 0 && y < h.y - 20
  if (duzen) {
    if (e || x < 0) return
    if (secili) { secili = null; return seciliCiz() }
    if (baslikta) baslikPenceresi(g); else if (haritada) durakPenceresi(g)
    return
  }
  if (e?.t === 'ses') return sesCal(e)
  if (e?.t === 'foto') return fotoBuyut(e)
  if (!e && haritada && g.duraklar.length) gunuOynat(g)
}

// ─────────────────────────── seçili eşya
async function seciliIs(is) {
  const [g, e] = seciliBul(); if (!e) return
  if (is === 'one') { g.esyalar = [...g.esyalar.filter(x => x !== e), e]; kaydet(g); tazele(g, e.s) }
  if (is === 'sayfa') {
    const eski = e.s; e.s = (e.s + 1) % (g.sayfa + 1)
    yerBul(g, e.s, e); await kaydet(g); tazele(g, eski); tazele(g, e.s)
    const i = gunIdx(g.id, e.s); if (!gorunen().includes(i)) git(i)
  }
  if (is === 'sil') onay('Bu silinsin mi?', C.etiket(e), 'Sil', async () => {
    g.esyalar = g.esyalar.filter(x => x !== e); secili = null
    await kaydet(g); if (e.dosya) await D.dosyaSil(e.dosya)
    tazele(g, e.s); seciliCiz()
  })
  if (is === 'yazi') (e.t === 'yazi' ? yaziPenceresi : notPenceresi)(g, e)
}
const durakSec = (g, e) => g.duraklar.length ? `<p class="label">Hangi durakta?</p><select id="pDurak">${g.duraklar.map(d => `<option value="${esc(d.id)}" ${d.id === e.durak ? 'selected' : ''}>${esc(d.ad)}</option>`).join('')}</select>` : ''
const durakOku = e => { const v = pen.querySelector('#pDurak')?.value; if (v) e.durak = v }
const yildizlar = n => `<div class="yildizlar" role="group" aria-label="Puan">${[1, 2, 3, 4, 5].map(i => `<button data-act="y${i}" class="${i <= n ? 'is-on' : ''}" aria-label="${i} yıldız">★</button>`).join('')}</div>`
const yildizBoya = n => pen.querySelectorAll('.yildizlar button').forEach((b, i) => b.classList.toggle('is-on', i < n))

function notPenceresi(g, e) {
  let puan = e.puan || 0
  pencere(`<h2>${esc({ foto: 'Fotoğrafın altına', ses: 'Kasetin adı', bilet: e.baslik }[e.t])}</h2>${e.t === 'bilet' ? yildizlar(puan) : ''}
    <input id="pNot" class="alan" maxlength="40" value="${esc(e.not || '')}" placeholder="Kısa bir not" />${durakSec(g, e)}<button class="btn btn--main btn--wide" data-act="tamam">Kaydet</button>`,
  async a => {
    if (a[0] === 'y') { puan = +a[1]; return yildizBoya(puan) }
    e.not = pen.querySelector('#pNot').value.trim(); durakOku(e); if (e.t === 'bilet') e.puan = puan
    await kaydet(g); tazele(g, e.s); kapatPencere()
  })
}
function yaziPenceresi(g, e) {
  let k = e?.kagit || 'krem'
  const s = e ? e.s : hedefSayfa(g)
  pencere(`<h2>O günden…</h2><textarea id="pMetin" class="alan el" rows="6" maxlength="700" placeholder="Ne oldu, ne hissettin, kim vardı?">${esc(e?.metin || '')}</textarea>
    <div class="kagitlar">${[['krem', 'Krem'], ['sari', 'Sarı'], ['mavi', 'Mavi'], ['yok', 'Kâğıtsız']].map(([i, a]) => `<button data-act="k-${i}" class="opt${i === k ? ' is-on' : ''}">${a}</button>`).join('')}</div>
    ${durakSec(g, e || { durak: g.duraklar.at(-1)?.id })}<button class="btn btn--main btn--wide" data-act="tamam">Sayfaya yapıştır</button>`,
  async (a, b) => {
    if (a.startsWith('k-')) { k = a.slice(2); return pen.querySelectorAll('.kagitlar button').forEach(x => x.classList.toggle('is-on', x === b)) }
    const metin = pen.querySelector('#pMetin').value.trim()
    if (!metin) return O.toast('Önce bir şeyler yaz.')
    if (e) Object.assign(e, { metin, kagit: k })
    else {
      e = { metin, kagit: k }
      const boy = C.olcu({ t: 'yazi', metin })[1]
      e = esyaYap(g, 'yazi', { ...e, o: boy > 1300 ? Math.max(0.5, 1300 / boy) : 1 }, s)
    }
    durakOku(e); await kaydet(g); kapatPencere(); await tazele(g, s); goster(g, s)
  })
  pen.querySelector('#pMetin').focus()
}
const goster = (g, s) => { const i = gunIdx(g.id, s); if (!gorunen().includes(i)) git(i) }

// ─────────────────────────── foto
async function fotolarEkle(dosyalar) {
  const g = aktifGun(); if (!g || !dosyalar.length) return
  const s = hedefSayfa(g)
  let n = 0
  O.toast('Fotoğraflar yapıştırılıyor…')
  for (const f of dosyalar) {
    try { esyaYap(g, 'foto', await D.fotoEkle(f), s); n++ } catch (err) { console.error(err) }
  }
  if (n) { await kaydet(g); await tazele(g, s); goster(g, s) }
  O.toast(n === dosyalar.length ? `${n} fotoğraf eklendi` : `${n} fotoğraf eklendi, ${dosyalar.length - n} tanesi açılamadı`)
}
async function fotoBuyut(e) {
  const d = await D.dosya(e.dosya); if (!d) return
  const url = URL.createObjectURL(d.blob)
  pencere(`<img class="buyuk" src="${url}" alt="${esc(e.not || 'Fotoğraf')}" />${e.not ? `<p class="el buyuk-not">${esc(e.not)}</p>` : ''}`, null, () => URL.revokeObjectURL(url))
  pen.firstChild.classList.add('pen--foto')
}

// ─────────────────────────── ses
let calan = null
function sesDur() {
  if (!calan) return
  calan.a.pause(); URL.revokeObjectURL(calan.url); calan = null
  kitap?.querySelectorAll('.caliyor').forEach(x => x.classList.remove('caliyor'))
}
function sesCal(e) {
  const ayni = calan?.id === e.id
  sesDur(); if (ayni) return
  const a = new Audio(), bu = calan = { id: e.id, a, url: '' }
  D.dosya(e.dosya).then(d => {
    if (calan !== bu) return
    if (!d) throw new Error('Ses dosyası bulunamadı.')
    a.src = bu.url = URL.createObjectURL(d.blob)
    a.onended = () => { if (calan === bu) sesDur() }
    kitap.querySelectorAll(`[data-e="${e.id}"]`).forEach(x => x.classList.add('caliyor'))
    return a.play()
  }).catch(err => { if (calan === bu) { sesDur(); console.error(err); O.toast('Ses çalınamadı.') } })
}
function sesPenceresi(g) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return O.toast('Bu tarayıcı ses kaydını desteklemiyor.')
  const s = hedefSayfa(g), EN_COK = 180
  let kayit, akis, ctx, zaman, t0, iptal = false, basliyor = false
  const temizle = () => { iptal = true; clearInterval(zaman); if (kayit?.state === 'recording') kayit.stop(); akis?.getTracks().forEach(t => t.stop()); ctx?.close().catch(() => {}) }
  pencere(`<h2>O anın sesi</h2><p class="muted">Dalgalar, alkış, bir şarkı ya da kendi sesin. En çok 3 dakika.</p>
    <div class="kayit"><button class="kayit__btn" data-act="kayit" aria-label="Kaydı başlat ya da bitir"><i></i></button><b id="pSure">0:00</b></div>
    <input id="pNot" class="alan" maxlength="40" placeholder="Kasetin adı (isteğe bağlı)" />`,
  async a => {
    if (a !== 'kayit' || basliyor) return
    if (kayit?.state === 'recording') return kayit.stop()
    basliyor = true
    sesDur()
    try { akis = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } }) } catch (err) {
      basliyor = false
      return O.toast(err.name === 'NotAllowedError' ? 'Mikrofon izni verilmedi. Tarayıcı ayarlarından açabilirsin.' : 'Mikrofona ulaşılamadı.')
    }
    if (iptal) return akis.getTracks().forEach(t => t.stop())
    const tur = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t))
    kayit = new MediaRecorder(akis, tur ? { mimeType: tur, audioBitsPerSecond: 96000 } : {})
    const parca = []
    kayit.ondataavailable = x => x.data.size && parca.push(x.data)
    kayit.onstop = async () => {
      if (iptal) return
      const sure = Math.max(1, (Date.now() - t0) / 1000), not = pen.querySelector('#pNot')?.value.trim() || ''
      try {
        const dosya = 's-' + D.yeniId()
        await D.dosyaYaz({ id: dosya, blob: new Blob(parca, { type: kayit.mimeType }) })
        esyaYap(g, 'ses', { dosya, sure, not }, s)
        await kaydet(g); kapatPencere(); await tazele(g, s); goster(g, s)
      } catch (err) { uyar(err) }
    }
    kayit.start(); t0 = Date.now(); basliyor = false
    const btn = pen.querySelector('.kayit__btn'); btn.classList.add('is-on')
    let olc = null
    try { ctx = new AudioContext(); olc = ctx.createAnalyser(); olc.fftSize = 256; ctx.createMediaStreamSource(akis).connect(olc) } catch { /* ses göstergesi olmadan devam */ }
    const veri = new Uint8Array(256)
    zaman = setInterval(() => {
      const sn = Math.floor((Date.now() - t0) / 1000), el = pen.querySelector('#pSure')
      if (el) el.textContent = `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, '0')}`
      if (olc) { olc.getByteTimeDomainData(veri); btn.style.setProperty('--g', Math.max(...veri.map(v => Math.abs(v - 128))) / 128) }
      if (sn >= EN_COK && kayit.state === 'recording') kayit.stop()
    }, 100)
  }, temizle)
}

// ─────────────────────────── çizim
function cizimGeri(g) {
  for (const i of gorunen().reverse()) {
    const p = sayfalar[i]
    if (p.gun === g.id && g.cizim[p.s]?.length) { g.cizim[p.s].pop(); cizimCiz(pfEl(i), p); return kaydet(g) }
  }
}

// ─────────────────────────── duraklar, konum, damga
function durakEkle(g, d) {
  const var_ = g.duraklar.find(x => D.metre(x, d) < 60 && x.ad === d.ad)
  if (var_) return var_
  d = { id: D.yeniId(), saat: '', ...d }
  const i = d.saat ? g.duraklar.findIndex(x => x.saat && x.saat > d.saat) : -1
  g.duraklar.splice(i < 0 ? g.duraklar.length : i, 0, d)
  return d
}
const simdiSaat = g => (g.id === D.gunId() ? saatYaz() : '')
const konum = () => new Promise((ok, no) => {
  if (!navigator.geolocation) return no(new Error('Bu cihaz konum vermiyor.'))
  navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude, hata: p.coords.accuracy }),
    e => no(new Error(e.code === 1 ? 'Konum izni verilmedi. Tarayıcı ayarlarından açabilirsin.' : 'Konumun bulunamadı; açık alanda tekrar dene.')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 20000 })
})
// müze/ören yeri koordinatları yaklaşık olduğu için alan geniş tutuldu
const damgaAlani = y => (y.id === 'efes' ? 1500 : y.type === 'oren' ? 800 : 400)
const yakinYerler = k => PLACES.filter(y => D.metre(y, k) < damgaAlani(y)).sort((a, b) => D.metre(a, k) - D.metre(b, k)).slice(0, 4)
const damgaVar = (g, yer) => g.esyalar.some(e => e.t === 'damga' && e.yer === yer)
async function damgaBas(g, y) {
  if (damgaVar(g, y.id)) return O.toast('Bu damga bugünün sayfasında zaten var.')
  const d = durakEkle(g, { ad: y.short || y.name, lat: y.lat, lng: y.lng, saat: simdiSaat(g), yer: y.id })
  esyaYap(g, 'damga', { yer: y.id, ad: y.short || y.name, tip: y.type, tarih: g.id, durak: d.id }, 0)
  await kaydet(g)
  navigator.vibrate?.(60)
  O.toast(`Damga basıldı: ${y.short || y.name}`)
  if (!kok.hidden) { kitapKur(); goster(g, 0) }
}
async function buradayim(g) {
  O.toast('Konumun bulunuyor…')
  const k = await konum()
  if (k.hata > 1500) throw new Error('Konum çok belirsiz geldi; açık alanda tekrar dene.')
  const bilinen = O.yerler().map(y => ({ ...y, m: D.metre(y, k) })).filter(y => y.m < 150).sort((a, b) => a.m - b.m)[0]
  const yakin = yakinYerler(k).filter(y => !damgaVar(g, y.id))
  pencere(`<h2>Buradasın</h2><input id="pAd" class="alan" maxlength="40" value="${esc(bilinen?.name || '')}" placeholder="Buranın adı (Kordon, sahildeki çaycı…)" />
    <button class="btn btn--main btn--wide" data-act="ekle">Durağı ekle</button>
    ${yakin.length ? `<p class="label ust">Yakınında damga var. Oradaysan bas:</p>${yakin.map(y => `<button class="btn btn--wide" data-act="d-${y.id}">${esc(y.name)}</button>`).join('')}` : ''}`,
  async a => {
    if (a.startsWith('d-')) { kapatPencere(); return damgaBas(g, yakin.find(y => y.id === a.slice(2))) }
    durakEkle(g, { ad: pen.querySelector('#pAd').value.trim() || 'Bir yer', lat: k.lat, lng: k.lng, saat: simdiSaat(g), yer: bilinen?.place?.id })
    await durakBitti(g)
  })
}
async function durakBitti(g) { await kaydet(g); tazele(g, 0); durakPenceresi(g) }
function durakPenceresi(g) {
  const norm = O.normTr
  const satir = (d, i) => `<li><b>${i + 1}</b><input data-ad="${i}" value="${esc(d.ad)}" maxlength="40" aria-label="Durak adı" /><input data-saat="${i}" type="time" value="${esc(d.saat || '')}" aria-label="Saat" />
    <button data-act="yukari" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Yukarı taşı">↑</button><button data-act="cikar" data-i="${i}" aria-label="Durağı sil">×</button></li>`
  pencere(`<h2>Günün rotası</h2>${g.duraklar.length ? `<ol class="duraklar">${g.duraklar.map(satir).join('')}</ol>` : '<p class="muted">Gittiğin yerleri sırayla ekle, rota haritada çizilsin.</p>'}
    <div class="sheet__row"><button class="btn" data-act="burada">Buradayım</button><button class="btn" data-act="haritadan">Haritadan seç</button></div>
    <input id="pAra" class="alan" placeholder="Müze, sahne, ören yeri ara…" autocomplete="off" /><div id="pSonuc" class="sonuc"></div>`,
  async (a, b) => {
    const i = +b.dataset.i
    if (a === 'burada') return buradayim(g)
    if (a === 'haritadan') {
      kapatPencere(true); kok.hidden = true
      const k = await M.konumSec()
      kok.hidden = false
      if (!k) return durakPenceresi(g)
      return pencere('<h2>Buranın adı ne?</h2><input id="pAd" class="alan" maxlength="40" placeholder="Kordon, sahildeki çaycı…" /><button class="btn btn--main btn--wide" data-act="ekle">Durağı ekle</button>', async () => {
        durakEkle(g, { ad: pen.querySelector('#pAd').value.trim() || 'Bir yer', ...k, saat: simdiSaat(g) }); await durakBitti(g)
      })
    }
    if (a === 'sec') { const y = O.yerler().find(x => x.id === b.dataset.id); durakEkle(g, { ad: y.name.slice(0, 40), lat: y.lat, lng: y.lng, saat: simdiSaat(g), yer: y.place?.id }) }
    if (a === 'yukari') g.duraklar.splice(i - 1, 0, ...g.duraklar.splice(i, 1))
    if (a === 'cikar') g.duraklar.splice(i, 1)
    await durakBitti(g)
  })
  pen.querySelector('#pAra').oninput = ev => {
    const q = norm(ev.target.value.trim())
    pen.querySelector('#pSonuc').innerHTML = q.length < 2 ? '' : O.yerler().filter(y => norm(y.name + ' ' + (y.place?.name || '')).includes(q)).slice(0, 6).map(y => `<button data-act="sec" data-id="${esc(y.id)}">${esc(y.place?.name || y.name)}</button>`).join('') || '<p class="muted">Bulunamadı. “Haritadan seç” ile ekleyebilirsin.</p>'
  }
  pen.querySelectorAll('[data-ad],[data-saat]').forEach(x => { x.onchange = () => {
    const d = g.duraklar[+(x.dataset.ad ?? x.dataset.saat)]
    if (x.dataset.ad) d.ad = x.value.trim() || d.ad; else d.saat = x.value
    kaydet(g); tazele(g, 0)
  } })
}

// ─────────────────────────── gün işleri
function baslikPenceresi(g) {
  pencere(`<h2>Günün adı</h2><input id="pAd" class="alan" maxlength="50" value="${esc(g.baslik)}" placeholder="Agora’dan Kordon’a" /><button class="btn btn--main btn--wide" data-act="tamam">Kaydet</button>`, async () => {
    g.baslik = pen.querySelector('#pAd').value.trim(); kapatPencere(); await kaydet(g); kitapKur()
  })
  pen.querySelector('#pAd').focus()
}
function digerPenceresi(g) {
  pencere(`<h2>${esc(fUzun.format(D.gunTarih(g.id)))}</h2><button class="btn btn--wide" data-act="ad">Günün adını değiştir</button>
    <button class="btn btn--wide" data-act="sayfa">Bu güne iki sayfa ekle</button><button class="linkbtn danger" data-act="sil">Bu günü sil</button>`, async a => {
    if (a === 'ad') return baslikPenceresi(g)
    if (a === 'sayfa') { g.sayfa += 2; await kaydet(g); kapatPencere(); kitapKur(); return git(gunIdx(g.id, g.sayfa - 1)) }
    onay('Bu gün silinsin mi?', 'Yazılar, fotoğraflar ve sesler kalıcı olarak silinir.', 'Günü sil', async () => {
      await D.gunSil(g.id); duzenle(false); kitapKur(anahtar({ tip: 'icindekiler' }))
    })
  })
}
function gunlerPenceresi() {
  const ay = new Date((aktifGun() ? D.gunTarih(aktifGun().id) : new Date()).setDate(1))
  const ciz = () => {
    const y = ay.getFullYear(), m = ay.getMonth(), bos = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate(), bugun = D.gunId()
    return `<div class="takvim__ust"><button data-act="geri" aria-label="Önceki ay">‹</button><b>${fAy.format(ay)}</b><button data-act="ileri" aria-label="Sonraki ay">›</button></div>
      <div class="takvim">${['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map(x => `<small>${x}</small>`).join('')}${'<i></i>'.repeat(bos)}${Array.from({ length: n }, (_, k) => {
        const id = D.gunId(new Date(y, m, k + 1)), g = D.gunler.get(id)
        return `<button data-act="gun" data-id="${id}" class="${g ? 'dolu' : ''}${id === bugun ? ' bugun' : ''}" ${id > bugun ? 'disabled' : ''}>${k + 1}</button>`
      }).join('')}</div>`
  }
  pencere(`<h2>Günler</h2><div id="pTak">${ciz()}</div><p class="hint">Mavi günlerde anın var. Boş bir güne dokunursan o gün için yeni sayfa açılır.</p>`, async (a, b) => {
    if (a === 'gun') { kapatPencere(); return gunuYaz(b.dataset.id) }
    ay.setMonth(ay.getMonth() + (a === 'geri' ? -1 : 1)); pen.querySelector('#pTak').innerHTML = ciz()
  })
}
function adPenceresi() {
  pencere(`<h2>Defterin sahibi</h2><input id="pAd" class="alan" maxlength="30" value="${esc(ad)}" placeholder="Adın" /><button class="btn btn--main btn--wide" data-act="tamam">Kapağa yaz</button>`, async () => {
    ad = pen.querySelector('#pAd').value.trim(); await D.ayarYaz('ad', ad); kapatPencere(); kitapKur()
  })
  pen.querySelector('#pAd').focus()
}
async function gunuOynat(g) {
  sesDur(); kok.hidden = true
  document.body.classList.remove('defter-acik')
  try { await M.oynat(g) } finally { kok.hidden = false; document.body.classList.add('defter-acik') }
}

// ─────────────────────────── paylaş, yedek
const paylasilir = p => ['gun', 'ozet', 'damga'].includes(p?.tip)
function indir(blob, isim) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = isim
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
async function paylas(blob, isim) {
  const f = new File([blob], isim, { type: blob.type })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return true } catch (err) { if (err.name === 'AbortError') return false }
  }
  indir(blob, isim)
  return true
}
async function paylasPenceresi() {
  const g = aktifGun()
  const liste = g ? sayfalar.filter(p => p.gun === g.id) : gorunen().map(i => sayfalar[i]).filter(paylasilir)
  const ilk = liste.findIndex(p => p === sayfalar[gorunen().at(-1)])
  const adlar = liste.map(p => (p.tip !== 'gun' ? (p.tip === 'damga' ? p.alt.split(':')[0] : p.no ? 'Kareler' : 'Özet') : p.s ? (g.sayfa > 1 ? `Anılar ${p.s}` : 'Anılar') : 'Rota'))
  let blob = null, url = '', sira = 0
  const sec = async k => {
    const bu = ++sira
    blob = null
    pen.querySelectorAll('.kagitlar button').forEach((b, i) => b.classList.toggle('is-on', i === k))
    if (liste[k].tip === 'damga') liste[k].kazanilan = kazanilanlar()
    const b = await C.hikaye(liste[k])
    if (bu !== sira || !pen.querySelector('#pGorsel')) return
    blob = b; URL.revokeObjectURL(url); url = URL.createObjectURL(b)
    pen.querySelector('#pGorsel').src = url
  }
  pencere(`<h2>Hikâyende paylaş</h2><div class="kagitlar">${adlar.map((a, i) => `<button class="opt" data-act="s-${i}">${esc(a)}</button>`).join('')}</div>
    <img id="pGorsel" class="hikaye" alt="Paylaşım görseli önizlemesi" /><button class="btn btn--main btn--wide" data-act="paylas">Paylaş ya da indir</button>`, async a => {
    if (a.startsWith('s-')) return sec(+a.slice(2))
    if (!blob) return O.toast('Görsel hazırlanıyor…')
    await paylas(blob, `izmir-ani-${g?.id || D.gunId()}.jpg`)
  }, () => { sira++; URL.revokeObjectURL(url) })
  await sec(Math.max(0, ilk))
}
async function ayarlar() {
  const son = await D.ayar('yedek')
  let blob = null
  pencere(`<h2>Defter ayarları</h2><button class="btn btn--wide" data-act="ad">Kapaktaki ad: ${esc(ad || 'yok')}</button>
    <p class="label ust">Yedek</p><p class="muted">Anıların yalnızca bu cihazda durur. Tarayıcı verisi silinirse onlar da gider; ara sıra yedek al. ${son ? `Son yedek: ${esc(new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long' }).format(new Date(son)))}.` : 'Henüz yedek alınmadı.'}</p>
    <div class="sheet__row"><button class="btn" data-act="yedek">Yedeği hazırla</button><button class="btn" data-act="yukle">Geri yükle</button></div>
    <p class="hint"><b>iPhone’da:</b> siteyi önce Paylaş → Ana Ekrana Ekle ile kur, defteri hep oradan aç. Safari’deki defter ile ana ekrandaki ayrı saklanır; geçerken yedeği taşı.</p>`, async (a, b) => {
    if (a === 'ad') return adPenceresi()
    if (a === 'yukle') return kok.querySelector('#dYedek').click()
    if (!blob) { // iki adım: paylaşma menüsü taze dokunuş ister
      b.textContent = 'Hazırlanıyor…'; b.disabled = true
      try { blob = await D.yedekAl(); b.textContent = `Yedeği kaydet (${(blob.size / 1048576).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB)` } catch (err) { b.textContent = 'Yedeği hazırla'; throw err } finally { b.disabled = false }
      return
    }
    if (await paylas(blob, `ani-defteri-${D.gunId()}.anidefteri`)) { await D.ayarYaz('yedek', Date.now()); kapatPencere(); O.toast('Yedek dışarı aktarıldı') }
  })
}
async function yedekGeri(f) {
  if (!f) return
  try {
    const n = await D.yedekYukle(f)
    await ayarOku(); kapatPencere(); kitapKur()
    O.toast(n ? `${n} gün geri yüklendi` : 'Yedekteki günlerin hepsi zaten defterinde')
  } catch (err) { uyar(err) }
}

// ─────────────────────────── etkinlik bitince bilet
const biletBitis = it => { // sergi gibi uzun sürenlerde başlangıçtan 2 saat sonrası
  const a = +new Date(it.start), b = it.end ? +new Date(it.end) : 0
  return b > a && b - a < 12 * 36e5 ? b : a + 2 * 36e5
}
const bekleyenBiletler = () => R.all().filter(it => biletBitis(it) < Date.now() && !biletler.has(it.key))
async function biletIslendi(key) { biletler.add(key); await D.ayarYaz('biletler', [...biletler]) }
async function biletYapistir(g, it, ek) {
  const v = it.lat != null ? it : O.mekanBul(it.venue)
  const d = v && durakEkle(g, { ad: (it.venue || it.title).slice(0, 40), lat: v.lat, lng: v.lng, saat: saatYaz(new Date(it.start)) })
  const e = esyaYap(g, 'bilet', { baslik: it.title, mekan: it.venue, tur: it.tur, start: it.start, durak: d?.id, ...ek }, g.sayfa > 1 ? hedefSayfa(g) : 1)
  await kaydet(g)
  return e
}
function biletSor() {
  if (!pen.hidden || !document.getElementById('sheet').hidden || duzen) return
  if (document.body.matches('.oynat-modu, .sec-modu')) return
  const it = bekleyenBiletler().find(x => !sonrakiBilet.has(x.key)); if (!it) return
  let puan = 0
  pencere(`<div class="bilet-dus" id="pBilet"></div><h2>Nasıldı?</h2><p class="muted">${esc(it.title)} · ${esc(fUzun.format(new Date(it.start)))}</p>${yildizlar(0)}
    <input id="pNot" class="alan" maxlength="40" placeholder="Tek cümleyle?" /><button class="btn btn--main btn--wide" data-act="evet">Bileti deftere yapıştır</button>
    <div class="sheet__row"><button class="btn" data-act="hayir">Gidemedim</button><button class="btn" data-act="kapat">Sonra sor</button></div>`, async a => {
    if (a[0] === 'y') { puan = +a[1]; return yildizBoya(puan) }
    const not = pen.querySelector('#pNot').value.trim()
    kapatPencere()
    if (a === 'evet') {
      const g = D.gunAc(D.gunId(new Date(it.start)))
      await biletYapistir(g, it, { puan, not })
      await biletIslendi(it.key)
      return ac(g.id, tekliMi() ? 1 : 0)
    }
    await biletIslendi(it.key)
    if (!kok.hidden) kitapKur()
    setTimeout(biletSor, 400)
  }, () => sonrakiBilet.add(it.key))
  C.fontlar().then(() => C.esyaTuval({ id: it.key, t: 'bilet', baslik: it.title, mekan: it.venue, tur: it.tur, start: it.start }, 1)).then(t => pen.querySelector('#pBilet')?.append(t))
}
const tekliMi = () => innerWidth < 760

// ─────────────────────────── haritadaki kartlardan
export async function karttanEkle({ ad: isim, lat, lng, yer, bilet }) {
  await hazir
  const g = D.gunAc(D.gunId())
  if (bilet) await biletYapistir(g, { ...bilet, lat, lng }, {})
  else { durakEkle(g, { ad: isim.slice(0, 40), lat, lng, saat: saatYaz(), yer }); await kaydet(g) }
  O.toast('Bugünün sayfasına eklendi')
  return ac(g.id)
}
export async function karttanDamga(yerId) {
  try {
    await hazir
    const y = PLACES.find(p => p.id === yerId)
    O.toast('Konumun kontrol ediliyor…')
    const m = D.metre(y, await konum())
    if (m > damgaAlani(y)) return O.toast(`Damga yerinde basılır. Buraya yaklaşık ${D.kmYaz(m / 1000)} km uzaktasın.`)
    const g = D.gunAc(D.gunId())
    await damgaBas(g, y)
    await ac(g.id)
  } catch (err) { uyar(err) }
}
export async function aniHaritasi(acik = !M.aniAcik()) {
  try {
    await hazir
    document.getElementById('ani').classList.toggle('is-on', acik)
    await M.aniHaritasi(acik, k => {
      const ids = [...k.gunler].reverse()
      if (ids.length === 1) return ac(ids[0])
      pencere(`<h2>${esc(k.ad)}</h2>${ids.map(id => `<button class="btn btn--wide" data-act="${id}">${esc(fUzun.format(D.gunTarih(id)))}</button>`).join('')}`, a => { kapatPencere(); return ac(a) })
    })
  } catch (err) { uyar(err) }
}

// ─────────────────────────── kurulum
async function ayarOku() { ad = await D.ayar('ad') || ''; biletler = new Set(await D.ayar('biletler') || []) }
let hazir
export function kur(o) {
  O = o; esc = o.esc; R = o.R
  M.kur(o)
  document.body.insertAdjacentHTML('beforeend', `<div class="defter" id="defter" hidden>
    <header><button data-b="kapat">‹ Harita</button><button data-b="ayar">Ayarlar</button></header>
    <div class="defter__sahne"></div>
    <button class="ok ok--sol" data-b="once" aria-label="Önceki sayfa">‹</button><button class="ok ok--sag" data-b="sonra" aria-label="Sonraki sayfa">›</button>
    <div class="cubuk cubuk--esya" hidden></div><footer class="cubuk"></footer>
    <input type="file" id="dFoto" accept="image/*" multiple hidden /><input type="file" id="dYedek" hidden /></div><div class="sheet" id="pencere" hidden></div>`)
  kok = document.getElementById('defter'); pen = document.getElementById('pencere')
  sahneEl = kok.querySelector('.defter__sahne'); altEl = kok.querySelector('footer'); seciliEl = kok.querySelector('.cubuk--esya')
  kok.addEventListener('click', tik)
  altEl.addEventListener('pointerdown', tik)
  sahneEl.addEventListener('click', ev => { const b = ev.target.closest('[data-is]'); if (b) kitapIs(b).catch(uyar) })
  kok.querySelector('#dFoto').onchange = ev => { const f = [...ev.target.files]; ev.target.value = ''; fotolarEkle(f).catch(uyar) }
  kok.querySelector('#dYedek').onchange = ev => { const f = ev.target.files[0]; yedekGeri(f).finally(() => { ev.target.value = '' }) }
  dokunmaKur()
  addEventListener('keydown', ev => {
    if (document.body.classList.contains('oynat-modu')) return
    const penAcik = !pen.hidden
    if (kok.hidden && !penAcik) return
    if (ev.key === 'Escape') {
      ev.stopImmediatePropagation()
      if (penAcik) kapatPencere(); else if (cizimModu) { cizimModu = false; altCiz() } else if (duzen) duzenle(false); else kapat()
    }
    if (penAcik || /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return
    if (ev.key === 'ArrowRight') flip?.flipNext()
    if (ev.key === 'ArrowLeft') flip?.flipPrev()
    if (ev.key === 'Delete' && secili) seciliIs('sil')
  }, true)
  let en = innerWidth, boy = innerHeight, t
  addEventListener('resize', () => {
    clearTimeout(t)
    t = setTimeout(() => { // telefon klavyesi ya da adres çubuğu defteri yeniden kurmasın
      if (kok.hidden || (innerWidth === en && (Math.abs(innerHeight - boy) < 90 || !pen.hidden))) return
      en = innerWidth; boy = innerHeight; kitapKur()
    }, 200)
  })
  hazir = D.yukle().then(ayarOku)
  hazir.then(() => { setTimeout(biletSor, 4500); setInterval(biletSor, 60000) }, err => console.error('Anı defteri açılamadı:', err))
}
