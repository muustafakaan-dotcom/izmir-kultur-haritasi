// Telefon bildirimleri (Web Push). Sunucu: push/worker.js (Cloudflare).
// Site kapalıyken de gelir. iPhone'da yalnızca ana ekrana eklenmiş uygulamada çalışır (iOS 16.4+).

export const SERVER = 'https://izmir-kultur-bildirim.kayip-kita-app.workers.dev'
const ON = 'ikh.push.v1'
const BASE = import.meta.env.BASE_URL

export const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
// iPhone'da tarayıcı sekmesinde push yok: önce ana ekrana eklenmeli
export const needsInstall = () => isIOS && !standalone()
export const enabled = () => localStorage.getItem(ON) === '1' && supported() && Notification.permission === 'granted'

const b64uDec = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0))
const sameKey = (a, b) => a && b && a.byteLength === b.byteLength && new Uint8Array(a).every((x, i) => x === b[i])

let getState = () => ({})
export function setup(stateFn) {
  getState = stateFn
  if (!('serviceWorker' in navigator)) return
  navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE }).catch(err => console.warn('sw', err))
  // açılışta bir kez eşitle (başka cihazda değişiklik yoksa bile abonelik tazelenir)
  if (localStorage.getItem(ON) === '1') setTimeout(() => sync().catch(() => {}), 4000)
}

async function subscription() {
  const reg = await navigator.serviceWorker.getRegistration(BASE)
  return reg ? reg.pushManager.getSubscription() : null
}

export async function enable() {
  if (!supported()) throw new Error('Bu tarayıcı bildirim desteklemiyor')
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Bildirim izni verilmedi')
  const { key } = await (await fetch(`${SERVER}/anahtar`)).json()
  const appKey = b64uDec(key)
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (sub && !sameKey(sub.options?.applicationServerKey, appKey)) { await sub.unsubscribe(); sub = null }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appKey })
  localStorage.setItem(ON, '1')
  await sync()
}

export async function disable() {
  localStorage.removeItem(ON)
  const sub = await subscription().catch(() => null)
  if (!sub) return
  await fetch(`${SERVER}/abone`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {})
  await sub.unsubscribe().catch(() => {})
}

export async function sync() {
  if (localStorage.getItem(ON) !== '1') return
  const sub = await subscription()
  if (!sub) { localStorage.removeItem(ON); return }
  const r = await fetch(`${SERVER}/abone`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sub: sub.toJSON(), ...getState() }),
  })
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'sunucu hatası')
}

let timer
export function scheduleSync() {
  if (localStorage.getItem(ON) !== '1') return
  clearTimeout(timer)
  timer = setTimeout(() => sync().catch(err => console.warn('push sync', err)), 1200)
}

export async function test() {
  const sub = await subscription()
  if (!sub) throw new Error('Abonelik yok')
  const r = await (await fetch(`${SERVER}/dene`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) })).json()
  if (!r.ok) throw new Error(r.error || `gönderilemedi (${r.status})`)
}
