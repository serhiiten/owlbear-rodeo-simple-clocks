import test from 'node:test'
import assert from 'node:assert/strict'
import { applyOps, readRoom, cleanName, slotKey, CFG, MAX, NAME_MAX, bytes, ROOM_MAX, roomFits, fitOps } from '../ext/lib/store.mjs'

const run = (room, ...ops) => ({ ...room, ...applyOps(room, ops) })
const add = (u, s = 'Варта', n = 6, t = 1) => ({ type: 'add', u, s, n, t })

test('назва: до 100 знаків із пробілами, без керівних символів, емодзі ціле', () => {
  assert.equal([...cleanName('я'.repeat(150))].length, NAME_MAX)
  assert.equal(cleanName('  Варта \n\t здіймає   тривогу '), 'Варта здіймає тривогу')
  assert.equal(cleanName('a'.repeat(99) + '🔥🔥'), 'a'.repeat(99) + '🔥')
  assert.equal(cleanName('a\u202eb'), 'a b')
  assert.equal(cleanName(null), '')
})
test('створити, додати, прибрати, поставити, межі 0…n', () => {
  let r = run({}, add('aaaaaa'))
  assert.deepEqual(readRoom(r).clocks.map(c => [c.s, c.n, c.f]), [['Варта', 6, 0]])
  r = run(r, { type: 'inc', u: 'aaaaaa', d: -1 }); assert.equal(readRoom(r).clocks[0].f, 0)
  r = run(r, { type: 'set', u: 'aaaaaa', f: 5 }, { type: 'inc', u: 'aaaaaa', d: 1 }, { type: 'inc', u: 'aaaaaa', d: 1 })
  assert.equal(readRoom(r).clocks[0].f, 6)
})
test('зменшення кількості поділок обрізає заповнене', () => {
  const r = run({}, add('aaaaaa', 'x', 12), { type: 'set', u: 'aaaaaa', f: 9 }, { type: 'edit', u: 'aaaaaa', s: 'y', n: 4 })
  assert.deepEqual(readRoom(r).clocks.map(c => [c.s, c.n, c.f]), [['y', 4, 4]])
})
test('видалений годинник не воскресає від запізнілого «+», комірка знову вільна', () => {
  let r = run({}, add('aaaaaa'), { type: 'del', u: 'aaaaaa' })
  assert.equal(readRoom(r).clocks.length, 0)
  assert.deepEqual(applyOps(r, [{ type: 'inc', u: 'aaaaaa', d: 1 }]), {})
  for (let i = 0; i < MAX; i++) r = run(r, add('bbbbb' + i.toString(36), 'n' + i, 4, i))
  assert.equal(readRoom(r).clocks.length, MAX)
  assert.deepEqual(readRoom(r).clocks.map(c => c.s), Array.from({ length: MAX }, (_, i) => 'n' + i), 'порядок створення')
  assert.deepEqual(applyOps(r, [add('zzzzzz')]), {}, 'двадцять перший не створюється')
})
test('дозвіл гравцям типово ввімкнено; дизайн і дозвіл міняються окремо', () => {
  assert.equal(readRoom({}).allow, true)
  let r = run({}, { type: 'cfg', a: false }); r = run(r, { type: 'cfg', d: 'funk' })
  assert.deepEqual([readRoom(r).allow, readRoom(r).design], [false, 'funk'])
  assert.deepEqual([readRoom({ [CFG]: 'сміття' }).allow, readRoom({ [CFG]: 'сміття' }).design], [true, 'classic'])
})
test('зламані записи не валять вікно', () => {
  const ok = applyOps({}, [add('aaaaaa')]), good = Object.values(ok)[0]
  for (const bad of [null, 5, 'x', [], {}, { ...good, n: 7 }, { ...good, f: 99 }, { ...good, u: '<b>' }, { ...good, r: -1 }, { ...good, s: 1 }]) assert.equal(readRoom({ [slotKey(0)]: bad }).clocks.length, 0)
})
test('найгірший випадок (20 назв по 100 знаків) влазить у кімнату', () => {
  for (const ch of ['я', '🔥']) {
    let r = {}
    for (let i = 0; i < MAX; i++) r = run(r, { ...add('ccccc' + i.toString(36), ch.repeat(100), 12, Date.now()) })
    assert.equal(readRoom(r).clocks.length, MAX)
    assert.ok(bytes(r) < ROOM_MAX, `${ch}: ${bytes(r)}`)
  }
  assert.equal(roomFits({ other: 'x'.repeat(15800) }, applyOps({}, [add('aaaaaa', 'я'.repeat(100))])), false)
})
test('повна кімната: видалити й зменшити можна, додати — ні', () => {
  let r = run({}, add('aaaaaa', 'x'), add('bbbbbb'))
  r.other = 'x'.repeat(ROOM_MAX + 95 - bytes({ ...r, other: '' }))
  assert.ok(bytes(r) > ROOM_MAX)
  const del = fitOps(r, [{ type: 'del', u: 'aaaaaa' }])
  assert.ok(bytes({ ...r, ...del.patch }) > ROOM_MAX, 'і після видалення понад межу')
  assert.equal(del.skipped, 0); assert.deepEqual(readRoom({ ...r, ...del.patch }).clocks.map(c => c.u), ['bbbbbb'])
  assert.deepEqual(fitOps(r, [add('dddddd')]), { patch: {}, skipped: 1 })
})
test('завелика дія не забирає з собою решту пачки', () => {
  let r = run({}, add('aaaaaa'))
  r.other = 'x'.repeat(ROOM_MAX - 40 - bytes({ ...r, other: '' }))
  const { patch, skipped } = fitOps(r, [{ type: 'inc', u: 'aaaaaa', d: 1 }, add('bbbbbb', 'я'.repeat(100)), { type: 'inc', u: 'aaaaaa', d: 1 }])
  assert.equal(skipped, 1); assert.deepEqual(readRoom({ ...r, ...patch }).clocks.map(c => [c.u, c.f]), [['aaaaaa', 2]])
})
test('запис новішої версії: сторінка лише показує, нічого не пише', () => {
  const r = run({}, add('aaaaaa'))
  for (const k of [CFG, slotKey(0), slotKey(19)]) {
    const m = { ...r, [k]: { v: 2, щось: 1 } }
    assert.equal(readRoom(m).stale, true)
    for (const o of [add('bbbbbb'), { type: 'inc', u: 'aaaaaa', d: 1 }, { type: 'cfg', a: false }, { type: 'raw', patch: { [k]: { v: 1, r: 99 } } }]) assert.deepEqual(applyOps(m, [o]), {})
  }
  assert.equal(readRoom(r).stale, false)
})
