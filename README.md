# Simple Clocks

Розширення Owlbear Rodeo: спільні годинники-лічильники для ігор Forged in the Dark.

- До 20 годинників на 4, 6, 8, 10 або 12 поділок; п'ять видно без прокрутки. Назва — до 100 знаків.
- Усі за столом бачать те саме. ГМ вирішує, чи можуть гравці редагувати (типово — так), і обирає дизайн: «Класика» або «’68».
- Тема (світла чи темна) й мова (українська чи англійська) — особисті, у кожного свої.

## Встановити

В Owlbear Rodeo: Profile → Extensions → Manage → «+» → вставити адресу й увімкнути розширення в кімнаті:

`https://serhiiten.github.io/owlbear-rodeo-simple-clocks/manifest.json`

## Запуск

Потрібен Node.js 22 або новіший.

| Команда | Навіщо |
|---|---|
| `npm install` | Завантажує бібліотеку Owlbear і складає її в один файл. |
| `npm run hooks` | Раз на клон: `git push` не піде, якщо тести червоні. |
| `npm test` | Швидкі тести. |
| `npm run dev` | Локальний сервер. Проба без Owlbear: `http://localhost:5191/fake/room.html?as=gm`, у другій вкладці — `?as=Гість`. |
| `node tests/browser/e2e.cjs` | Повний прохід двома вкладками (сервер має працювати, потрібен Playwright). |
| `npm run bump` | Нова версія. Потрібна перед кожною публікацією. |
| `npm run build -- <тека>` | Складає теку для сайту. |

Опублікувати нову версію: `npm run bump`, коміт, пуш, потім `gh workflow run pages.yaml`. Звичайний пуш нічого не публікує.

Код розширення — `ext/`. Дані кімнати: `ext/lib/store.mjs` (формат), `ext/lib/room.mjs` (запис). Рішення: `docs/decisions/main.md`. Що перевірено: `docs/done.md`.

## Ліцензії

Шрифти Alegreya, Alegreya SC, Rubik, Shrikhand — SIL OFL 1.1, тексти ліцензій лежать у `ext/fonts/`.
Розширення не містить тексту, назв світу чи графіки Blades in the Dark. Перед публікацією звірити умови: https://bladesinthedark.com/node/33
