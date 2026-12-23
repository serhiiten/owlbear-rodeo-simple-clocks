// Збирає @owlbear-rodeo/sdk (версія — у package.json, ставиться точно, без «^») в один файл ext/sdk.js, який сторінки
// розширення імпортують як './sdk.js'. Те саме з командного рядка:
//   npx esbuild sdk-entry.js --bundle --format=esm --outfile=ext/sdk.js
// Запускається сам у postinstall (npm install, npm ci). Нова версія SDK: змінити її в package.json, npm install,
// прогнати тести й живу перевірку (skill obr-live-test), записати дату й версію в docs/decisions.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

await build({
  entryPoints: [path.join(ROOT, 'sdk-entry.js')],
  bundle: true,
  format: 'esm',
  outfile: path.join(ROOT, 'ext', 'sdk.js'),
  logLevel: 'warning',
})
console.log('ext/sdk.js зібрано')
