import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import './style.css'
import { PLACES, placeById } from './data/places.js'
import * as R from './reminders.js'
import * as T from './takip.js'
import * as Push from './push.js'
import * as Defter from './defter/defter.js'

maplibregl.setWorkerUrl(workerUrl)

// ─────────────────────────── sabitler
const HOME = { center: [27.1385, 38.4255], zoom: 13.6, pitch: 55, bearing: -24 }
const P = d => `<path d="${d}"/>`
const ICONS = {
  muze: P('M3 9.5L12 4l9 5.5M5 11v7M9.7 11v7M14.3 11v7M19 11v7M3 20.5h18'),
  oren: P('M4 20.5V11a8 8 0 0116 0v9.5M8.5 20.5V12a3.5 3.5 0 017 0v8.5M2 20.5h20'),
  tiyatro: P('M4 4.5h9v5.5a4.5 4.5 0 01-9 0z') + P('M13 8.5h7V14a4.5 4.5 0 01-8.4 2.2') + P('M6.6 8h.8M9.6 8h.8M15.6 12h.8'),
  konser: P('M9 18V5.5l11-2V16') + '<circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  standup: '<rect x="9" y="3" width="6" height="11" rx="3"/>' + P('M5.5 11a6.5 6.5 0 0013 0M12 17.5V21M8.5 21h7'),
  sergi: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/>' + P('M3.5 16l5-5 4 4 3-3 5 5') + '<circle cx="15.5" cy="9" r="1.5"/>',
  cocuk: P('M12 3a5.5 5.5 0 00-5.5 5.5c0 3.5 3 6.5 5.5 7.5 2.5-1 5.5-4 5.5-7.5A5.5 5.5 0 0012 3zM12 16v2.5c0 1.2-1.2 1.6-1.2 2.5'),
  sinema: '<rect x="3.5" y="5" width="17" height="14" rx="2"/>' + P('M3.5 9.5h17M3.5 14.5h17M8 5v14M16 5v14'),
  yildiz: P('M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8L8 13.5l-4.3-4 5.8-.7z'),
  bell: P('M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15zM10 20.5a2 2 0 004 0'),
  pin: P('M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z') + '<circle cx="12" cy="10" r="2.3"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/>' + P('M3.5 10h17M8 3v4M16 3v4'),
  star: P('M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8L8 13.5l-4.3-4 5.8-.7z'),
  kisi: '<circle cx="12" cy="8" r="3.6"/>' + P('M4.5 20.5a7.5 7.5 0 0115 0'),
  topluluk: '<circle cx="9" cy="8.5" r="3"/><circle cx="16.5" cy="9.5" r="2.4"/>' + P('M3 19.5a6 6 0 0112 0M14.5 15a5 5 0 016.5 4.5'),
  mekan: P('M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z') + '<circle cx="12" cy="10" r="2.3"/>',
}
const icon = (k, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24">${ICONS[k] || ICONS.yildiz}</svg>`

const CAT = {
  tiyatro: 'Tiyatro', konser: 'Konser', standup: 'Stand-up', sergi: 'Sergi', cocuk: 'Çocuk',
  sinema: 'Sinema', festival: 'Festival', atolye: 'Atölye', soylesi: 'Söyleşi', diger: 'Diğer',
}
const CHIPS = [
  ['all', 'Tümü'], ['tiyatro', 'Tiyatro'], ['konser', 'Konser'], ['standup', 'Stand-up'], ['sergi', 'Sergi'],
  ['cocuk', 'Çocuk'], ['diger', 'Diğer'], ['muze', 'Müze'], ['oren', 'Ören yeri'],
]
const DATES = [['all', 'Tümü'], ['bugun', 'Bugün'], ['yarin', 'Yarın'], ['haftasonu', 'Hafta sonu'], ['hafta', '7 gün'], ['ay', '30 gün']]
const TYPE_LABEL = { muze: 'Müze', oren: 'Ören yeri' }
const groupOf = c => (['festival', 'atolye', 'soylesi', 'sinema', 'diger'].includes(c) ? 'diger' : c)

const tf = o => new Intl.DateTimeFormat('tr-TR', o)
const fDay = tf({ day: 'numeric' }), fMon = tf({ month: 'short' }), fTime = tf({ hour: '2-digit', minute: '2-digit' })
const fFull = tf({ weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const fDate = tf({ day: 'numeric', month: 'long' }), fWd = tf({ weekday: 'short' })
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const isMobile = () => matchMedia('(max-width: 720px)').matches
const normTr = s => String(s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i')
const $ = id => document.getElementById(id)

// ─────────────────────────── harita
const map = new maplibregl.Map({
  container: 'map',
  style: await buildStyle(),
  center: [27.05, 38.43], zoom: 10.3, pitch: 30, bearing: 0,
  maxPitch: 70,
  pixelRatio: Math.min(devicePixelRatio || 1, 2),
  fadeDuration: 150,
  attributionControl: { compact: true },
})
if (import.meta.env.DEV) window.__map = map
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true, showZoom: !isMobile() }), 'bottom-right')

async function buildStyle() {
  const style = await (await fetch('https://tiles.openfreemap.org/styles/positron')).json()
  const paint = {
    background: { 'background-color': '#efeae2' },
    park: { 'fill-color': '#e2e6d8' },
    water: { 'fill-color': '#b7cfd6' },
  }
  style.layers = style.layers
    .filter(l => !/^poi|^building|shield/.test(l.id))
    .map(l => (paint[l.id] ? { ...l, paint: { ...l.paint, ...paint[l.id] } } : l))
    .map(l => {
      const t = l.layout?.['text-field']
      if (!t || !JSON.stringify(t).includes('name')) return l
      return { ...l, layout: { ...l.layout, 'text-field': ['coalesce', ['get', 'name:tr'], ['get', 'name']] } }
    })
  style.sources.dem = {
    type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 12,
    tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
    attribution: 'Yükselti: Mapzen/AWS Terrain Tiles',
  }
  const waterIdx = style.layers.findIndex(l => l.id === 'water')
  style.layers.splice(waterIdx, 0, {
    id: 'hills', type: 'hillshade', source: 'dem',
    paint: { 'hillshade-shadow-color': '#b9ad9c', 'hillshade-highlight-color': '#fbf8f2', 'hillshade-accent-color': '#cfc4b3', 'hillshade-exaggeration': 0.35 },
  })
  const firstLabel = style.layers.findIndex(l => l.type === 'symbol')
  style.layers.splice(firstLabel, 0, {
    id: 'buildings-3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14,
    paint: {
      'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#e8e1d6', 40, '#ddd3c4'],
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['coalesce', ['get', 'render_height'], 6]],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-opacity': 0.9,
    },
  })
  style.terrain = { source: 'dem', exaggeration: 1.2 }
  style.sky = {
    'sky-color': '#cfe0e5', 'horizon-color': '#f4eee4', 'fog-color': '#efeae2',
    'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.35,
  }
  style.light = { anchor: 'viewport', color: '#ffffff', intensity: 0.32, position: [1.4, 200, 35] }
  return style
}

// ─────────────────────────── veri
const state = { tab: 'kesfet', cat: 'all', date: 'all', q: '', sel: null }
// ek filtreler (cihazda saklanır): fiyat üst sınırı ₺, uzaklık km, yalnız takip edilenler, tükenenleri gizle
const F_KEY = 'ikh.filtre.v1'
const F0 = { fiyat: 0, yakin: 0, takip: false, tukenmeyen: false }
const F = { ...F0, ...(() => { try { return JSON.parse(localStorage.getItem(F_KEY)) || {} } catch { return {} } })() }
let HERE = null // kullanıcının konumu (uzaklık filtresi açıkken)
const fActive = () => [F.fiyat, F.yakin, F.takip, F.tukenmeyen].filter(Boolean).length
let DATA = { events: [], venues: {}, generatedAt: null }
let EV = {}          // id → event
let LOCS = []        // pin konumları (mekan kümeleri + müze/ören yerleri)
let LOC_OF_VENUE = {}

function distM(a, b) {
  const x = (b.lng - a.lng) * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180), y = b.lat - a.lat
  return Math.sqrt(x * x + y * y) * 111320
}

function buildLocations() {
  LOCS = PLACES.map(p => ({ id: 'p-' + p.id, lat: p.lat, lng: p.lng, name: p.short || p.name, place: p, venues: [] }))
  for (const v of Object.values(DATA.venues)) {
    if (v.lat == null || v.approx) continue // yaklaşık konumlar haritaya pin olarak konmaz
    let loc = LOCS.find(l => distM(l, v) < 90)
    if (!loc) { loc = { id: 'l-' + v.id, lat: v.lat, lng: v.lng, name: v.name, venues: [] }; LOCS.push(loc) }
    else if (!loc.place && v.name.length < loc.name.length) loc.name = v.name
    loc.venues.push(v.id)
    LOC_OF_VENUE[v.id] = loc.id
  }
}

async function loadData() {
  const r = await fetch(`${import.meta.env.BASE_URL}data/events.json`, { cache: 'no-cache' })
  DATA = await r.json()
  for (const e of DATA.events) {
    e.group = groupOf(e.category)
    e.sessions.forEach(s => { s.v = DATA.venues[s.venue] || null; s.loc = LOC_OF_VENUE[s.venue] || null })
    e.hay = normTr([e.title, CAT[e.category], e.organizer, ...e.sessions.map(s => s.v?.name), ...e.sessions.map(s => s.v?.district)].join(' '))
    EV[e.id] = e
  }
}

// ─────────────────────────── filtreler
function dateRange(key) {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0)
  const day = 864e5, t = d0.getTime(), now = Date.now()
  switch (key) {
    case 'bugun': return [now, t + day]
    case 'yarin': return [t + day, t + 2 * day]
    case 'haftasonu': {
      const wd = d0.getDay() // 0 pazar, 6 cumartesi
      const sat = wd === 0 ? t - day : t + ((6 - wd) * day)
      return [Math.max(now, sat), sat + 2 * day]
    }
    case 'hafta': return [now, t + 8 * day]
    case 'ay': return [now, t + 31 * day]
    default: return [now, Infinity]
  }
}
const sEnd = s => new Date(s.end || s.start).getTime()
const inRange = (s, [a, b]) => new Date(s.start).getTime() < b && sEnd(s) > a

const kmTo = p => (HERE && p?.lat != null && !p.approx ? distM(HERE, p) / 1000 : null)
function matchingSessions(e) {
  const r = dateRange(state.date)
  return e.sessions.filter(s => inRange(s, r) &&
    !(F.tukenmeyen && s.soldOut) &&
    !(F.yakin && HERE && !(kmTo(s.v) <= F.yakin)))
}
function eventVisible(e) {
  if (state.cat === 'muze' || state.cat === 'oren') return false
  if (state.cat !== 'all' && e.group !== state.cat) return false
  if (state.q && !e.hay.includes(normTr(state.q))) return false
  if (F.fiyat && e.priceFrom != null && e.priceFrom > F.fiyat) return false // fiyatı bilinmeyen kalır
  if (F.takip && !T.matches(e)) return false
  return matchingSessions(e).length > 0
}
function placeVisible(p) {
  if (!['all', p.type].includes(state.cat)) return false
  if (state.cat === 'all' && state.date !== 'all') return false
  if (F.takip) return false
  if (F.yakin && HERE && !(kmTo(p) <= F.yakin)) return false
  return !state.q || normTr(`${p.name} ${p.district} ${TYPE_LABEL[p.type]}`).includes(normTr(state.q))
}
const nearest = x => Math.min(...x.s.map(s => kmTo(s.v) ?? 999))
const visibleEvents = () => {
  const out = DATA.events.filter(eventVisible).map(e => ({ e, s: matchingSessions(e) }))
  return F.yakin && HERE
    ? out.sort((a, b) => nearest(a) - nearest(b) || a.s[0].start.localeCompare(b.s[0].start))
    : out.sort((a, b) => a.s[0].start.localeCompare(b.s[0].start))
}

// ─────────────────────────── pinler
const markers = new Map()

function buildMarkers() {
  for (const loc of LOCS) {
    const el = document.createElement('button')
    el.className = 'pin'
    el.setAttribute('aria-label', loc.name)
    el.innerHTML = `<span class="pin__shadow"></span><span class="pin__stem"></span>
      <span class="pin__head"></span><span class="pin__label">${esc(loc.name)}</span>`
    el.addEventListener('click', ev => { ev.stopPropagation(); openLoc(loc.id) })
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([loc.lng, loc.lat]).addTo(map)
    markers.set(loc.id, { marker, el, loc })
  }
}

function syncMarkers() {
  const counts = {}, cats = {}
  for (const { e } of visibleEvents()) {
    const locs = new Set(matchingSessions(e).map(s => s.loc).filter(Boolean))
    for (const l of locs) { counts[l] = (counts[l] || 0) + 1; cats[l] ||= e.group }
  }
  const active = state.sel?.loc
  for (const [id, m] of markers) {
    const place = m.loc.place
    const showPlace = place && placeVisible(place)
    const n = counts[id] || 0
    const visible = n > 0 || showPlace
    m.el.classList.toggle('is-hidden', !visible)
    m.el.classList.toggle('is-active', active === id)
    if (!visible) continue
    const kind = showPlace || (place && !n) ? place.type : 'etkinlik'
    const ico = kind === 'etkinlik' ? cats[id] : place?.type
    const sig = `${kind}|${ico}|${n}`
    if (m.sig === sig) continue
    m.sig = sig
    m.el.dataset.kind = kind
    m.el.querySelector('.pin__head').innerHTML = icon(ico) + (n ? `<b class="pin__badge">${n}</b>` : '')
  }
}

let zoomBand = ''
map.on('zoom', () => {
  const z = map.getZoom()
  const band = z < 11.5 ? 'far' : z >= 15.2 ? 'near' : 'mid'
  if (band === zoomBand) return
  zoomBand = band
  document.body.classList.toggle('z-far', band === 'far')
  document.body.classList.toggle('z-near', band === 'near')
})

// ─────────────────────────── panel: üst kısım
const listEl = $('list'), countEl = $('count'), cardEl = $('cardView'), listView = $('listView'), panel = $('panel')

$('cats').innerHTML = CHIPS.map(([k, l]) => `<button class="chip${k === 'all' ? ' is-on' : ''}" data-cat="${k}">${k === 'muze' || k === 'oren' ? `<i class="dot dot--${k}"></i>` : ''}${l}</button>`).join('')
$('dates').innerHTML = DATES.map(([k, l]) => `<button class="seg${k === 'all' ? ' is-on' : ''}" data-date="${k}">${l}</button>`).join('')

$('cats').addEventListener('click', ev => {
  const c = ev.target.closest('[data-cat]'); if (!c) return
  state.cat = c.dataset.cat
  $('cats').querySelectorAll('.chip').forEach(x => x.classList.toggle('is-on', x === c))
  refresh()
})
$('dates').addEventListener('click', ev => {
  const c = ev.target.closest('[data-date]'); if (!c) return
  state.date = c.dataset.date
  $('dates').querySelectorAll('.seg').forEach(x => x.classList.toggle('is-on', x === c))
  refresh()
})
let qTimer
$('q').addEventListener('input', ev => { clearTimeout(qTimer); qTimer = setTimeout(() => { state.q = ev.target.value.trim(); refresh() }, 120) })

$('tabs').addEventListener('click', ev => {
  if (ev.target.closest('[data-defter]')) return Defter.ac()
  const t = ev.target.closest('[data-tab]'); if (!t) return
  state.tab = t.dataset.tab
  $('tabs').querySelectorAll('.tab').forEach(x => x.classList.toggle('is-on', x === t))
  closeCard(); refresh()
  panel.classList.add('is-open')
})

function refresh() {
  document.body.dataset.tab = state.tab
  if (state.tab === 'takvim') renderTakvim()
  else if (state.tab === 'takip') renderTakip()
  else renderList()
  syncMarkers()
  updateTabBadge()
  const n = fActive()
  $('fcount').textContent = n; $('fcount').hidden = !n
  $('fbtn').classList.toggle('is-on', !!n)
}
function updateTabBadge() {
  const n = R.countUpcoming()
  $('takvimCount').textContent = n || ''
  $('takvimCount').hidden = !n
  const y = state.tab === 'takip' ? 0 : DATA.events.filter(T.isNew).length
  $('takipCount').textContent = y || ''
  $('takipCount').hidden = !y
}

// ─────────────────────────── liste
function dateTile(s) {
  const st = new Date(s.start)
  if (st < new Date()) return `<span class="row__date is-live"><i class="live"></i><small>açık</small></span>`
  return `<span class="row__date"><small>${fWd.format(st)}</small><b>${fDay.format(st)}</b><small>${fMon.format(st)}</small></span>`
}

const fKm = km => (km < 1 ? `${Math.round(km * 1000 / 50) * 50} m` : `${km.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} km`)
function eventRow(e, sessions, opts = {}) {
  const s = sessions[0]
  const saved = sessions.some(x => R.has(R.keyOf(e.id, x.start)))
  const more = sessions.length > 1 ? ` · +${sessions.length - 1} seans` : ''
  const time = new Date(s.start) > new Date() ? fTime.format(new Date(s.start)) + ' · ' : ''
  const km = F.yakin ? kmTo(s.v) : null
  const why = T.reasons(e)
  const isNew = opts.yeni ? opts.yeni.has(e.id) : T.isNew(e)
  const sold = sessions.every(x => x.soldOut)
  return `<li><button class="row" data-ev="${e.id}">
    ${dateTile(s)}
    <span class="row__txt"><strong>${isNew ? '<i class="ntag">Yeni</i>' : ''}${esc(e.title)}</strong>
      <em>${time}${esc(s.v?.name || 'Mekan belirsiz')}${km != null ? ` · ${fKm(km)}` : ''}${more}</em>
      <span class="row__tags">${opts.why && why.length
        ? `<span class="wtag">${icon('star')}${esc(why.map(f => f.ad).join(', '))}</span>`
        : `<span class="ctag ctag--${e.group}">${icon(e.category)}${CAT[e.category]}</span>`}${sold ? '<span class="otag otag--sold">Tükendi</span>' : ''}${e.priceFrom ? `<span class="otag">${e.priceFrom} ₺+</span>` : ''}${!opts.why && e.organizer && e.organizer !== 'İzmir Büyükşehir' ? `<span class="otag">${esc(e.organizer)}</span>` : ''}</span>
    </span>
    ${why.length && !opts.why ? `<span class="row__star" title="Takip ettiğin">${icon('star')}</span>` : ''}
    ${saved ? `<span class="row__bell" title="Hatırlatma kurulu">${icon('bell')}</span>` : ''}
  </button></li>`
}

function placeRow(p) {
  return `<li><button class="row" data-loc="p-${p.id}">
    <span class="row__ico row__ico--${p.type}">${icon(p.type)}</span>
    <span class="row__txt"><strong>${esc(p.name)}</strong><em>${TYPE_LABEL[p.type]} · ${esc(p.district)}</em></span>
  </button></li>`
}

let listCache = []
function renderList() {
  const evs = visibleEvents()
  const places = PLACES.filter(placeVisible)
  // önce tarihi belli olanlar, sonra şu an açık olan (sergi vb.) uzun süreli etkinlikler
  const now = new Date().toISOString()
  const soon = evs.filter(x => x.s[0].start > now), open = evs.filter(x => x.s[0].start <= now)
  listCache = [
    ...soon.map(x => eventRow(x.e, x.s)),
    ...(open.length ? [`<li class="sep">Şu an açık · ${open.length}</li>`, ...open.map(x => eventRow(x.e, x.s))] : []),
    ...(places.length && evs.length ? [`<li class="sep">Müzeler ve ören yerleri</li>`] : []),
    ...places.map(placeRow),
  ]
  countEl.textContent = [evs.length && `${evs.length} etkinlik`, places.length && `${places.length} yer`].filter(Boolean).join(' · ') || 'Sonuç yok'
  listEl.innerHTML = listCache.slice(0, 60).join('') || '<li class="empty">Bu filtrelere uyan bir şey yok.<br>Tarihi ya da kategoriyi genişletmeyi dene.</li>'
  listEl.scrollTop = 0
  rendered = 60
}
// uzun listeyi parça parça çiz (akıcılık için)
let rendered = 0
listEl.addEventListener('scroll', () => {
  if (rendered >= listCache.length) return
  if (listEl.scrollTop + listEl.clientHeight > listEl.scrollHeight - 400) {
    listEl.insertAdjacentHTML('beforeend', listCache.slice(rendered, rendered + 60).join(''))
    rendered += 60
  }
}, { passive: true })

listEl.addEventListener('click', ev => {
  const b = ev.target.closest('.row'); if (!b) return
  if (b.dataset.ev) openEvent(b.dataset.ev)
  else if (b.dataset.loc) openLoc(b.dataset.loc)
  else if (b.dataset.key) openSaved(b.dataset.key)
})

// ─────────────────────────── Takvimim
function renderTakvim() {
  const items = R.all()
  const up = items.filter(i => new Date(i.end || i.start) > new Date())
  const past = items.filter(i => new Date(i.end || i.start) <= new Date())
  countEl.innerHTML = up.length
    ? `${up.length} yaklaşan · <button class="linkbtn" id="icsAll">Hepsini takvime ekle</button>`
    : ''
  listEl.innerHTML = pushBanner('Hatırlatmaların telefonuna bildirim olarak gelsin — site kapalıyken de.') + (up.length
    ? up.map(savedRow).join('') + (past.length ? `<li class="sep">Geçmiş</li>${past.map(savedRow).join('')}` : '')
    : `<li class="empty">${icon('bell', 'empty__ico')}<b>Henüz hatırlatma yok</b><br>Bir etkinliğin seansındaki zil simgesine dokun; geri sayım burada görünür.</li>`)
  $('icsAll')?.addEventListener('click', () => R.downloadIcs(up, 'izmir-takvimim'))
  tickCountdowns()
}
function savedRow(it) {
  const st = new Date(it.start)
  return `<li><button class="row" data-key="${esc(it.key)}">
    <span class="row__date"><small>${fWd.format(st)}</small><b>${fDay.format(st)}</b><small>${fMon.format(st)}</small></span>
    <span class="row__txt"><strong>${esc(it.title)}</strong><em>${fTime.format(st)} · ${esc(it.venue || '')}</em>
      <span class="cd-chip" data-cd="${it.start}"></span></span>
  </button></li>`
}
function openSaved(key) {
  const it = R.get(key); if (!it) return
  if (EV[it.eventId]) openEvent(it.eventId)
  else openReminder(it.eventId, it.start, it)
}

// ─────────────────────────── Takip
function pushBanner(text) {
  if (!Push.supported() && !Push.isIOS) return ''
  if (Push.enabled()) {
    return `<li class="banner banner--on">${icon('bell')}<span>Telefon bildirimleri açık</span>
      <button class="linkbtn" data-push="test">Dene</button><button class="linkbtn muted-link" data-push="off">Kapat</button></li>`
  }
  if (Push.needsInstall()) {
    return `<li class="banner">${icon('bell')}<span>${text}<small>iPhone’da önce <b>Paylaş → Ana Ekrana Ekle</b>, sonra uygulamayı ana ekrandan açıp buradan bildirimleri aç.</small></span></li>`
  }
  return `<li class="banner">${icon('bell')}<span>${text}</span><button class="btn btn--main btn--sm" data-push="on">Bildirimleri aç</button></li>`
}

function renderTakip() {
  const follows = T.all()
  const yeni = new Set(DATA.events.filter(T.isNew).map(e => e.id))
  const now = Date.now()
  const evs = DATA.events.filter(T.matches)
    .map(e => ({ e, s: e.sessions.filter(s => sEnd(s) > now) })).filter(x => x.s.length)
    .sort((a, b) => (yeni.has(b.e.id) - yeni.has(a.e.id)) || a.s[0].start.localeCompare(b.s[0].start))
  countEl.textContent = follows.length ? `${follows.length} takip · ${evs.length} etkinlik${yeni.size ? ` · ${yeni.size} yeni` : ''}` : ''
  const chips = follows.length ? `<li class="fchips fchips--list">${follows.map(f =>
    `<span class="fchip is-on">${icon(f.tur)}${esc(f.ad)}<small>${T.TUR[f.tur]}</small><button data-unfollow="${esc(f.id)}" aria-label="Takibi bırak">×</button></span>`).join('')}</li>` : ''
  listEl.innerHTML = pushBanner('Takip ettiklerinin yeni etkinliği gelince telefonuna bildirim gelsin.') + chips + (evs.length
    ? evs.map(x => eventRow(x.e, x.s, { why: true, yeni })).join('')
    : follows.length
      ? '<li class="empty">Takip ettiklerinin şu an yaklaşan etkinliği yok.<br>Yeni bir şey eklenince burada ve bildirimde görünecek.</li>'
      : `<li class="empty">${icon('star', 'empty__ico')}<b>Henüz kimseyi takip etmiyorsun</b><br>Bir etkinliğe dokun; kartta oyuncuların, topluluğun ve sahnenin yanındaki <b>☆</b> ile takip et. Yeni oyunları burada ve bildirimle görürsün.</li>`)
  listEl.scrollTop = 0
  T.markSeen(DATA.events)
}

listEl.addEventListener('click', ev => {
  const u = ev.target.closest('[data-unfollow]')
  if (u) { ev.stopPropagation(); T.remove(u.dataset.unfollow); toast('Takip bırakıldı'); refresh(); return }
  const p = ev.target.closest('[data-push]')
  if (p) { ev.stopPropagation(); pushAction(p.dataset.push) }
}, true)

async function pushAction(act) {
  try {
    if (act === 'on') { toast('Bildirim izni isteniyor…'); await Push.enable(); toast('Bildirimler açıldı ✓ Deneme bildirimi gönderiliyor'); await Push.test() }
    if (act === 'off') { await Push.disable(); toast('Bildirimler kapatıldı') }
    if (act === 'test') { await Push.test(); toast('Deneme bildirimi gönderildi') }
  } catch (err) { toast(err.message || 'Bildirim açılamadı') }
  refresh()
}

// ─────────────────────────── filtre penceresi
const FIYAT = [[0, 'Hepsi'], [250, '250 ₺’ye kadar'], [500, '500 ₺’ye kadar'], [1000, '1000 ₺’ye kadar']]
const YAKIN = [[0, 'Hepsi'], [2, '2 km'], [5, '5 km'], [10, '10 km']]
function saveF() { localStorage.setItem(F_KEY, JSON.stringify(F)) }

function locate() {
  return new Promise((ok, no) => {
    if (!navigator.geolocation) return no(new Error('Konum desteklenmiyor'))
    navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => no(new Error('Konum alınamadı — izin verilmedi')), { enableHighAccuracy: false, timeout: 12000, maximumAge: 5 * 6e4 })
  })
}

function openFilters() {
  const draw = () => {
    sheet.innerHTML = `
      <div class="sheet__box" role="dialog" aria-label="Filtreler">
        <p class="eyebrow">Filtreler</p>
        <p class="label">Fiyat (en fazla)</p>
        <div class="opts">${FIYAT.map(([v, l]) => `<button class="opt${F.fiyat === v ? ' is-on' : ''}" data-f="fiyat" data-v="${v}">${l}</button>`).join('')}</div>
        <p class="label">Bana yakın</p>
        <div class="opts opts--4">${YAKIN.map(([v, l]) => `<button class="opt${F.yakin === v ? ' is-on' : ''}" data-f="yakin" data-v="${v}">${l}</button>`).join('')}</div>
        <p class="label">Diğer</p>
        <div class="opts">
          <button class="opt${F.takip ? ' is-on' : ''}" data-f="takip">${icon('star')} Takip ettiklerim</button>
          <button class="opt${F.tukenmeyen ? ' is-on' : ''}" data-f="tukenmeyen">Tükenenleri gizle</button>
        </div>
        <p class="hint">Fiyatı bilinmeyen etkinlikler (çoğu İzBB etkinliği) fiyat filtresinde listede kalır. Uzaklık kuş uçuşu; konumu belirsiz mekanlar uzaklık filtresinde gizlenir.</p>
        <div class="sheet__row">
          <button class="btn" data-act="reset">Temizle</button>
          <button class="btn btn--main" data-act="close">${visibleEvents().length} sonucu göster</button>
        </div>
        <button class="sheet__x" data-act="close" aria-label="Kapat">×</button>
      </div>`
  }
  draw()
  sheet.hidden = false
  requestAnimationFrame(() => sheet.classList.add('is-open'))
  sheet.onclick = async ev => {
    if (ev.target === sheet) return closeSheet()
    const act = ev.target.closest('[data-act]')?.dataset.act
    if (act === 'close') return closeSheet()
    if (act === 'reset') { Object.assign(F, F0); saveF(); refresh(); return draw() }
    const o = ev.target.closest('[data-f]'); if (!o) return
    const k = o.dataset.f
    if (k === 'fiyat') F.fiyat = +o.dataset.v
    if (k === 'takip' || k === 'tukenmeyen') F[k] = !F[k]
    if (k === 'yakin') {
      const v = +o.dataset.v
      if (v && !HERE) {
        o.textContent = 'Konum…'
        try { HERE = await locate() } catch (err) { toast(err.message); return draw() }
      }
      F.yakin = v
    }
    saveF(); refresh(); draw()
  }
}
$('fbtn').addEventListener('click', openFilters)

// ─────────────────────────── kartlar
const dirUrl = (lat, lng, q) => lat != null
  ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`

function showCard(html) {
  cardEl.innerHTML = html
  listView.hidden = true; cardEl.hidden = false; cardEl.scrollTop = 0
  panel.classList.add('is-open')
  tickCountdowns()
}
function closeCard() {
  state.sel = null
  cardEl.hidden = true; listView.hidden = false
  if (location.hash) history.replaceState(null, '', location.pathname)
  syncMarkers()
}

function openEvent(id) {
  const e = EV[id]; if (!e) return
  const now = Date.now()
  const upcoming = e.sessions.filter(s => sEnd(s) > now)
  const next = upcoming[0]
  const locId = next?.loc
  state.sel = { ev: id, loc: locId }
  history.replaceState(null, '', '#e=' + encodeURIComponent(id))
  const ongoing = next && new Date(next.start) < new Date()
  const multiVenue = new Set(upcoming.map(s => s.venue)).size > 1

  showCard(`
    <button class="back" data-back>← Geri</button>
    <div class="card__hero ${e.image ? '' : 'card__hero--' + e.group}">
      ${e.image ? `<img src="${esc(e.image)}" alt="" />` : icon(e.category, 'card__glyph')}
    </div>
    <div class="card__body">
      <p class="eyebrow">${icon(e.category)}${CAT[e.category]}${e.organizer ? ` · ${esc(e.organizer)}` : ''}</p>
      <h2>${esc(e.title)}</h2>
      ${next ? (ongoing
        ? `<div class="cd cd--live"><i class="live"></i> Şu an açık · ${esc(fDate.format(new Date(next.end || next.start)))} tarihine kadar</div>`
        : `<div class="cd" data-cd-big="${next.start}"></div>`) : ''}
      ${!multiVenue && next?.v ? venueBlock(next.v) : ''}
      ${followBlock(e, next)}
      <h3>${upcoming.length > 1 ? `Seanslar (${upcoming.length})` : 'Seans'}</h3>
      <ul class="sessions">${upcoming.slice(0, 12).map(s => sessionRow(e, s, multiVenue)).join('')}</ul>
      ${upcoming.length > 12 ? `<p class="muted">+${upcoming.length - 12} seans daha — tümü bilet sayfasında.</p>` : ''}
      ${e.desc ? `<p class="desc">${esc(e.desc)}</p>` : ''}
      <div class="actions">
        <a class="btn btn--main" href="${esc(e.url)}" target="_blank" rel="noopener">Bilet / detay</a>
        ${next?.v ? `<a class="btn" href="${dirUrl(next.v.approx ? null : next.v.lat, next.v.lng, `${next.v.name} ${next.v.address || ''}`)}" target="_blank" rel="noopener">Yol tarifi</a>` : ''}
        ${ongoing && next.v && !next.v.approx ? '<button class="btn" data-deftere="ev">Deftere ekle</button>' : ''}
      </div>
      <p class="source">${e.priceFrom ? `${e.priceFrom} ₺’den başlayan fiyatlarla · ` : ''}Kaynak: ${e.source === 'izbb' ? 'İzBB Kültürsanat' : 'Biletinial'}</p>
    </div>`)
  syncMarkers()
  const loc = LOCS.find(l => l.id === locId)
  if (loc) fly(loc)
}

function followChip(tur, val, ad, extra) {
  const on = T.has(T.idOf(tur, val))
  return `<button class="fchip${on ? ' is-on' : ''}" data-follow="${tur}" data-val="${esc(val)}" data-ad="${esc(ad)}"${extra ? ` data-venues="${esc(extra.join(','))}"` : ''}>
    ${icon(on ? 'star' : tur)}${esc(ad)}<small>${on ? 'takipte' : T.TUR[tur]}</small></button>`
}
function followBlock(e, s) {
  const chips = []
  for (const p of e.performers || []) chips.push(followChip('kisi', p, p))
  if (e.organizer && e.organizer !== 'İzmir Büyükşehir') chips.push(followChip('topluluk', e.organizer, e.organizer))
  const loc = LOCS.find(l => l.id === s?.loc)
  if (loc) chips.push(followChip('mekan', loc.id, loc.name, loc.venues))
  if (!chips.length) return ''
  return `<h3>Takip et</h3><div class="fchips">${chips.join('')}</div>`
}

function venueBlock(v) {
  return `<button class="venue" ${LOC_OF_VENUE[v.id] ? `data-loc="${LOC_OF_VENUE[v.id]}"` : ''}>
    ${icon('pin')}<span>${esc(v.name)}<small>${esc(v.address || '')}${v.approx ? ' · haritada konumu yaklaşık' : ''}</small></span></button>`
}

function sessionRow(e, s, showVenue) {
  const st = new Date(s.start)
  const key = R.keyOf(e.id, s.start)
  const on = R.has(key)
  const live = st < new Date()
  return `<li class="session">
    <span class="session__when"><b>${live ? 'Şu an açık' : fFull.format(st)}</b>${showVenue && s.v ? `<small>${esc(s.v.name)}</small>` : ''}${s.soldOut ? '<small class="sold">Tükendi</small>' : ''}${s.soon ? '<small>Satış yakında açılacak</small>' : ''}</span>
    ${s.url ? `<a class="mini-btn" href="${esc(s.url)}" target="_blank" rel="noopener">Bilet</a>` : ''}
    ${live ? '' : `<button class="bell${on ? ' is-on' : ''}" data-remind="${esc(e.id)}" data-start="${s.start}" title="Hatırlat">${icon('bell')}</button>`}
  </li>`
}

function openLoc(locId) {
  const loc = LOCS.find(l => l.id === locId); if (!loc) return
  state.sel = { loc: locId }
  const p = loc.place
  const now = Date.now()
  const evs = DATA.events.map(e => ({ e, s: e.sessions.filter(s => s.loc === locId && sEnd(s) > now) }))
    .filter(x => x.s.length).sort((a, b) => a.s[0].start.localeCompare(b.s[0].start))
  const v = loc.venues.map(id => DATA.venues[id]).find(Boolean)
  showCard(`
    <button class="back" data-back>← Geri</button>
    <div class="card__hero card__hero--${p ? p.type : 'mekan'}">${v?.image ? `<img src="${esc(v.image)}" alt="" />` : icon(p ? p.type : 'pin', 'card__glyph')}</div>
    <div class="card__body">
      <p class="eyebrow">${p ? `${TYPE_LABEL[p.type]} · ${esc(p.district)}` : 'Sahne · Mekan'}</p>
      <h2>${esc(p ? p.name : loc.name)}</h2>
      ${p?.desc ? `<p class="desc">${esc(p.desc)}</p>` : ''}
      ${!p && v?.address ? `<p class="muted">${esc(v.address)}</p>` : ''}
      ${evs.length ? `<h3>Burada yakında (${evs.length})</h3><ul class="list list--inner">${evs.map(x => eventRow(x.e, x.s)).join('')}</ul>` : (p ? '' : '<p class="muted">Yaklaşan etkinlik yok.</p>')}
      <div class="fchips fchips--card">${followChip('mekan', loc.id, p ? (p.short || p.name) : loc.name, loc.venues)}</div>
      <div class="actions"><a class="btn btn--main" href="${dirUrl(loc.lat, loc.lng)}" target="_blank" rel="noopener">Yol tarifi</a>
        <button class="btn" data-deftere="loc">Deftere ekle</button>${p ? `<button class="btn" data-damga="${p.id}">Damga bas</button>` : ''}</div>
    </div>`)
  syncMarkers()
  fly(loc)
}

cardEl.addEventListener('click', ev => {
  if (ev.target.closest('[data-back]')) return closeCard()
  const fo = ev.target.closest('[data-follow]')
  if (fo) {
    const { follow: tur, val, ad, venues } = fo.dataset
    const on = T.toggle(tur, val, ad, venues ? { venues: venues.split(',') } : {})
    if (on) T.absorb(DATA.events)
    fo.outerHTML = followChip(tur, val, ad, venues ? venues.split(',') : null)
    toast(on ? `★ ${ad} takipte — yeni etkinliği gelince ${Push.enabled() ? 'bildirim gelir' : 'Takip sekmesinde görünür'}` : `${ad} takibi bırakıldı`)
    return
  }
  const dm = ev.target.closest('[data-damga]'); if (dm) return Defter.karttanDamga(dm.dataset.damga)
  const df = ev.target.closest('[data-deftere]'); if (df) return deftereEkle(df.dataset.deftere)
  const bell = ev.target.closest('[data-remind]')
  if (bell) return openReminder(bell.dataset.remind, bell.dataset.start)
  const r = ev.target.closest('[data-ev]'); if (r) return openEvent(r.dataset.ev)
  const l = ev.target.closest('[data-loc]'); if (l) return openLoc(l.dataset.loc)
})

function deftereEkle(tur) {
  const loc = LOCS.find(l => l.id === state.sel?.loc)
  if (tur === 'loc') return loc && Defter.karttanEkle({ ad: loc.name, lat: loc.lat, lng: loc.lng, yer: loc.place?.id })
  const e = EV[state.sel?.ev], s = e?.sessions.find(x => sEnd(x) > Date.now())
  if (s?.v) Defter.karttanEkle({ lat: s.v.lat, lng: s.v.lng, bilet: { title: e.title, venue: s.v.name, tur: CAT[e.category], start: new Date().toISOString() } })
}

// ─────────────────────────── hatırlatma penceresi
const sheet = $('sheet')
function openReminder(eventId, start, snapshot) {
  const e = EV[eventId]
  const s = e?.sessions.find(x => x.start === start)
  const key = R.keyOf(eventId, start)
  const existing = R.get(key)
  const entry = snapshot || existing || {
    key, eventId, title: e.title, start, end: s?.end || null,
    venue: s?.v?.name || '', address: s?.v?.address || '', url: s?.url || e.url, image: e.image, alerts: R.DEFAULT_ALERTS,
    // anı defterindeki bilet için: etkinlik geçince veri dosyasından siliniyor
    tur: CAT[e.category], ...(s?.v && !s.v.approx ? { lat: s.v.lat, lng: s.v.lng } : {}),
  }
  const untilMin = (new Date(start) - Date.now()) / 6e4
  let alerts = [...(existing?.alerts || entry.alerts || R.DEFAULT_ALERTS)]
  if (!existing) {
    alerts = alerts.filter(m => m < untilMin)
    if (!alerts.length) alerts = [R.ALERT_OPTIONS.map(o => o.min).find(m => m < untilMin)].filter(Boolean)
  }
  sheet.innerHTML = `
    <div class="sheet__box" role="dialog" aria-label="Hatırlatma">
      <p class="eyebrow">${icon('bell')}Hatırlatma</p>
      <h2>${esc(entry.title)}</h2>
      <p class="muted">${esc(fFull.format(new Date(start)))}${entry.venue ? ' · ' + esc(entry.venue) : ''}</p>
      <div class="cd" data-cd-big="${start}"></div>
      <p class="label">Ne zaman hatırlatalım?</p>
      <div class="opts">${R.ALERT_OPTIONS.map(o => `<button class="opt${alerts.includes(o.min) ? ' is-on' : ''}" data-min="${o.min}" ${o.min > untilMin ? 'disabled' : ''}>${o.label}</button>`).join('')}</div>
      <button class="btn btn--main btn--wide" data-act="save">${existing ? 'Güncelle' : 'Hatırlatmayı kur'}</button>
      <div class="sheet__row">
        <button class="btn" data-act="ics">${icon('cal')} Takvime ekle</button>
        <a class="btn" data-act="gcal" target="_blank" rel="noopener">Google Takvim</a>
      </div>
      <p class="hint">${Push.enabled()
        ? 'Telefon bildirimleri açık: hatırlatma, site kapalıyken de telefonuna gelir.'
        : 'Bildirimler şu an yalnızca site açıkken gelir. Kesin hatırlatma için <b>Takvimim</b> sekmesinden telefon bildirimlerini aç ya da <b>Takvime ekle</b>.'}</p>
      ${existing ? '<button class="linkbtn danger" data-act="del">Hatırlatmayı kaldır</button>' : ''}
      <button class="sheet__x" data-act="close" aria-label="Kapat">×</button>
    </div>`
  const gcal = sheet.querySelector('[data-act="gcal"]')
  const cur = () => ({ ...entry, alerts: alerts.slice().sort((a, b) => b - a) })
  gcal.href = R.googleCalUrl(cur())
  sheet.hidden = false
  requestAnimationFrame(() => sheet.classList.add('is-open'))
  tickCountdowns()

  sheet.onclick = async ev => {
    if (ev.target === sheet) return closeSheet()
    const o = ev.target.closest('[data-min]')
    if (o) {
      const m = +o.dataset.min
      alerts = alerts.includes(m) ? alerts.filter(x => x !== m) : [...alerts, m]
      o.classList.toggle('is-on')
      return
    }
    const act = ev.target.closest('[data-act]')?.dataset.act
    if (act === 'close') closeSheet()
    if (act === 'save') {
      R.upsert(cur())
      const perm = await R.askPermission()
      toast(perm === 'granted' ? 'Hatırlatma kuruldu · Takvimim’e eklendi' : 'Takvimim’e eklendi · bildirim izni verilmedi, takvime eklemeyi unutma')
      closeSheet(); afterReminderChange()
    }
    if (act === 'ics') { R.upsert(cur()); R.downloadIcs([cur()], entry.title); afterReminderChange() }
    if (act === 'del') { R.remove(key); toast('Hatırlatma kaldırıldı'); closeSheet(); afterReminderChange() }
  }
}
function closeSheet() {
  sheet.classList.remove('is-open')
  setTimeout(() => { sheet.hidden = true; sheet.innerHTML = '' }, 220)
}
function afterReminderChange() {
  if (state.sel?.ev && !cardEl.hidden) {
    // sadece zil durumlarını güncelle, kartı yeniden çizme (kaydırma konumu korunur)
    cardEl.querySelectorAll('[data-remind]').forEach(b => b.classList.toggle('is-on', R.has(R.keyOf(b.dataset.remind, b.dataset.start))))
  }
  refresh()
}

// ─────────────────────────── geri sayımlar (saniyede bir, yalnız ekrandakiler)
function tickCountdowns() {
  document.querySelectorAll('[data-cd-big]').forEach(el => {
    const c = R.countdown(el.dataset.cdBig)
    el.innerHTML = c
      ? `<span><b>${c.d}</b>gün</span><span><b>${String(c.h).padStart(2, '0')}</b>saat</span><span><b>${String(c.m).padStart(2, '0')}</b>dk</span><span><b>${String(c.s).padStart(2, '0')}</b>sn</span>`
      : '<span class="cd__done">Başladı</span>'
  })
  document.querySelectorAll('[data-cd]').forEach(el => { el.textContent = R.countdownText(el.dataset.cd) })
}
setInterval(tickCountdowns, 1000)

// ─────────────────────────── toast
const toastEl = $('toast')
let toastT
function toast(msg) {
  toastEl.textContent = msg
  toastEl.classList.add('is-on')
  clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('is-on'), 3200)
}
R.setToast(toast)

// ─────────────────────────── kamera
let is3D = true
function fly(loc) {
  const far = Math.abs(loc.lat - 38.42) > 0.12 || Math.abs(loc.lng - 27.14) > 0.15
  const travel = distM({ lat: loc.lat, lng: loc.lng }, (({ lat, lng }) => ({ lat, lng }))(map.getCenter()))
  map.flyTo({
    center: [loc.lng, loc.lat],
    zoom: far ? 15 : 15.8,
    pitch: is3D ? 58 : 0,
    bearing: is3D ? map.getBearing() + (travel > 3000 ? 20 : 8) : 0,
    offset: isMobile() ? [0, -innerHeight * 0.25] : [195, 30],
    duration: Math.min(2600, 900 + travel / 12), curve: 1.4, essential: true,
  })
}
$('tilt').addEventListener('click', () => {
  is3D = !is3D
  $('tilt').textContent = is3D ? '3B' : '2B'
  map.easeTo({ pitch: is3D ? 55 : 0, bearing: is3D ? -24 : 0, duration: 800 })
  map.setTerrain(is3D ? { source: 'dem', exaggeration: 1.2 } : null)
})
$('home').addEventListener('click', () => {
  closeCard()
  map.flyTo({ ...HOME, pitch: is3D ? 55 : 0, bearing: is3D ? -24 : 0, offset: isMobile() ? [0, -80] : [190, 0], duration: 1800 })
})
$('handle').addEventListener('click', () => panel.classList.toggle('is-open'))
map.on('click', () => { if (isMobile()) panel.classList.remove('is-open') })
addEventListener('keydown', ev => { if (ev.key === 'Escape') sheet.hidden ? closeCard() : closeSheet() })

// ─────────────────────────── anı defteri
Defter.kur({
  map, maplibregl, esc, R, toast, isMobile, normTr, yerler: () => LOCS,
  mekanBul: ad => Object.values(DATA.venues).find(v => v.name === ad && v.lat != null && !v.approx),
})
$('ani').addEventListener('click', () => Defter.aniHaritasi())

// yeni sürüm yayınlandıysa haber ver (sekme/ana ekran uygulaması günlerce açık kalabiliyor)
let surumSoruldu = false
async function surumBak() {
  if (__SURUM__ === 'yerel' || surumSoruldu || document.hidden) return
  try {
    const { surum } = await (await fetch(`${import.meta.env.BASE_URL}surum.json`, { cache: 'no-store' })).json()
    if (surum === __SURUM__ || surumSoruldu) return
    surumSoruldu = true
    const b = document.createElement('div')
    b.className = 'surum'
    b.innerHTML = '<span>Yeni sürüm var</span><button>Yenile</button><button aria-label="Kapat">×</button>'
    b.children[1].onclick = () => location.reload()
    b.children[2].onclick = () => b.remove()
    document.body.append(b)
  } catch { /* çevrimdışı */ }
}
document.addEventListener('visibilitychange', surumBak)
setInterval(surumBak, 30 * 6e4)

// ─────────────────────────── başlat
const pushState = () => ({
  reminders: R.all().filter(i => new Date(i.start) > new Date())
    .map(({ key, eventId, title, start, venue, alerts }) => ({ key, eventId, title, start, venue, alerts })),
  follows: T.all().map(({ id, tur, ad, venues }) => ({ id, tur, ad, venues })),
})
Push.setup(pushState)
R.setPushOn(Push.enabled)
R.onChange(() => { updateTabBadge(); Push.scheduleSync() })
T.onChange(() => { updateTabBadge(); Push.scheduleSync() })

// bildirime dokununca: #e=<id> etkinliği, #takip takip sekmesini aç
function openFromHash(h) {
  const m = h.match(/#e=(.+)$/)
  if (m && EV[decodeURIComponent(m[1])]) { openEvent(decodeURIComponent(m[1])); return true }
  if (/#takip$/.test(h)) { closeCard(); $('tabs').querySelector('[data-tab="takip"]').click(); return true }
}
navigator.serviceWorker?.addEventListener('message', ev => { if (ev.data?.ac) openFromHash(ev.data.ac) })
addEventListener('hashchange', () => openFromHash(location.hash))
;(async () => {
  try { await loadData() } catch (err) { console.error(err); toast('Etkinlik verisi yüklenemedi') }
  buildLocations()
  for (const e of DATA.events) e.sessions.forEach(s => { s.loc = LOC_OF_VENUE[s.venue] || null })
  buildMarkers(); refresh()
  if (DATA.generatedAt) $('updated').textContent = `Güncellendi: ${tf({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(DATA.generatedAt))}`
  T.prune(DATA.events)
  T.markSeen([]) // ilk açılışta takip listesi boşsa "görülen" listesini başlat
  updateTabBadge()
  R.startTicker()
  if (F.yakin) locate().then(p => { HERE = p; refresh() }).catch(() => { F.yakin = 0; saveF(); refresh() })
  if (!openFromHash(location.hash)) map.flyTo({ ...HOME, offset: isMobile() ? [0, -80] : [190, 0], duration: 3600, curve: 1.2, essential: true })
})()
