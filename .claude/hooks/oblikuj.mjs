// PostToolUse kavelj: po urejanju oblikuje Go datoteko z gofmt.
// Starih datotek, ki že pred spremembo niso bile oblikovane, se ne dotakne,
// da v diffu ostane vidna samo dejanska sprememba (glej AGENTS.md).
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname } from 'node:path'

const pot = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path
if (!pot || !pot.endsWith('.go')) process.exit(0)

const git = (...argumenti) => spawnSync('git', argumenti, { cwd: dirname(pot), encoding: 'utf8' })

// Različica iz zadnjega commita; pri novi datoteki je ni (status != 0).
const stara = git('show', 'HEAD:./' + pot.split('/').pop())
if (stara.status === 0) {
  const preverba = spawnSync('gofmt', ['-l'], { input: stara.stdout, encoding: 'utf8' })
  if (preverba.stdout.trim() !== '') process.exit(0) // stara datoteka ni bila oblikovana
}

try {
  execFileSync('gofmt', ['-w', pot], { stdio: ['ignore', 'ignore', 'pipe'] })
} catch (napaka) {
  // Sintaktična napaka: agentu vrnemo sporočilo gofmt, urejanja pa ne blokiramo.
  console.error('gofmt: ' + String(napaka.stderr || napaka.message).trim())
  process.exit(1)
}
