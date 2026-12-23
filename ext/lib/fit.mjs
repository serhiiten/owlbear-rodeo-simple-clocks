// Перенос назви. Порядок: звичайний шрифт → менший, доки найдовше слово й усі рядки не влізуть → на найменшому (13 px)
// рядок годинника просто росте вниз, а слово, ширше за колонку, переноситься. Назва ніколи не обрізається.
const MIN = 13, ROW = 78
/** Однолітерне слово («з», «у», «a») тримається наступного, а не висить у кінці рядка. */
export const glue = s => s.replace(/(^|\s)(\p{L})\s+(?=\S)/gu, '$1$2\u00a0')

export function fitName(el) {
  if (!el.clientWidth) return
  const plain = el.textContent.replace(/\u00a0/g, ' ')
  const set = (t, wrap) => { if (el.textContent !== t) el.textContent = t; el.classList.toggle('long', wrap) }
  const wide = () => el.scrollWidth > el.clientWidth
  el.style.fontSize = ''
  set(glue(plain), false)
  if (wide()) set(plain, false)
  let px = parseFloat(getComputedStyle(el).fontSize)
  while (px > MIN && (wide() || el.scrollHeight > ROW)) el.style.fontSize = --px + 'px'
  if (wide()) set(plain, true)
}

/**
 * Назви й смуга прокрутки разом. Смуга звужує колонку, від цього довга назва займає більше рядків, а список стає вищим:
 * раз з'явившись (наприклад, від відкритої форми), смуга вже не зникала, хоча без неї все влазило. Тому щоразу приміряємо
 * список без смуги. changed — назви, які щойно перемалювали.
 */
export function fitList(list, changed, fit = fitName) {
  const was = list.style.overflowY === 'auto'
  list.style.overflowY = 'hidden'
  changed.forEach(fit)
  const scroll = list.scrollHeight > list.clientHeight
  if (scroll) list.style.overflowY = 'auto'
  if (scroll !== was) list.querySelectorAll('.nm').forEach(fit)   // ширина колонки змінилася для всіх
  else if (scroll) changed.forEach(fit)
}
