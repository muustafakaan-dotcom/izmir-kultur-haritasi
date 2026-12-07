// Defterin harita tarafı: eskitilmiş rota görüntüsü, anı haritası, günü oynat, haritadan yer seçme
import * as D from './depo.js'
import { yol, imza, HARITA, esyaTuval, fontlar } from './ciz.js'

let O // { map, maplibregl, esc, toast, isMobile }
export const kur = o => { O = o }

// ── eskitilmiş harita: durak değişince bir kez çekilir, resim olarak saklanır (çevrimdışı da görünür)
async function eskiStil() {
  const s = await (await fetch('https://tiles.openfreemap.org/styles/positron')).json()
  s.layers = s.layers.filter(l => !/^poi|shield|^building/.test(l.id)).map(l => {
    const p = { ...l.paint }
    if (l.type === 'background') p['background-color'] = '#ecdcb6'
    if (l.type === 'fill') { p['fill-color'] = /water/.test(l.id) ? '#a9c4bd' : '#dccf9f'; delete p['fill-outline-color'] }
    if (l.type === 'line') p['line-color'] = /water/.test(l.id) ? '#8fb0aa' : /boundary/.test(l.id) ? '#b08d5c' : '#c6a873'
    if (l.type === 'symbol') { p['text-color'] = '#6a4a25'; p['text-halo-color'] = '#f2e5c4' }
    const t = l.layout?.['text-field']
    const layout = t && JSON.stringify(t).includes('name') ? { ...l.layout, 'text-field': ['coalesce', ['get', 'name:tr'], ['get', 'name']] } : l.layout
    return { ...l, paint: p, ...(layout ? { layout } : {}) }
  })
  return s
}
async function cek(duraklar) {
  const style = await eskiStil()
  const kutu = document.createElement('div')
  kutu.style.cssText = `position:fixed;left:-3000px;top:0;width:${HARITA.w}px;height:${HARITA.h}px`
  document.body.append(kutu)
  const b = new O.maplibregl.LngLatBounds()
  duraklar.forEach(d => b.extend([d.lng, d.lat]))
  const m = new O.maplibregl.Map({
    container: kutu, style, bounds: b, fitBoundsOptions: { padding: 95, maxZoom: 14.6 }, interactive: false,
    attributionControl: false, fadeDuration: 0, pixelRatio: 1.25, canvasContextAttributes: { preserveDrawingBuffer: true },
  })
  try {
    await new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('harita zaman aşımı')), 20000)
      m.once('idle', () => { clearTimeout(t); ok() })
    })
    const nokta = duraklar.map(d => { const p = m.project([d.lng, d.lat]); return [p.x / HARITA.w, p.y / HARITA.h] })
    const blob = await new Promise((ok, no) => m.getCanvas().toBlob(x => (x ? ok(x) : no(new Error('harita çekilemedi'))), 'image/jpeg', 0.85))
    return { nokta, blob }
  } finally { m.remove(); kutu.remove() }
}
const suren = new Map()
export function haritaHazirla(g, bitti) {
  const i = imza(g)
  if (!i || g.harita?.imza === i || suren.get(g.id) === i) return
  suren.set(g.id, i)
  cek(g.duraklar).then(async ({ nokta, blob }) => {
    if (D.gunler.get(g.id) !== g || imza(g) !== i) return // bu arada durak değişti ya da gün silindi
    const eski = g.harita?.dosya, dosya = 'h-' + D.yeniId()
    await D.dosyaYaz({ id: dosya, blob })
    g.harita = { dosya, nokta, imza: i }
    await D.kaydet(g)
    if (eski) await D.dosyaSil(eski)
    bitti()
  }).catch(err => console.warn('Rota haritası hazırlanamadı:', err)) // sayfa haritasız da çizilir
    .finally(() => { if (suren.get(g.id) === i) suren.delete(g.id) })
}

// ── anı haritası: anı bırakılan yerler parlar
let aniPin = []
export const aniAcik = () => document.body.classList.contains('ani-modu')
export async function aniHaritasi(ac, sec) {
  aniPin.forEach(p => { p.marker.remove(); if (p.url) URL.revokeObjectURL(p.url) }); aniPin = []
  document.body.classList.toggle('ani-modu', ac)
  if (!ac) return
  const kume = []
  for (const g of D.sirali()) {
    for (const d of g.duraklar) {
      let k = kume.find(x => D.metre(x, d) < 90)
      if (!k) kume.push(k = { lat: d.lat, lng: d.lng, ad: d.ad, gunler: new Set(), foto: null })
      k.gunler.add(g.id)
      k.foto = g.esyalar.find(e => e.t === 'foto' && e.durak === d.id)?.dosya || k.foto
    }
  }
  const b = new O.maplibregl.LngLatBounds()
  for (const k of kume) {
    const f = k.foto && await D.dosya(k.foto)
    if (!aniAcik()) return
    const url = f ? URL.createObjectURL(f.kucuk || f.blob) : ''
    const el = document.createElement('button')
    el.className = 'ani-pin'
    el.setAttribute('aria-label', `${k.ad}, ${k.gunler.size} anı`)
    el.innerHTML = `<i></i><span ${url ? `style="background-image:url(${url})"` : ''}>${url ? '' : '♥'}</span><b>${O.esc(k.ad)}${k.gunler.size > 1 ? ` · ${k.gunler.size}` : ''}</b>`
    el.addEventListener('click', ev => { ev.stopPropagation(); sec(k) })
    aniPin.push({ url, marker: new O.maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([k.lng, k.lat]).addTo(O.map) })
    b.extend([k.lng, k.lat])
  }
  if (!kume.length) return O.toast('Henüz haritada anın yok. Defterine durak ekleyince burada parlar.')
  O.map.fitBounds(b, { padding: O.isMobile() ? { top: 110, left: 50, right: 70, bottom: 240 } : { top: 110, bottom: 90, left: 470, right: 110 }, maxZoom: 14.5, pitch: 45, duration: 1600 })
}

// ── haritadan yer seç
export function konumSec() {
  return new Promise(ok => {
    const s = document.createElement('div')
    s.className = 'sec-serit'
    s.innerHTML = '<span>Haritada durağın yerine dokun</span><button>Vazgeç</button>'
    document.body.append(s); document.body.classList.add('sec-modu')
    const bit = v => { s.remove(); document.body.classList.remove('sec-modu'); O.map.off('click', tik); ok(v) }
    const tik = e => bit({ lat: e.lngLat.lat, lng: e.lngLat.lng })
    O.map.on('click', tik)
    s.querySelector('button').onclick = () => bit(null)
  })
}

// ── günü oynat
const SESSIZ = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='
export async function oynat(g) {
  const { map, maplibregl, esc } = O
  const ses = new Audio(SESSIZ)
  ses.play().catch(() => {}) // iPhone: ses izni dokunuş anında alınmalı
  const el = document.createElement('div')
  el.className = 'oynat'
  el.innerHTML = `<div class="oynat__ust"><b>${esc(g.baslik || 'O gün')}</b><span>${esc(new Intl.DateTimeFormat('tr-TR', { dateStyle: 'full' }).format(D.gunTarih(g.id)))}</span></div>
    <div class="oynat__durak"></div><div class="oynat__sahne"></div>
    <div class="oynat__alt"><button data-o="bitir">Kapat</button><button data-o="gec">Geç ›</button></div>`
  document.body.append(el); document.body.classList.add('oynat-modu')
  const sahne = el.querySelector('.oynat__sahne'), durakEl = el.querySelector('.oynat__durak')
  let bitti = false, gec = () => {}
  const bekle = (ms, p) => new Promise(ok => {
    if (bitti) return ok()
    const t = setTimeout(ok, ms)
    gec = () => { clearTimeout(t); ok() }
    p?.then(gec)
  })
  const kapat = () => { bitti = true; gec() }
  el.onclick = e => { const o = e.target.closest('[data-o]')?.dataset.o; if (o === 'bitir') kapat(); else if (o === 'gec') gec() }
  const tus = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); kapat() } }
  addEventListener('keydown', tus, true)

  const cizgi = pts => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts.length > 1 ? pts : [[0, 0], [0, 0]] } })
  const pinler = []
  const goster = async e => {
    const t = await esyaTuval(e, e.t === 'foto' ? 2 : 1.6, 'blob')
    if (bitti) return
    sahne.querySelectorAll('.gider').forEach(x => x.remove())
    sahne.querySelectorAll('.oynat__esya').forEach(x => x.classList.add('gider'))
    const k = document.createElement('div')
    k.className = 'oynat__esya' + (e.t === 'ses' ? ' calan' : '')
    k.dataset.t = e.t
    k.style.setProperty('--d', (Math.random() - 0.5) * 9 + 'deg')
    k.append(t); sahne.append(k)
    if (e.t === 'ses') {
      const d = await D.dosya(e.dosya)
      if (!d || bitti) return
      const url = URL.createObjectURL(d.blob)
      ses.src = url
      const son = new Promise(ok => { ses.onended = ses.onerror = ok })
      ses.play().catch(() => {})
      await bekle((e.sure + 3) * 1000, son)
      ses.pause(); URL.revokeObjectURL(url)
    } else await bekle(e.t === 'yazi' ? Math.min(9000, 2600 + e.metin.length * 45) : 3600)
  }
  try {
    await fontlar()
    map.addSource('ani-rota', { type: 'geojson', data: cizgi([]) })
    map.addLayer({ id: 'ani-rota-z', type: 'line', source: 'ani-rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff8e6', 'line-width': 9 } })
    map.addLayer({ id: 'ani-rota', type: 'line', source: 'ani-rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#b8492c', 'line-width': 4.5 } })
    const ADIM = 60, tum = yol(g.duraklar.map(d => [d.lng, d.lat]), ADIM)
    const idler = new Set(g.duraklar.map(d => d.id))
    for (const [i, d] of g.duraklar.entries()) {
      if (bitti) break
      sahne.querySelectorAll('.oynat__esya').forEach(x => x.classList.add('gider'))
      const once = g.duraklar[i - 1], uzak = once ? D.metre(once, d) : 0
      const sure = i ? Math.min(6000, 2600 + uzak / 12) : 2600
      map.flyTo({ center: [d.lng, d.lat], zoom: 15.4, pitch: 58, bearing: map.getBearing() + 25, duration: sure, curve: 1.3, essential: true, offset: [0, innerHeight * 0.22] })
      if (i) {
        const t0 = performance.now()
        const kare = t => {
          if (bitti) return
          const k = Math.min(1, (t - t0) / sure)
          map.getSource('ani-rota')?.setData(cizgi(tum.slice(0, Math.max(2, Math.round((i - 1 + k) * ADIM) + 1))))
          if (k < 1) requestAnimationFrame(kare)
        }
        requestAnimationFrame(kare)
      }
      durakEl.classList.remove('is-on')
      await bekle(sure)
      if (bitti) break
      const n = document.createElement('div'); n.className = 'rota-pin'; n.innerHTML = `<span>${i + 1}</span>`
      pinler.push(new maplibregl.Marker({ element: n }).setLngLat([d.lng, d.lat]).addTo(map))
      durakEl.textContent = (d.saat ? d.saat + ' · ' : '') + d.ad; durakEl.classList.add('is-on')
      // durağa bağlı olmayan anılar son durakta gösterilir
      const anilar = g.esyalar.filter(e => e.durak === d.id || (i === g.duraklar.length - 1 && !idler.has(e.durak)))
      if (!anilar.length) await bekle(1500)
      for (const e of anilar) { if (bitti) break; await goster(e) }
    }
    if (!g.duraklar.length) for (const e of g.esyalar) { if (bitti) break; await goster(e) }
    if (!bitti) {
      sahne.innerHTML = ''; durakEl.classList.remove('is-on')
      if (g.duraklar.length > 1) {
        const b = new maplibregl.LngLatBounds(); g.duraklar.forEach(d => b.extend([d.lng, d.lat]))
        map.fitBounds(b, { padding: { top: 130, bottom: 190, left: 60, right: 60 }, pitch: 35, maxZoom: 15, duration: 2200 })
      }
      const say = t => g.esyalar.filter(e => e.t === t).length
      const s = [[g.duraklar.length, 'durak'], [say('foto'), 'fotoğraf'], [say('ses'), 'ses']].filter(x => x[0]).map(x => x.join(' '))
      if (g.duraklar.length > 1) s.splice(1, 0, `≈ ${D.kmYaz(D.gunKm(g))} km`)
      durakEl.textContent = s.join(' · ') || 'Güzel bir gündü'; durakEl.classList.add('is-on')
      await bekle(5500)
    }
  } finally {
    bitti = true
    removeEventListener('keydown', tus, true)
    ses.pause(); map.stop()
    pinler.forEach(p => p.remove())
    for (const l of ['ani-rota', 'ani-rota-z']) if (map.getLayer(l)) map.removeLayer(l)
    if (map.getSource('ani-rota')) map.removeSource('ani-rota')
    el.remove(); document.body.classList.remove('oynat-modu')
  }
}
