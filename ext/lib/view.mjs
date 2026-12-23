// HTML частин вікна рядками. Усе, що ввела людина, проходить esc().
import { MAX, SIZES, NAME_MAX } from './store.mjs'
import { LANGS } from './texts.mjs'

export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const ICONS = {
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
  minus: '<path d="M5 12h14"/>', plus: '<path d="M5 12h14M12 5v14"/>',
}
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`
const btn = (cls, act, body, attrs = '') => `<button type="button" class="${cls}" data-a="${act}" ${attrs}>${body}</button>`
const label = t => `aria-label="${esc(t)}" title="${esc(t)}"`

const pt = (r, a) => `${(r * Math.sin(a * 2 * Math.PI)).toFixed(2)} ${(-r * Math.cos(a * 2 * Math.PI)).toFixed(2)}`
const wedge = (r, i, n) => `M0 0L${pt(r, i / n)}A${r} ${r} 0 0 1 ${pt(r, (i + 1) / n)}Z`
const BANDS = [[44, 'var(--o)'], [28, '#fff'], [20, 'var(--o)']]   // «мішень» дизайну ’68

export function dial({ n, f }, design, T, edit) {
  const all = Array.from({ length: n }, (_, i) => i), on = all.slice(0, f)
  const spoke = (i, color, w) => `<path d="M0 0L${pt(44, i / n)}" stroke="var(--${color})" stroke-width="${w}" stroke-linecap="round"/>`
  let art
  if (design === 'funk') {
    art = `<circle r="45" fill="var(--bg2)"/>${on.map(i => BANDS.map(([r, c]) => `<path d="${wedge(r, i, n)}" fill="${c}"/>`).join('')).join('')}${all.map(i => spoke(i, 'i', 2.5)).join('')}<circle r="45" fill="none" stroke="var(--i)" stroke-width="4"/><circle r="6" fill="var(--i)"/>`
  } else {
    const inner = i => i < f && (i > 0 ? i - 1 : n - 1) < f   // спиця між двома заповненими поділками — кольором тла
    art = `<circle r="44" fill="var(--g)"/>${on.map(i => `<path d="${wedge(44, i, n)}" fill="var(--i)"/>`).join('')}${all.filter(inner).map(i => spoke(i, 'g', 3)).join('')}${all.filter(i => !inner(i)).map(i => spoke(i, 'i', 3)).join('')}<circle r="45" fill="none" stroke="var(--i)" stroke-width="5"/>`
  }
  const hits = edit ? all.map(i => `<path class="hit" data-a="seg" data-k="${i}" d="${wedge(45, i, n)}"/>`).join('') : ''
  return `<svg class="dial" viewBox="-50 -50 100 100" role="img" aria-label="${esc(T.of(f, n))}">${art}${hits}</svg>`
}

export function row(c, { design, T, lang, edit, sure }) {
  const name = esc(c.s || T.untitled)
  if (!edit) return `${dial(c, design, T, false)}<span class="nm" lang="${lang}">${name}</span>`
  return `<div class="face">${btn('pm l', 'dec', icon('minus'), `${label(T.minus)} ${c.f ? '' : 'disabled'}`)}${btn('pm r', 'inc', icon('plus'), `${label(T.plus)} ${c.f < c.n ? '' : 'disabled'}`)}`
    + `${sure ? btn('ib l sure', 'del', '?', label(T.sure)) : btn('ib l', 'del', icon('x'), label(T.del))}${btn('ib r', 'edit', icon('pen'), label(T.edit))}${dial(c, design, T, true)}</div>`
    + btn('nm', 'edit', name, `lang="${lang}" title="${esc(T.edit)}"`)
}
/** Форма: значення поля й вибрана кількість поділок ставляться окремо (page.mjs), щоб перемальовка не збивала набір. */
export const form = (isNew, T) => `<form><input type="text" id="name" maxlength="${NAME_MAX}" autocomplete="off" placeholder="${esc(T.name)}" aria-label="${esc(T.name)}">`
  + `<div class="pick" role="group" aria-label="${esc(T.sizes)}">${SIZES.map(n => btn('', 'size', n, `data-k="${n}"`)).join('')}</div>`
  + `<div class="bt"><button class="b pri" type="submit">${esc(isNew ? T.create : T.save)}</button>${btn('b', 'cancel', esc(T.cancel))}<output class="cnt"></output></div></form>`

export const header = (theme, open, T) => `<b>Simple Clocks</b>${btn('ib', 'theme', icon(theme === 'dark' ? 'sun' : 'moon'), label(theme === 'dark' ? T.light : T.dark))}${btn('ib', 'settings', icon('gear'), `${label(T.settings)} aria-expanded="${open}"`)}${btn('ib', 'close', icon('x'), label(T.close))}`

const pick = (act, title, items, cur) => `<div class="pick" role="group" aria-label="${esc(title)}">${items.map(([k, t]) => btn('', act, esc(t), `data-k="${k}" aria-pressed="${k === cur}"`)).join('')}</div>`
export const settings = ({ gm, design, allow, lang, T }) => (gm ? pick('design', T.design, [['classic', T.classic], ['funk', T.funk]], design)
  + `<label><input type="checkbox" data-a="allow" ${allow ? 'checked' : ''}>${esc(T.allow)}</label>` : '') + pick('lang', T.lang, Object.entries(LANGS), lang)

export const footer = (count, T) => btn('b', 'new', esc(count < MAX ? T.add(count, MAX) : T.full(MAX)), count < MAX ? '' : 'disabled')

/** Хвиля під шапкою ’68: колір шапки, смуга, тло вікна. */
export const wave = (() => {
  const p = y => `M0 ${y}` + Array.from({ length: 8 }, (_, i) => `Q${i * 40 + 10} ${y - 7} ${i * 40 + 20} ${y}T${i * 40 + 40} ${y}`).join('') + 'V30H0Z'
  return `<svg viewBox="0 0 320 12" preserveAspectRatio="none" aria-hidden="true"><path d="${p(4)}" fill="var(--w)"/><path d="${p(11)}" fill="var(--g)"/></svg>`
})()
