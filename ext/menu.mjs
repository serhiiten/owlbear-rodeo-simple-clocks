// Кнопка розширення. Рідне меню кнопки в Owlbear стоїть на місці поля кубиків, тому воно тут порожнє (1×1): щойно
// відкрилося — відкриває або закриває справжнє вікно праворуч від кубиків і саме закривається.
// Owlbear тримає цю рамку живою між відкриттями, тож слухаємо onOpenChange; перше відкриття ловить onReady.
import OBR from './sdk.js'
import { windowBox, viewportSize } from './lib/layout.mjs'
import { WIN_ID, isOpen, stopBeat } from './lib/pulse.mjs'

const BASE = location.pathname.replace(/[^/]*$/, '')
const session = (() => { try { return window.sessionStorage } catch { return null } })()
let last = 0
async function toggle() {
  if (Date.now() - last < 300) return   // перше відкриття може прийти двічі: onReady і onOpenChange
  last = Date.now()
  try {
    if (isOpen(session)) { stopBeat(session); await OBR.popover.close(WIN_ID) }
    else {
      const box = windowBox(await viewportSize(OBR))
      // disableClickAway: інакше перший же клік по мапі закриє вікно
      await OBR.popover.open({ id: WIN_ID, url: `${BASE}window.html?h=${box.height}`, ...box, disableClickAway: true, hidePaper: true })
    }
  } catch (e) { console.error('[simple-clocks]', e) }
  await OBR.action.close()
}
OBR.onReady(() => { OBR.action.onOpenChange(open => { if (open) toggle() }); toggle() })
