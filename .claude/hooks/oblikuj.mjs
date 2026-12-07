// PostToolUse kavelj: po urejanju oblikuje Go datoteko z gofmt.
// CI zavrne neoblikovano Go kodo (stopnja lint), zato jo oblikujemo sproti.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const pot = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path
if (!pot || !pot.endsWith('.go')) process.exit(0)

try {
  execFileSync('gofmt', ['-w', pot], { stdio: ['ignore', 'ignore', 'pipe'] })
} catch (napaka) {
  // Sintaktična napaka: agentu vrnemo sporočilo gofmt, urejanja pa ne blokiramo.
  console.error('gofmt: ' + String(napaka.stderr || napaka.message).trim())
  process.exit(1)
}
