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
