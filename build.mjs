import {build} from 'esbuild'
import {copyFile} from 'node:fs/promises'

await build({
  entryPoints: ['src/app.jsx'], bundle: true, target: 'es2020', minify: true,
  jsx: 'automatic', outfile: 'assets/app.js', loader: {'.woff2':'file'},
  assetNames: '[name]', legalComments: 'linked', external: ['*.woff2']
})
await copyFile('node_modules/sql.js/dist/sql-wasm-inline.js', 'assets/sql.js')
await copyFile('node_modules/@fontsource-variable/onest/files/onest-cyrillic-wght-normal.woff2', 'assets/onest-cyrillic.woff2')
await copyFile('node_modules/@fontsource-variable/onest/files/onest-latin-wght-normal.woff2', 'assets/onest-latin.woff2')
await copyFile('node_modules/@fontsource-variable/onest/LICENSE', 'assets/Onest-LICENSE.txt')
await copyFile('node_modules/sql.js/LICENSE', 'assets/sql-LICENSE.txt')
