// Чи відкрите вікно: Owlbear цього не каже й сам може його закрити. Вікно щосекунди лишає позначку часу в sessionStorage
// вкладки (спільна для рамок розширення), кнопка вважає його відкритим лише за свіжою позначкою.
import { NS, STORAGE_PREFIX } from './config.mjs'
export const WIN_ID = NS + '/window'
export const BEAT_MS = 1000, FRESH_MS = 2500   // 2500: пропущена одна позначка ще не означає «закрито»
const KEY = STORAGE_PREFIX + 'open'
export const beat = (s, t = Date.now()) => { try { s.setItem(KEY, String(t)) } catch { /* сховища немає */ } }
export const stopBeat = s => { try { s.removeItem(KEY) } catch { /* сховища немає */ } }
export const isOpen = (s, t = Date.now()) => { try { return t - Number(s.getItem(KEY) || 0) < FRESH_MS } catch { return false } }
