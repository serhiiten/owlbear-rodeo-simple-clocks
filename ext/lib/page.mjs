// Вікно годинників: стан, малювання, кліки. SDK, документ і сховища передає window.mjs.
import { createRoom } from './room.mjs'
import { MAX, SIZES, NAME_MAX, newId } from './store.mjs'
import { TEXTS, guessLang } from './texts.mjs'
import { STORAGE_PREFIX } from './config.mjs'
import { WIN_ID, BEAT_MS, beat, stopBeat } from './pulse.mjs'
import { HEIGHT } from './layout.mjs'
import { fitList } from './fit.mjs'
import * as V from './view.mjs'

export const SURE_MS = 3000    // скільки × лишається знаком «?» (макет: «на кілька секунд»)
export const SURE_MIN = 350    // другий клік раніше — це випадковий подвійний клік, а не згода
const FLUSH_MS = 1500          // довше за це закриття вікна на запис не чекає

export async function startWindow({ OBR, doc, win, storage, session }) {
  const $ = s => doc.querySelector(s)
  const root = $('.sc'), head = $('header'), deco = $('.deco'), set = $('.set'), list = $('ul'), foot = $('footer')
  const cap = Number(new URLSearchParams(win.location.search).get('h')) || HEIGHT
  const pref = (k, ok) => { try { const v = storage.getItem(STORAGE_PREFIX + k); return ok.includes(v) ? v : null } catch { return null } }
  const keep = (k, v) => { try { storage.setItem(STORAGE_PREFIX + k, v) } catch { /* лишиться до закриття вікна */ } }

  let role = 'PLAYER', obrTheme = 'dark', myTheme = pref('theme', ['dark', 'light'])
  let lang = pref('lang', Object.keys(TEXTS)) || guessLang(win.navigator.languages)
  let data = { clocks: [], allow: true, design: 'classic', stale: false }, open = false, form = null, ask = null, height = 0, started = false
  const theme = () => myTheme || obrTheme
  const gm = () => role === 'GM', canEdit = () => !data.stale && (gm() || data.allow)

  const room = createRoom({
    OBR,
    onChange: d => { data = d; render() },
    onError: e => {
      console.error('[simple-clocks]', e)
      const T = TEXTS[lang]
      // WARNING, а не ERROR: червоне сповіщення Owlbear сам не ховає
      Promise.resolve(OBR.notification.show(e && e.name === 'TooBig' ? T.tooBig : T.failed, 'WARNING')).catch(() => {})
    },
  })

  /** Міняємо HTML частини, лише коли він справді інший: чужа зміна не збиває клік, фокус і набір тексту. */
  const html = (el, s) => { if (el._html === s) return false; el._html = s; el.innerHTML = s; return true }

  function renderForm(li) {
    const input = li.querySelector('input')
    if (input.value !== form.name) input.value = form.name
    li.querySelectorAll('[data-a=size]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.k) === form.n)))
    li.querySelector('.cnt').textContent = `${[...form.name].length}/${NAME_MAX}`
  }

  function render() {
    if (!started) return
    const T = TEXTS[lang], edit = canEdit(), { clocks, design } = data
    if (form && (!edit || (form.u && !clocks.some(c => c.u === form.u)))) form = null
    if (ask && (!edit || !clocks.some(c => c.u === ask.u))) ask = null
    doc.documentElement.lang = lang
    root.className = `sc ${design} ${theme()}`
    html(head, V.header(theme(), open, T))
    html(deco, design === 'funk' ? V.wave : '')
    set.hidden = !open
    if (open) html(set, V.settings({ gm: gm() && !data.stale, design, allow: data.allow, lang, T }))

    const rows = clocks.map(c => form && form.u === c.u
      ? { key: 'form:' + c.u, cls: 'form', html: V.form(false, T), form: true }
      : { key: c.u, cls: edit ? '' : 'ro', html: V.row(c, { design, T, lang, edit, sure: !!ask && ask.u === c.u }) })
    if (form && !form.u) rows.push({ key: 'form:', cls: 'form', html: V.form(true, T), form: true })
    if (!rows.length) rows.push({ key: 'none', cls: 'none', html: V.esc(T.empty) })
    const old = new Map([...list.children].map(li => [li.dataset.key, li])), names = []
    rows.forEach((r, i) => {
      let li = old.get(r.key)
      old.delete(r.key)
      if (!li) { li = doc.createElement('li'); li.dataset.key = r.key }
      if (li.className !== r.cls) li.className = r.cls
      if (list.children[i] !== li) list.insertBefore(li, list.children[i] || null)
      if (html(li, r.html)) { const nm = li.querySelector('.nm'); if (nm) names.push(nm) }
      if (r.form) renderForm(li)
    })
    old.forEach(li => li.remove())
    const look = design + theme()
    if (render.look !== look) { render.look = look; names.splice(0, names.length, ...list.querySelectorAll('.nm')) }
    fitList(list, names)

    foot.hidden = !data.stale && (!edit || !!(form && !form.u))
    if (!foot.hidden) html(foot, data.stale ? V.esc(T.stale) : V.footer(clocks.length, T))
    const h = Math.ceil(root.getBoundingClientRect().height)
    if (h && h !== height) { height = h; Promise.resolve(OBR.popover.setHeight(WIN_ID, h)).catch(e => console.error('[simple-clocks]', e)) }
  }

  const focusForm = () => { const i = list.querySelector('.form input'); if (i) { i.focus({ preventScroll: true }); i.closest('li').scrollIntoView({ block: 'nearest' }) } }
  async function close() {
    await Promise.race([room.flush(), new Promise(ok => setTimeout(ok, FLUSH_MS))])
    stopBeat(session)
    await OBR.popover.close(WIN_ID)
  }

  function act(a, k, u) {
    if (a === 'close') return close().catch(e => console.error('[simple-clocks]', e))
    if (a === 'theme') { myTheme = theme() === 'dark' ? 'light' : 'dark'; keep('theme', myTheme); return render() }
    if (a === 'settings') { open = !open; return render() }
    if (a === 'lang' && TEXTS[k]) { lang = k; keep('lang', k); return render() }
    if (a === 'design' && gm()) return room.push({ type: 'cfg', d: k })
    if (!canEdit()) return render()
    const c = data.clocks.find(x => x.u === u)
    if (a === 'new' && data.clocks.length < MAX) { ask = null; form = { u: '', name: '', n: SIZES[0] }; render(); return focusForm() }
    if (a === 'cancel') { form = null; return render() }
    if (a === 'size' && form) { form.n = Number(k); return render() }
    if (!c) return
    if (a === 'inc') return room.push({ type: 'inc', u, d: 1 })
    if (a === 'dec') return room.push({ type: 'inc', u, d: -1 })
    // клік по останній заповненій поділці знімає її, по будь-якій іншій — заповнює до неї включно
    if (a === 'seg') { const f = Number(k) + 1; return room.push({ type: 'set', u, f: c.f === f ? f - 1 : f }) }
    if (a === 'edit') { ask = null; form = { u, name: c.s, n: c.n }; render(); return focusForm() }
    if (a === 'del') {
      if (ask && ask.u === u) {
        if (Date.now() - ask.at < SURE_MIN) return
        ask = null
        return room.push({ type: 'del', u })
      }
      const mark = ask = { u, at: Date.now() }
      setTimeout(() => { if (ask === mark) { ask = null; render() } }, SURE_MS)
      return render()
    }
  }

  const uid = el => (el.closest('li')?.dataset.key || '').replace(/^form:/, '')
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-a]')
    if (!b || b.disabled || b.type === 'checkbox') return
    const { a, k } = b.dataset, u = uid(b)
    act(a, k, u)
    // перемальована кнопка не губить фокус клавіатури
    if (doc.activeElement === doc.body && a !== 'close') {
      const host = u ? [...list.children].find(li => li.dataset.key === u) : root
      host?.querySelector(`button[data-a="${a}"]${k ? `[data-k="${k}"]` : ''}`)?.focus({ preventScroll: true })
    }
  })
  root.addEventListener('change', e => { if (e.target.dataset.a === 'allow' && gm()) room.push({ type: 'cfg', a: e.target.checked }) })
  root.addEventListener('input', e => { if (form && e.target.id === 'name') { form.name = e.target.value; renderForm(e.target.closest('li')) } })
  root.addEventListener('submit', e => {
    e.preventDefault()
    if (!form || !canEdit()) return
    const { u, name, n } = form
    form = null
    room.push(u ? { type: 'edit', u, s: name, n } : { type: 'add', u: newId(), t: Date.now(), s: name, n })
    if (!u) list.scrollTop = list.scrollHeight
  })
  doc.addEventListener('keydown', e => { if (e.key === 'Escape' && (form || ask)) { form = ask = null; render() } })

  const putTheme = t => { obrTheme = t && t.mode === 'LIGHT' ? 'light' : 'dark'; render() }
  const putRole = r => { if (r && r !== role) { role = r; render() } }
  root.style.maxHeight = cap + 'px'
  beat(session)
  // роль перечитуємо щосекунди: чи приходить подія, коли гравця роблять ГМом посеред гри, на живому Owlbear не перевірено
  setInterval(() => { beat(session); Promise.resolve(OBR.player.getRole()).then(putRole, () => {}) }, BEAT_MS)
  win.addEventListener('pagehide', () => stopBeat(session))
  OBR.theme.onChange(putTheme)
  OBR.player.onChange(p => putRole(p && p.role))
  const [t, r] = await Promise.all([OBR.theme.getTheme().catch(() => null), OBR.player.getRole().catch(() => 'PLAYER')])
  putTheme(t); role = r
  await room.start()
  started = true
  root.hidden = false
  render()
  doc.fonts?.ready.then(() => fitList(list, [...list.querySelectorAll('.nm')])).then(render)
}
