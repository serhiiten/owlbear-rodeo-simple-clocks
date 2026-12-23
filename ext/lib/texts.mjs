// Усі тексти вікна двома мовами. У коді сторінок рядків для людей немає.
export const LANGS = { uk: 'Українська', en: 'English' }
const uk = {
  add: (k, max) => `+ Новий годинник (${k} з ${max})`,
  full: max => `Уже ${max} годинників, це межа`,
  empty: 'Годинників ще немає.',
  untitled: 'Без назви',
  name: 'Назва годинника', sizes: 'Кількість поділок',
  create: 'Створити', save: 'Зберегти', cancel: 'Скасувати',
  minus: 'Прибрати поділку', plus: 'Додати поділку',
  edit: 'Змінити назву й поділки', del: 'Видалити', sure: 'Точно видалити? Натисни ще раз',
  of: (f, n) => `${f} з ${n}`,
  light: 'Світла тема', dark: 'Темна тема', settings: 'Налаштування', close: 'Закрити вікно',
  design: 'Дизайн', classic: 'Класика', funk: '’68', lang: 'Мова',
  allow: 'Гравці можуть редагувати',
  tooBig: 'У кімнаті скінчилося місце для даних розширень: зміну не збережено.',
  stale: 'За столом уже новіша версія Simple Clocks. Онови сторінку, щоб бачити все й редагувати.',
  failed: 'Owlbear не зберіг зміну. Спробуй ще раз.',
}
const en = {
  add: (k, max) => `+ New clock (${k} of ${max})`,
  full: max => `${max} clocks is the limit`,
  empty: 'No clocks yet.',
  untitled: 'Untitled',
  name: 'Clock name', sizes: 'Number of segments',
  create: 'Create', save: 'Save', cancel: 'Cancel',
  minus: 'Remove a segment', plus: 'Add a segment',
  edit: 'Change name and segments', del: 'Delete', sure: 'Really delete? Click again',
  of: (f, n) => `${f} of ${n}`,
  light: 'Light theme', dark: 'Dark theme', settings: 'Settings', close: 'Close window',
  design: 'Design', classic: 'Classic', funk: '’68', lang: 'Language',
  allow: 'Players can edit',
  tooBig: 'This room is out of space for extension data. The change was not saved.',
  stale: 'This table uses a newer version of Simple Clocks. Reload the page to see everything and edit.',
  failed: 'Owlbear did not save the change. Try again.',
}
export const TEXTS = { uk, en }
/** Мова за замовчуванням — за мовою браузера. */
export const guessLang = (langs = []) => /^uk\b/i.test(String(langs[0] || '')) ? 'uk' : 'en'
