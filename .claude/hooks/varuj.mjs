// PreToolUse kavelj: ustavi branje/pisanje datotek s skrivnostmi in nevarne ukaze.
// Claude Code pošlje opis klica orodja kot JSON na stdin. Izhodna koda 2 klic
// blokira, besedilo na stderr pa dobi agent kot razlago.
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

// .env, .env.local, .env.production ... so skrivnosti; .env.example ni.
export function jeObcutljivaDatoteka(pot) {
  const ime = basename(pot || '')
  return /^\.env(\..+)?$/.test(ime) && ime !== '.env.example'
}

const nevarniUkazi = [
  [/\brm\s+(-[a-z]*\s+)*-[a-z]*r[a-z]*f|\brm\s+(-[a-z]*\s+)*-[a-z]*f[a-z]*r/i, 'rm -rf briše nepovratno'],
  [/\bgit\s+push\b.*(--force|\s-f\b)/, 'git push --force prepiše zgodovino na strežniku'],
  [/\bgit\s+reset\s+--hard\b/, 'git reset --hard zavrže lokalne spremembe'],
  [/\bgit\s+clean\s+-[a-z]*f/, 'git clean -f briše nesledene datoteke'],
  [/\bdocker\s+compose\s+down\b.*(\s-v\b|--volumes)/, 'docker compose down -v izbriše podatke baze'],
  [/cmd\/migrate\s+down\b/, 'migrate down lahko izbriše podatke'],
  [/\b(drop\s+(table|database|schema)|truncate)\b/i, 'DROP/TRUNCATE uniči podatke'],
  [/(^|[\s/"'=<])\.env(\.(?!example\b)[\w.]+)?(?=$|[\s"';|&>)])/, 'ukaz dostopa do datoteke .env s skrivnostmi'],
]

export function razlogZaBlokado(klic) {
  const vhod = klic.tool_input || {}
  if (klic.tool_name === 'Bash') {
    const najden = nevarniUkazi.find(([vzorec]) => vzorec.test(vhod.command || ''))
    return najden ? najden[1] : null
  }
  if (jeObcutljivaDatoteka(vhod.file_path)) {
    return 'datoteka ' + basename(vhod.file_path) + ' vsebuje skrivnosti (dovoljen je samo .env.example)'
  }
  return null
}

// Kadar datoteko uvozi test, se spodnji del ne izvede.
if (process.argv[1] === import.meta.filename) {
  const razlog = razlogZaBlokado(JSON.parse(readFileSync(0, 'utf8')))
  if (razlog) {
    console.error('Blokirano (.claude/hooks/varuj.mjs): ' + razlog + '. Če je to res potrebno, naj to naredi človek.')
    process.exit(2)
  }
}
