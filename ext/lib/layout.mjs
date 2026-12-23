// Де стоїть вікно. Числа інтерфейсу Owlbear — виміри попереднього проєкту автора (2026-11-27…28):
// верхні іконки y 8–48; меню розширень починається з x 16, y 56; колонка інструментів праворуч — останні 64 px.
export const WIDTH = 320            // вміст вікна (затверджений макет)
export const HEIGHT = 552           // п'ять годинників без прокрутки у вищому з двох дизайнів
export const MIN_H = 240
export const LEFT = 16, TOP = 56, GAP = 16, BOTTOM = 16, RIGHT = 80
// Ширина поля кубиків: офіційне розширення Dice 2.0.0 у справжній кімнаті займає x 16–426, y 56–756 (вимір 2026-12-24).
export const DICE_W = 410

/** Поля OBR.popover.open: праворуч від поля кубиків; на вузькому екрані — скільки влазить. vp = {width, height}, 0 — невідомо. */
export function windowBox(vp) {
  const want = LEFT + DICE_W + GAP
  const left = vp.width > 0 ? Math.max(LEFT, Math.min(want, vp.width - RIGHT - WIDTH)) : want
  const height = vp.height > 0 ? Math.max(MIN_H, Math.min(HEIGHT, vp.height - TOP - BOTTOM)) : HEIGHT
  return {
    width: WIDTH, height,
    anchorReference: 'POSITION', anchorPosition: { left, top: TOP },
    anchorOrigin: { horizontal: 'LEFT', vertical: 'TOP' }, transformOrigin: { horizontal: 'LEFT', vertical: 'TOP' },
    marginThreshold: LEFT,
  }
}
export async function viewportSize(OBR) {
  const get = f => Promise.resolve().then(f).then(x => x > 0 ? x : 0, () => 0)
  const [width, height] = await Promise.all([get(() => OBR.viewport.getWidth()), get(() => OBR.viewport.getHeight())])
  return { width, height }
}
