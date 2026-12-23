// Господар даних кімнати: єдиний шлях запису. Дія одразу видна тут (view), а в Owlbear іде чергою.
// - Перед записом читаємо свіжу кімнату й накладаємо на неї ДІЇ, а не готовий стан: «+» двох гравців дає +2.
// - Між записами пауза gap; на «Too many requests» — повтори. Числа 200 / 500, 1000, 2000 / 600 мс — з попереднього
//   проєкту автора (межа Owlbear там виміряна: ≈10 записів за секунду).
// - Owlbear іноді мовчки губить запис: через verifyMs дивимося, чи він на місці; ні — один повтор, далі onError.
// - Поки наш запис летить, запізніла подія зі старішим номером зміни його не відкочує (mine).
// Одне лишається за платформою: «запиши, лише якщо ніхто не змінив» немає, тож два кліки по ТОМУ САМОМУ годиннику в ту
// саму мить (частки секунди) можуть дати +1 замість +2.
import { applyOps, readRoom, revOf, roomFits } from './store.mjs'

export const isRateLimit = e => /too many requests|ratelimit/i.test(String((e && (e.message || (e.error && (e.error.message || e.error.name)))) || e || ''))

export function createRoom({ OBR, onChange = () => {}, onError = () => {}, gap = 200, retries = [500, 1000, 2000], verifyMs = 600, holdMs = 1500, now = () => Date.now(), setT = (f, ms) => setTimeout(f, ms) } = {}) {
  let meta = {}, ops = [], running = false, sending = false, held = null, last = -Infinity, idle = []
  const mine = new Map()   // ключ → {val, until}: наш останній запис, поки його не видно в подіях
  const sleep = ms => new Promise(ok => setT(ok, ms))

  function overlay(m) {
    const out = { ...(m || {}) }
    for (const [k, x] of mine) {
      if (now() > x.until) mine.delete(k)
      else if (revOf(out[k]) < x.val.r) out[k] = x.val
    }
    return out
  }
  const view = () => { const m = overlay(meta); return readRoom({ ...m, ...applyOps(m, ops) }) }
  const emit = () => onChange(view())

  function receive(m) { if (sending) held = m || {}; else { meta = m || {}; emit() } }

  function verify(patch, again) {
    if (!verifyMs) return
    setT(async () => {
      try {
        const cur = (await OBR.room.getMetadata()) || {}
        const lost = Object.keys(patch).filter(k => revOf(cur[k]) < patch[k].r && mine.get(k)?.val === patch[k])
        if (!lost.length) return
        lost.forEach(k => mine.delete(k))   // інакше наша ж копія виглядала б як уже записана
        if (again) return push({ type: 'raw', patch: Object.fromEntries(lost.map(k => [k, patch[k]])) })
        meta = cur; emit(); onError({ name: 'NotWritten' })
      } catch (e) { onError(e) }
    }, verifyMs)
  }

  async function run() {
    running = true
    while (ops.length) {
      const wait = last + gap - now()
      if (wait > 0) await sleep(wait)
      const batch = ops.slice()
      let err = null
      sending = true
      for (let i = 0; ; i++) {
        try {
          const fresh = overlay(await OBR.room.getMetadata())
          const patch = applyOps(fresh, batch)
          if (!Object.keys(patch).length) { meta = fresh; break }
          if (!roomFits(fresh, patch)) { err = { name: 'TooBig' }; break }
          last = now()
          await OBR.room.setMetadata(patch)
          meta = { ...fresh, ...patch }
          for (const [k, val] of Object.entries(patch)) mine.set(k, { val, until: now() + holdMs })
          verify(patch, !batch.some(o => o.type === 'raw'))
          break
        } catch (e) {
          if (isRateLimit(e) && i < retries.length) { await sleep(retries[i]); continue }
          err = e; break
        }
      }
      ops = ops.slice(batch.length)
      sending = false
      if (held) { meta = held; held = null }
      emit()
      if (err) onError(err)
    }
    running = false
    idle.splice(0).forEach(ok => ok())
  }
  function push(op) { ops = [...ops, op]; emit(); if (!running) run() }

  return {
    async start() {
      const off = OBR.room.onMetadataChange(receive)
      receive(await OBR.room.getMetadata())
      return off
    },
    push, view,
    /** Проміс «усе записано»: чекаємо його перед закриттям вікна, бо потім Owlbear сторінку вже не слухає. */
    flush: () => running || ops.length ? new Promise(ok => idle.push(ok)) : Promise.resolve(),
  }
}
