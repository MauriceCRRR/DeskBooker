// PostToolUse kavelj: urejeno Go datoteko oblikuje z gofmt, ker CI zavrne neoblikovano kodo.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const pot = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path
if (!pot || !pot.endsWith('.go')) process.exit(0)

try {
  execFileSync('gofmt', ['-w', pot], { stdio: ['ignore', 'ignore', 'pipe'] })
} catch (napaka) {
  // Izhodna koda 2 vrne napako gofmt agentu.
  console.error('gofmt: ' + String(napaka.stderr || napaka.message).trim())
  process.exit(2)
}
