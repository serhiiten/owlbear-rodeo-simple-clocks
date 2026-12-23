import test from 'node:test'
import assert from 'node:assert/strict'
import { windowBox, DICE_W, LEFT, TOP, WIDTH, HEIGHT, RIGHT } from '../ext/lib/layout.mjs'
import { glue, fitList } from '../ext/lib/fit.mjs'
import { TEXTS, guessLang } from '../ext/lib/texts.mjs'
import { isOpen, beat, stopBeat, FRESH_MS } from '../ext/lib/pulse.mjs'

test('вікно зліва зверху й не накриває поле кубиків', () => {
  for (const [width, height] of [[1366, 650], [1920, 950], [2560, 1300]]) {
    const b = windowBox({ width, height })
    assert.ok(b.anchorPosition.left >= LEFT + DICE_W, `${width}: ${b.anchorPosition.left}`)
    assert.equal(b.anchorPosition.top, TOP)
    assert.ok(b.anchorPosition.left + WIDTH <= width - RIGHT)
    assert.equal(b.height, HEIGHT, 'п’ять годинників без прокрутки')
  }
  assert.ok(windowBox({ width: 700, height: 500 }).anchorPosition.left + WIDTH <= 700 - RIGHT)
  assert.equal(windowBox({ width: 0, height: 0 }).height, HEIGHT)
})
test('однолітерне слово тримається наступного', () => {
  assert.equal(glue('Порозуміння з контрабандистами'), 'Порозуміння з\u00a0контрабандистами')
  assert.equal(glue('План А'), 'План А')
})
test('смуга прокрутки зникає, щойно список без неї влазить', () => {
  // без смуги рядки займають wide, зі смугою довга назва переноситься ще раз і список вищий
  const list = { style: {}, clientHeight: 440, wide: 440, names: ['a', 'b'], querySelectorAll: () => list.names, get scrollHeight() { return this.style.overflowY === 'hidden' ? this.wide : this.wide + 6 } }
  let fits = []
  const run = changed => { fits = []; fitList(list, changed, n => fits.push(n)); return list.style.overflowY }
  assert.equal(run(['a']), 'hidden'); assert.deepEqual(fits, ['a'])
  list.wide = 470; assert.equal(run([]), 'auto', 'форма: не влазить'); assert.deepEqual(fits, ['a', 'b'], 'колонка вужча: переносимо всі назви')
  list.wide = 440; assert.equal(run([]), 'hidden', 'форму закрито: смуги немає'); assert.deepEqual(fits, ['a', 'b'])
})
test('обидві мови мають ті самі тексти', () => {
  assert.deepEqual(Object.keys(TEXTS.uk), Object.keys(TEXTS.en))
  for (const k of Object.keys(TEXTS.uk)) assert.equal(typeof TEXTS.uk[k], typeof TEXTS.en[k], k)
  assert.equal(guessLang(['uk-UA']), 'uk'); assert.equal(guessLang(['pl']), 'en'); assert.equal(guessLang(undefined), 'en')
})
test('позначка «вікно відкрите» старіє; без сховища не падає', () => {
  const m = new Map(), s = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }
  beat(s, 1000); assert.equal(isOpen(s, 1000 + FRESH_MS - 1), true); assert.equal(isOpen(s, 1000 + FRESH_MS), false)
  beat(s, 9000); stopBeat(s); assert.equal(isOpen(s, 9001), false)
  beat(null); stopBeat(null); assert.equal(isOpen(null), false)
})
