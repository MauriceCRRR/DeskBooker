// PreToolUse kavelj: izhodna koda 2 blokira klic, stderr dobi agent kot razlago.
import { readFileSync } from 'node:fs'
import { razlogZaBlokado } from './pravila.mjs'

const razlog = razlogZaBlokado(JSON.parse(readFileSync(0, 'utf8')))
if (razlog) {
  console.error('Blokirano (.claude/hooks/varuj.mjs): ' + razlog + '. Ce je to res potrebno, naj to naredi clovek.')
  process.exit(2)
}
