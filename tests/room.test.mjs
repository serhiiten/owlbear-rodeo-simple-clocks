// Синхронізація: два клієнти на одній підробній кімнаті.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRoom } from '../ext/lib/room.mjs'
import { readRoom } from '../ext/lib/store.mjs'

const wait = ms => new Promise(ok => setTimeout(ok, ms))
function table() {
  const t = { meta: {}, cbs: new Set(), drop: 0, limit: 0, writes: 0, delay: 1 }
  t.client = (o = {}) => {
    const errors = [], OBR = { room: {
      getMetadata: async () => { await wait(t.delay); return structuredClone(t.meta) },
      setMetadata: async p => {
        if (t.limit > 0) { t.limit--; throw { error: { name: 'RateLimitHit', message: 'Too many requests' } } }
        t.writes++
        if (t.drop > 0) { t.drop--; return }
        t.meta = { ...t.meta, ...structuredClone(p) }
        const m = structuredClone(t.meta); setTimeout(() => t.cbs.forEach(f => f(m)), 5)
      },
      onMetadataChange: f => { t.cbs.add(f); return () => t.cbs.delete(f) },
    } }
    const room = createRoom({ OBR, gap: 10, retries: [5, 10], verifyMs: 25, holdMs: 80, onError: e => errors.push(e.name || e), ...o })
    return Object.assign(room, { errors, vals: () => room.view().clocks.map(c => c.f) })
  }
  return t
}
const add = (u, t = 1) => ({ type: 'add', u, s: u, n: 12, t })

test('зміна одного видна всім', async () => {
  const t = table(), a = t.client(), b = t.client(); await a.start(); await b.start()
  a.push(add('aaaaaa')); a.push({ type: 'set', u: 'aaaaaa', f: 3 })
  assert.deepEqual(a.vals(), [3], 'у себе — одразу, до відповіді Owlbear')
  await a.flush(); await wait(20)
  assert.deepEqual(b.vals(), [3])
})
test('швидкі «+» не губляться і йдуть малою кількістю записів', async () => {
  const t = table(), a = t.client(); await a.start(); a.push(add('aaaaaa'))
  for (let i = 0; i < 9; i++) a.push({ type: 'inc', u: 'aaaaaa', d: 1 })
  await a.flush(); await wait(60)
  assert.deepEqual(a.vals(), [9]); assert.ok(t.writes <= 3, String(t.writes)); assert.deepEqual(a.errors, [])
})
test('двоє водночас правлять різні годинники: обидві зміни на місці', async () => {
  const t = table(), a = t.client(), b = t.client(); await a.start(); await b.start()
  a.push(add('aaaaaa', 1)); a.push(add('bbbbbb', 2)); await a.flush(); await wait(20)
  a.push({ type: 'inc', u: 'aaaaaa', d: 1 }); b.push({ type: 'inc', u: 'bbbbbb', d: 1 })
  await Promise.all([a.flush(), b.flush()]); await wait(60)
  assert.deepEqual([a.vals(), b.vals()], [[1, 1], [1, 1]]); assert.deepEqual([...a.errors, ...b.errors], [])
})
test('двоє тиснуть «+» на той самий годинник не в одну мить: +2', async () => {
  const t = table(), a = t.client(), b = t.client(); await a.start(); await b.start()
  a.push(add('aaaaaa')); await a.flush(); await wait(20)
  a.push({ type: 'inc', u: 'aaaaaa', d: 1 }); await wait(4); b.push({ type: 'inc', u: 'aaaaaa', d: 1 })
  await Promise.all([a.flush(), b.flush()]); await wait(60)
  assert.deepEqual([a.vals(), b.vals()], [[2], [2]])
})
test('в ту саму мить на той самий: клієнти сходяться на одному значенні й без помилок', async () => {
  const t = table(), a = t.client(), b = t.client(); await a.start(); await b.start()
  a.push(add('aaaaaa')); await a.flush(); await wait(20)
  a.push({ type: 'inc', u: 'aaaaaa', d: 1 }); b.push({ type: 'inc', u: 'aaaaaa', d: 1 })
  await Promise.all([a.flush(), b.flush()]); await wait(120)
  assert.deepEqual(a.vals(), b.vals()); assert.deepEqual([...a.errors, ...b.errors], [])
})
test('один видалив, другий тисне «+»: годинник не воскресає', async () => {
  const t = table(), a = t.client(), b = t.client(); await a.start(); await b.start()
  a.push(add('aaaaaa')); await a.flush(); await wait(20)
  a.push({ type: 'del', u: 'aaaaaa' }); await wait(4); b.push({ type: 'inc', u: 'aaaaaa', d: 1 })
  await Promise.all([a.flush(), b.flush()]); await wait(60)
  assert.deepEqual([a.vals(), b.vals(), readRoom(t.meta).clocks], [[], [], []])
})
test('мовчазна втрата: один повтор рятує; двічі поспіль — помилка й справжній стан', async () => {
  const t = table(), a = t.client(); await a.start(); a.push(add('aaaaaa')); await a.flush(); await wait(40)
  t.drop = 1; a.push({ type: 'inc', u: 'aaaaaa', d: 1 }); await wait(120)
  assert.equal(readRoom(t.meta).clocks[0].f, 1); assert.deepEqual(a.errors, [])
  t.drop = 2; a.push({ type: 'inc', u: 'aaaaaa', d: 1 }); await wait(150)
  assert.deepEqual(a.errors, ['NotWritten']); assert.deepEqual(a.vals(), [1])
})
test('«Too many requests»: повторює й дописує; вичерпав повтори — помилка', async () => {
  const t = table(), a = t.client(); await a.start()
  t.limit = 2; a.push(add('aaaaaa')); await a.flush(); assert.equal(readRoom(t.meta).clocks.length, 1); assert.deepEqual(a.errors, [])
  t.limit = 9; a.push({ type: 'inc', u: 'aaaaaa', d: 1 }); await a.flush(); assert.equal(a.errors.length, 1); assert.deepEqual(a.vals(), [0])
})
test('кімната повна чужих даних: не пишемо, кажемо', async () => {
  const t = table(), a = t.client(); t.meta = { other: 'x'.repeat(15890) }; await a.start()
  a.push(add('aaaaaa')); await a.flush()
  assert.deepEqual(a.errors, ['TooBig']); assert.equal(t.writes, 0); assert.deepEqual(a.vals(), [])
})
test('пачка із завеликою дією: решта записана, помилка одна', async () => {
  const t = table(), a = t.client(); await a.start(); a.push(add('aaaaaa')); await a.flush(); await wait(40)
  t.meta.other = 'x'.repeat(15860 - JSON.stringify({ ...t.meta, other: '' }).length)
  a.push({ type: 'inc', u: 'aaaaaa', d: 1 }); a.push({ type: 'inc', u: 'aaaaaa', d: 1 }); a.push({ ...add('bbbbbb'), s: 'я'.repeat(100) }); a.push({ type: 'inc', u: 'aaaaaa', d: 1 })
  await a.flush(); await wait(60)
  assert.deepEqual(a.errors, ['TooBig']); assert.deepEqual(readRoom(t.meta).clocks.map(c => c.f), [3]); assert.deepEqual(a.vals(), [3])
})
test('новіша версія записала поверх нашого: повтор її не затирає', async () => {
  const t = table(), a = t.client(); await a.start(); a.push(add('aaaaaa')); await a.flush()
  const k = Object.keys(t.meta)[0]; t.meta = { ...t.meta, [k]: { v: 2 } }
  await wait(80); a.push({ type: 'inc', u: 'aaaaaa', d: 1 }); await a.flush(); await wait(60)
  assert.deepEqual(t.meta[k], { v: 2 }); assert.deepEqual(a.errors, []); assert.equal(a.view().stale, true)
})
