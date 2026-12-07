// PreToolUse kavelj: ustavi branje/pisanje datotek s skrivnostmi in nevarne ukaze.
// Claude Code pošlje opis klica orodja kot JSON na stdin. Izhodna koda 2 klic
// blokira, besedilo na stderr pa dobi agent kot razlago.
import { readFileSync } from 'node:fs'
import { razlogZaBlokado } from './pravila.mjs'

const razlog = razlogZaBlokado(JSON.parse(readFileSync(0, 'utf8')))
if (razlog) {
  console.error('Blokirano (.claude/hooks/varuj.mjs): ' + razlog + '. Če je to res potrebno, naj to naredi človek.')
  process.exit(2)
}
