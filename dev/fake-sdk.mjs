// Підробний Owlbear SDK для перевірки поза Owlbear (dev-server.mjs віддає його як /fake/sdk.js). Лише виклики, якими
// користуємося. Кімната живе в localStorage й ділиться між вкладками через BroadcastChannel: ГМ і гравець — дві вкладки.
// Поводиться не добріше за справжній: ≈10 записів за секунду, межа кімнати 16 000 байтів, події приходять із затримкою.
import { STORAGE_PREFIX } from './lib/config.mjs'
const as = sessionStorage.getItem('fake-as') || 'gm', theme = sessionStorage.getItem('fake-theme') || 'dark'
const KEY = 'fake-room', host = window.parent.__room || { open() {}, close() {}, setHeight() {}, onOpen() {}, setMenu() {}, isMenuOpen: () => false, toast() {} }
const real = window.localStorage, clone = x => JSON.parse(JSON.stringify(x))
// «окремий браузер» на кожного: особисті ключі розширення з префіксом ролі
Object.defineProperty(window, 'localStorage', { configurable: true, value: {
  getItem: k => real.getItem(k.startsWith(STORAGE_PREFIX) ? as + ':' + k : k), setItem: (k, v) => real.setItem(k.startsWith(STORAGE_PREFIX) ? as + ':' + k : k, v),
} })
const load = () => JSON.parse(real.getItem(KEY) || '{}')
const bc = new BroadcastChannel('fake-room'), roomCbs = new Set(), playerCbs = new Set()
// читаємо після паузи: запис сусідньої вкладки доходить у localStorage пізніше за сигнал BroadcastChannel
const fire = () => setTimeout(() => { const m = load(); roomCbs.forEach(f => f(clone(m))) }, 30)
let role = as === 'gm' ? 'GM' : 'PLAYER'
bc.onmessage = e => { if (e.data === 'room') fire() }
window.__fake = { load, set role(r) { role = r } }
let stamps = [], drop = 0
window.__fake.dropNext = n => { drop = n }
export default {
  onReady: f => setTimeout(f, 0),
  player: { getRole: async () => role, onChange: f => { playerCbs.add(f); return () => playerCbs.delete(f) } },
  room: {
    getMetadata: async () => clone(load()),
    async setMetadata(patch) {
      const t = Date.now(); stamps = stamps.filter(x => t - x < 1000)
      if (stamps.length >= 10) throw { error: { name: 'RateLimitHit', message: 'Too many requests' } }
      stamps.push(t)
      if (drop > 0) { drop--; return }
      const next = { ...load(), ...clone(patch) }
      if (new TextEncoder().encode(JSON.stringify(next)).length > 16000) return   // мовчки, як справжній
      real.setItem(KEY, JSON.stringify(next)); fire(); bc.postMessage('room')
    },
    onMetadataChange: f => { roomCbs.add(f); return () => roomCbs.delete(f) },
  },
  notification: { show: async t => host.toast(t) },
  theme: { getTheme: async () => ({ mode: theme.toUpperCase() }), onChange: () => () => {} },
  viewport: { getWidth: async () => window.parent.innerWidth, getHeight: async () => window.parent.innerHeight },
  action: { isOpen: async () => host.isMenuOpen(), close: async () => host.setMenu(false), onOpenChange: f => { host.onOpen(f); return () => {} } },
  popover: { open: async p => host.open(p), close: async id => host.close(id), setHeight: async (id, h) => host.setHeight(id, h) },
}
