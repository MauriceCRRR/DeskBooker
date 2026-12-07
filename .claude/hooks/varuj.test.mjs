// Zagon: node --test .claude/hooks/varuj.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { razlogZaBlokado } from './varuj.mjs'

const bash = command => razlogZaBlokado({ tool_name: 'Bash', tool_input: { command } })
const datoteka = (tool_name, file_path) => razlogZaBlokado({ tool_name, tool_input: { file_path } })

test('blokira datoteke s skrivnostmi, primer pa dovoli', () => {
  for (const pot of ['/repo/.env', '/repo/frontend/.env.local', '.env.production']) {
    assert.ok(datoteka('Read', pot), pot)
    assert.ok(datoteka('Write', pot), pot)
  }
  for (const pot of ['/repo/.env.example', '/repo/backend/internal/config/env.go', '/repo/README.md']) {
    assert.equal(datoteka('Edit', pot), null, pot)
  }
})

test('blokira nevarne ukaze', () => {
  for (const ukaz of [
    'rm -rf backend', 'rm -fr .', 'git push --force origin main', 'git push -f',
    'git reset --hard HEAD~1', 'git clean -fd', 'docker compose down -v',
    'cd backend && go run ./cmd/migrate down', 'psql -c "DROP TABLE users"',
    'psql -c "truncate reservations"', 'cat .env', 'grep JWT_SECRET ../.env', 'cp .env.local /tmp/x',
  ]) assert.ok(bash(ukaz), ukaz)
})

test('običajnih ukazov ne ovira', () => {
  for (const ukaz of [
    'go test ./...', 'npm test', 'git push origin feature/x', 'git status', 'rm dist/app.js',
    'docker compose down', 'docker compose up -d postgres', 'go run ./cmd/migrate up',
    'cp .env.example .env.example.bak', 'cat .env.example', 'go test ./internal/config -run TestEnv',
  ]) assert.equal(bash(ukaz), null, ukaz)
})
