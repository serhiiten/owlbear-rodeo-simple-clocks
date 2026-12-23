// Дві вкладки (ГМ і гравець) на підробному Owlbear у справжньому Chromium. Не входить у npm test: потрібен Playwright.
//   npm run dev   (в іншому терміналі)      node tests/browser/e2e.cjs [тека для знімків]
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const out = process.argv[2], URL0 = `http://localhost:${process.env.PORT || 5191}/fake/room.html`
const NAMES = {
  short: 'Варта', sentence: 'Порозуміння з контрабандистами',
  long100: 'Протистояння з Міністерством надзвичайних електротехнічних перевезень у прибережних районах столиці!!!'.slice(0, 100),
  words100: 'Електроенергопостачання водонагрівальнообігрівального високотемпературного устаткування підприємства'.slice(0, 100),
  solid100: 'Абвгґдеєжзиіїйклмнопрстуфхцчшщьюя'.repeat(4).slice(0, 100), wide100: 'Щ'.repeat(100), latin: 'Counterrevolutionaries infiltrate the Unquiet Lighthouse', url: 'https://example.com/very/long/link/without/any/spaces/at/all/index.html',
}
;(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1366, height: 650 }, deviceScaleFactor: 2, locale: 'uk-UA' })
  const errors = [], open = async q => { const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e))); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.location().url) && errors.push(m.text())); await p.goto(URL0 + q); await p.click('#ext'); const f = p.frameLocator('iframe[name$="/window"]'); await f.locator('.sc').waitFor(); return Object.assign(f, { p }) }
  const gm = await open('?as=gm&reset=1'), pl = await open('?as=Гість')
  const step = async (t, f) => { await f(); console.log('ok', t) }
  const eventually = async (f, want) => { let v; for (let i = 0; i < 40; i++) { v = await f(); if (JSON.stringify(v) === JSON.stringify(want)) return; await new Promise(r => setTimeout(r, 50)) } assert.deepEqual(v, want) }
  const dials = f => f.locator('.dial').evaluateAll(a => a.map(x => x.getAttribute('aria-label')))
  const names = f => f.locator('.nm').allTextContents().then(a => a.map(s => s.replace(/\u00a0/g, ' ')))
  const make = async (f, name, n) => { await f.locator('[data-a=new]').click(); await f.locator('#name').pressSequentially(name); await f.locator(`.form [data-k="${n}"]`).click(); await f.locator('[type=submit]').click() }
  const shot = (f, n) => out && f.locator('.sc').screenshot({ path: `${out}/${n}.png` })

  await step('порожньо; ГМ створює — гравець бачить', async () => { assert.equal(await gm.locator('li.none').count(), 1); await make(gm, 'Варта здіймає тривогу', 6); await eventually(() => names(pl), ['Варта здіймає тривогу']) })
  await step('гравець створює й клацає поділку, ГМ бачить', async () => { await make(pl, 'Великий ритуал', 12); await eventually(() => names(gm), ['Варта здіймає тривогу', 'Великий ритуал']); await pl.locator('li').nth(1).locator('.hit').nth(6).click(); await eventually(() => dials(gm), ['0 з 6', '7 з 12']) })
  await step('повторний клік знімає поділку; 8 швидких «+» — рівно +8', async () => { await gm.locator('li').nth(1).locator('.hit').nth(6).click(); await eventually(() => dials(pl), ['0 з 6', '6 з 12']); await gm.locator('li').nth(1).locator('.hit').nth(0).click(); for (let i = 0; i < 8; i++) await gm.locator('.pm.r').nth(1).click(); await eventually(() => dials(pl), ['0 з 6', '9 з 12']) })
  await step('чужа зміна не збиває набір тексту', async () => { await pl.locator('[data-a=new]').click(); await pl.locator('#name').pressSequentially('Борг пе'); await gm.locator('.pm.r').nth(0).click(); await eventually(() => dials(pl), ['1 з 6', '9 з 12']); await pl.locator('#name').pressSequentially('ред лихварем'); assert.equal(await pl.locator('#name').inputValue(), 'Борг перед лихварем'); await pl.locator('[data-a=cancel]').click() })
  await step('× → ?; подвійний клік не видаляє; за 3 с повертається; другий клік видаляє', async () => {
    const x = gm.locator('li').nth(0).locator('[data-a=del]')
    await x.dblclick(); assert.equal(await x.textContent(), '?'); await shot(gm, 'delete'); await gm.p.waitForTimeout(3200); assert.equal((await x.textContent()).trim(), ''); assert.equal((await names(pl)).length, 2)
    await x.click(); await gm.p.waitForTimeout(450); await x.click(); await eventually(() => names(pl), ['Великий ритуал'])
  })
  await step('ГМ забирає дозвіл: у гравця кнопок немає, повертає — є; дизайн — для всіх, тема — своя', async () => {
    await gm.locator('[data-a=settings]').click(); await gm.locator('[data-a=allow]').click(); await eventually(() => pl.locator('.pm:visible, .hit, [data-a=new]:visible, [data-a=del]:visible').count(), 0); await shot(pl, 'player-readonly')
    await gm.locator('[data-a=allow]').click(); await eventually(() => pl.locator('[data-a=new]:visible').count(), 1)
    await gm.locator('[data-a=design][data-k=funk]').click(); await eventually(() => pl.locator('.sc.funk').count(), 1)
    await pl.locator('[data-a=theme]').click(); assert.equal(await pl.locator('.sc.light').count(), 1); assert.equal(await gm.locator('.sc.dark').count(), 1); await shot(gm, 'settings-gm')
    await pl.locator('[data-a=settings]').click(); assert.equal(await pl.locator('[data-a=allow], [data-a=design]').count(), 0); await pl.locator('[data-a=lang][data-k=en]').click(); assert.match(await pl.locator('footer').textContent(), /New clock/); assert.match(await gm.locator('footer').textContent(), /Новий/)
    await pl.locator('[data-a=lang][data-k=uk]').click(); await pl.locator('[data-a=settings]').click(); await gm.locator('[data-a=design][data-k=classic]').click(); await gm.locator('[data-a=settings]').click()
  })
  await step('назва: рівно 100 знаків, решта не вводиться', async () => { await gm.locator('li').nth(0).locator('[data-a=edit]').first().click(); await gm.locator('#name').fill(''); await gm.locator('#name').pressSequentially('я'.repeat(110)); assert.equal((await gm.locator('#name').inputValue()).length, 100); assert.equal(await gm.locator('.cnt').textContent(), '100/100'); await shot(gm, 'form'); await gm.p.locator('body').press('Escape').catch(() => {}); await gm.locator('[data-a=cancel]').click({ timeout: 1000 }).catch(() => {}) })
  for (const [k, v] of Object.entries(NAMES)) await make(gm, v, 8)
  const fits = f => f.locator('.nm').evaluateAll(a => a.map(e => { const c = e.closest('li').getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(); return { n: e.textContent.slice(0, 14), len: e.textContent.length, px: parseFloat(getComputedStyle(e).fontSize), long: e.classList.contains('long'), row: Math.round(c.height), ok: t.left >= c.left && t.right <= c.right && t.top >= c.top && t.bottom <= c.bottom && e.scrollWidth <= e.clientWidth } }))
  for (const d of ['classic', 'funk']) await step('перенос назв: ' + d, async () => {
    if (d === 'funk') { await gm.locator('[data-a=settings]').click(); await gm.locator('[data-a=design][data-k=funk]').click(); await gm.locator('[data-a=settings]').click(); await eventually(() => pl.locator('.sc.funk').count(), 1) }
    for (const [who, f] of [['гм', gm], ['гравець', pl]]) { const r = await fits(f); if (who === 'гм') console.table(r); assert.ok(r.every(x => x.ok), who + JSON.stringify(r.filter(x => !x.ok))); assert.ok(r.every(x => x.px >= 13)) }
    if (out) for (const [i, y] of [[1, 0], [2, 420], [3, 5000]]) { await gm.locator('ul').evaluate((e, y) => { e.scrollTop = y }, y); await shot(gm, `names-${d}-${i}`) }
  })
  await step('двадцять годинників — межа; п’ять рядків без прокрутки', async () => {
    while ((await names(gm)).length < 20) await make(gm, 'Ще один', 4)
    assert.ok(await gm.locator('[data-a=new]').isDisabled()); await eventually(async () => (await names(pl)).length, 20)
    assert.equal(await gm.locator('ul').evaluate(e => e.clientHeight), 440)
    const [h, frame] = [await gm.locator('.sc').evaluate(e => e.getBoundingClientRect().height), await gm.p.locator('iframe[name$="/window"]').evaluate(e => e.clientHeight)]
    assert.ok(Math.abs(h - frame) <= 1, `${h} / ${frame}`)
    if (out) await gm.p.screenshot({ path: `${out}/room.png` })
  })
  await step('кнопка розширення закриває й відкриває вікно; дані на місці', async () => { await gm.p.click('#ext'); await eventually(() => gm.p.locator('iframe[name$="/window"]').count(), 0); await gm.p.waitForTimeout(350); await gm.p.click('#ext'); await gm.locator('.sc').waitFor(); await eventually(async () => (await names(gm)).length, 20) })
  await step('× у шапці закриває одразу після зміни, зміна не губиться', async () => { const before = (await dials(pl))[0]; await gm.locator('.pm.r').nth(0).click(); await gm.locator('[data-a=close]').click(); await eventually(() => gm.p.locator('iframe[name$="/window"]').count(), 0); await eventually(async () => (await dials(pl))[0] !== before, true) })
  await step('повна кімната: видалити можна', async () => {
    const pad = await pl.p.evaluate(() => { const r = JSON.parse(localStorage['fake-room']), n = new TextEncoder().encode(JSON.stringify(r)).length; r.other = 'x'.repeat(15985 - n); localStorage['fake-room'] = JSON.stringify(r); return new TextEncoder().encode(localStorage['fake-room']).length })
    assert.ok(pad > 15900 && pad <= 16000, String(pad))
    const x = pl.locator('li').nth(0).locator('[data-a=del]'); await x.click(); await pl.p.waitForTimeout(450); await x.click()
    await eventually(async () => (await names(pl)).length, 19); await pl.p.waitForTimeout(900); assert.equal((await names(pl)).length, 19)
  })
  await step('запис новішої версії: лише перегляд і прохання оновити, запис цілий', async () => {
    await pl.p.evaluate(() => { const r = JSON.parse(localStorage['fake-room']), k = Object.keys(r).find(k => /\/c\d+$/.test(k)); delete r.other; r[k] = { v: 2, нове: 1 }; localStorage['fake-room'] = JSON.stringify(r); new BroadcastChannel('fake-room').postMessage('room') })
    await eventually(() => pl.locator('.pm:visible, .hit, [data-a=new]:visible').count(), 0); assert.match(await pl.locator('footer').textContent(), /новіша версія/); await shot(pl, 'stale')
    assert.ok(await pl.p.evaluate(() => Object.values(JSON.parse(localStorage['fake-room'])).some(x => x.v === 2)))
  })
  await step('у консолі немає помилок', async () => assert.deepEqual(errors, []))
  await b.close()
})().catch(e => { console.error(e); process.exit(1) })
