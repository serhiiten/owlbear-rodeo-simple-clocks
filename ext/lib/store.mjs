// Дані годинників у metadata кімнати: чисті функції без OBR і DOM.
// Кімнату читає й пише кожен гість, замка на даних Owlbear не має. Тому все прочитане проходить чистку, а дозвіл ГМа —
// правило наших сторінок, а не захист.
//
// Кожен годинник — окремий ключ-комірка (…/c0 … /c19): setMetadata зливає ключі, тож двоє, що правлять різні годинники,
// не затирають одне одного. Видалений годинник лишає в комірці позначку {v, r, x:1}: номер зміни r у комірці лише росте,
// і запізнілий «+» не воскрешає видалене. Комірка з позначкою вільна для нового годинника.
import { NS } from './config.mjs'

export const MAX = 20
export const SIZES = [4, 6, 8, 10, 12]
export const NAME_MAX = 100
export const DESIGNS = ['classic', 'funk']
export const CFG = NS + '/cfg'
export const slotKey = i => `${NS}/c${i}`
export const KEYS = [CFG, ...Array.from({ length: MAX }, (_, i) => slotKey(i))]

// ≈16 000 байтів — межа metadata кімнати НА ВСІ розширення разом (вимір попереднього проєкту автора, 2026-11-26).
// Запис понад межу Owlbear іноді мовчки губить, тож перевіряємо самі. 100 байтів — запас.
export const ROOM_MAX = 15900
const enc = new TextEncoder()
export const bytes = x => enc.encode(JSON.stringify(x === undefined ? null : x)).length
/** Запис, що не збільшує кімнату, дозволено завжди: інакше з переповненої кімнати нічого не видалити. */
export const roomFits = (room, patch) => { const n = bytes({ ...room, ...patch }); return n <= ROOM_MAX || n <= bytes(room) }

/** Назва: без керівних символів і зайвих пробілів, до 100 знаків разом із пробілами (емодзі не ріжеться навпіл). */
export function cleanName(s) {
  const flat = String(s ?? '').replace(/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]+/gu, ' ').replace(/\s+/g, ' ').trim()
  return [...flat].slice(0, NAME_MAX).join('').trim()
}

const ID = /^[a-z0-9]{6,16}$/
export function newId(rand = Math.random) {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789'
  return Array.from({ length: 10 }, () => abc[Math.floor(rand() * abc.length)]).join('')
}

const obj = m => !!m && typeof m === 'object' && !Array.isArray(m) && m.v === 1
/** Запис новішої версії розширення: читати його не вміємо, писати поверх не можна. */
export const isNewer = m => !!m && typeof m === 'object' && Number.isInteger(m.v) && m.v > 1
/** Чи є в кімнаті хоч один такий запис: тоді ця сторінка застаріла й лише показує. */
export const isStale = room => KEYS.some(k => isNewer((room || {})[k]))
/** Номер зміни запису; 0 — запису немає або він зламаний; запис новішої версії свіжіший за будь-який наш. */
export const revOf = m => isNewer(m) ? Infinity : obj(m) && Number.isSafeInteger(m.r) && m.r > 0 && m.r < 2 ** 50 ? m.r : 0

/** Комірка → {u, t, s, n, f} або null (порожня, видалена, зламана). */
export function readClock(m) {
  if (isNewer(m) || !revOf(m) || m.x) return null
  if (typeof m.u !== 'string' || !ID.test(m.u) || typeof m.s !== 'string' || !SIZES.includes(m.n)) return null
  if (!Number.isInteger(m.f) || m.f < 0 || m.f > m.n) return null
  return { u: m.u, t: Number.isFinite(m.t) ? m.t : 0, s: cleanName(m.s), n: m.n, f: m.f }
}
/** Налаштування столу. Дозвіл гравцям редагувати типово ввімкнено. */
export function readConfig(m) {
  const ok = !isNewer(m) && revOf(m) > 0
  return { allow: ok && typeof m.a === 'boolean' ? m.a : true, design: ok && DESIGNS.includes(m.d) ? m.d : 'classic' }
}
export function readRoom(room) {
  const clocks = [], seen = new Set()
  for (let i = 0; i < MAX; i++) {
    const c = readClock((room || {})[slotKey(i)])
    if (c && !seen.has(c.u)) { seen.add(c.u); clocks.push({ ...c, slot: i }) }
  }
  clocks.sort((a, b) => a.t - b.t || a.slot - b.slot)
  return { ...readConfig((room || {})[CFG]), clocks, stale: isStale(room) }
}

const clamp = (v, n) => Math.max(0, Math.min(n, v))
/**
 * Дії поверх свіжої кімнати → patch для setMetadata. Дія, якій уже нема до чого (годинник видалили), нічого не пише.
 *   {type:'add', u, t, s, n} {type:'inc', u, d} {type:'set', u, f} {type:'edit', u, s, n} {type:'del', u}
 *   {type:'cfg', a?, d?} {type:'raw', patch} — повтор запису, який не дійшов
 */
export function applyOps(room, ops) {
  if (isStale(room)) return {}
  const cur = { ...(room || {}) }, patch = {}
  const put = (k, v) => { cur[k] = patch[k] = { v: 1, r: revOf(cur[k]) + 1, ...v } }
  const slots = Array.from({ length: MAX }, (_, i) => slotKey(i))
  const find = u => slots.find(k => { const c = readClock(cur[k]); return c && c.u === u })
  for (const o of ops) {
    if (o.type === 'raw') { for (const [k, v] of Object.entries(o.patch)) if (revOf(cur[k]) < v.r) cur[k] = patch[k] = v; continue }
    if (o.type === 'cfg') {
      const c = readConfig(cur[CFG])
      put(CFG, { a: typeof o.a === 'boolean' ? o.a : c.allow, d: DESIGNS.includes(o.d) ? o.d : c.design })
      continue
    }
    const k = find(o.u)
    if (o.type === 'add') {
      if (k) continue
      const free = slots.filter(x => !readClock(cur[x]))
      // комірка з id, а не перша вільна: двоє, що створюють водночас, майже напевно візьмуть різні
      if (free.length) put(free[parseInt(o.u.slice(0, 6), 36) % free.length], { u: o.u, t: o.t, s: cleanName(o.s), n: o.n, f: 0 })
      continue
    }
    if (!k) continue
    const { slot, ...c } = readClock(cur[k])
    if (o.type === 'del') put(k, { x: 1 })
    else if (o.type === 'edit') put(k, { ...c, s: cleanName(o.s), n: o.n, f: clamp(c.f, o.n) })
    else {
      const f = clamp(o.type === 'inc' ? c.f + o.d : o.f, c.n)
      if (f !== c.f) put(k, { ...c, f })
    }
  }
  return patch
}
/** Те саме, але дію, що не влазить у кімнату, пропускаємо, а решту пачки пишемо. → {patch, skipped} */
export function fitOps(room, ops) {
  let patch = {}, skipped = 0
  for (const o of ops) {
    const cur = { ...(room || {}), ...patch }, step = applyOps(cur, [o])
    if (roomFits(cur, step)) patch = { ...patch, ...step }
    else skipped++
  }
  return { patch, skipped }
}
