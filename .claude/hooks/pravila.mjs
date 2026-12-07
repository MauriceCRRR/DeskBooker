// Pravila za kavelj varuj.mjs: katere datoteke in ukazi so prepovedani.
// Ločena datoteka, da jih test lahko uvozi brez zagona kavlja.
import { basename } from 'node:path'

// .env, .env.local, .env.production ... so skrivnosti; .env.example ni.
export function jeObcutljivaDatoteka(pot) {
  const ime = basename(pot || '')
  return /^\.env(\..+)?$/.test(ime) && ime !== '.env.example'
}

// rm z rekurzivnim in prisilnim stikalom v kateri koli obliki (-rf, -r -f, --recursive --force).
function jeRmRf(ukaz) {
  return ukaz.split(/[;&|]+/).some(del => {
    const besede = del.trim().split(/\s+/)
    if (!besede.includes('rm')) return false
    const stikala = besede.filter(beseda => beseda.startsWith('-'))
    const ima = (kratko, dolgo) => stikala.some(s => s === dolgo || (!s.startsWith('--') && s.toLowerCase().includes(kratko)))
    return ima('r', '--recursive') && ima('f', '--force')
  })
}

const nevarniVzorci = [
  [/\bgit\b.*\bpush\b.*(--force|\s-f\b|\s\+\S)/, 'prisilni git push prepiše zgodovino na strežniku'],
  [/\bgit\b.*\breset\b.*--hard\b/, 'git reset --hard zavrže lokalne spremembe'],
  [/\bgit\b.*\bclean\b.*\s-[a-z]*f/, 'git clean -f briše nesledene datoteke'],
  [/\bdocker[ -]compose\b.*\bdown\b.*(\s-v\b|--volumes)/, 'docker compose down -v izbriše podatke baze'],
  [/cmd\/migrate\s+down\b/, 'migrate down lahko izbriše podatke'],
  [/\b(drop\s+(table|database|schema)|truncate)\b/i, 'DROP/TRUNCATE uniči podatke'],
  [/(^|[\s/"'=<])\.env(\*|\.(?!example\b)[\w.*]+)?(?=$|[\s"';|&>)])/, 'ukaz dostopa do datoteke .env s skrivnostmi'],
]

// Vrne razlog za blokado klica orodja ali null, če je klic dovoljen.
export function razlogZaBlokado(klic) {
  const vhod = klic.tool_input || {}
  if (klic.tool_name === 'Bash') {
    const ukaz = vhod.command || ''
    if (jeRmRf(ukaz)) return 'rm -rf briše nepovratno'
    const najden = nevarniVzorci.find(([vzorec]) => vzorec.test(ukaz))
    return najden ? najden[1] : null
  }
  // Read/Edit/Write imajo file_path, Grep ima path.
  const pot = vhod.file_path || vhod.path
  if (jeObcutljivaDatoteka(pot)) {
    return 'datoteka ' + basename(pot) + ' vsebuje skrivnosti (dovoljen je samo .env.example)'
  }
  return null
}
