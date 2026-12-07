// Zagon: node --test .claude/hooks/pravila.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { razlogZaBlokado } from './pravila.mjs'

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

test('Grep po datoteki s skrivnostmi je blokiran', () => {
  assert.ok(razlogZaBlokado({ tool_name: 'Grep', tool_input: { pattern: 'JWT', path: 'backend/.env' } }))
  assert.equal(razlogZaBlokado({ tool_name: 'Grep', tool_input: { pattern: 'JWT', path: 'backend' } }), null)
})

test('blokira nevarne ukaze', () => {
  for (const ukaz of [
    'rm -rf backend', 'rm -fr .', 'git push --force origin main', 'git push -f',
    'git reset --hard HEAD~1', 'git clean -fd', 'docker compose down -v',
    'cd backend && go run ./cmd/migrate down', 'psql -c "DROP TABLE users"',
    'psql -c "truncate reservations"', 'cat .env', 'grep JWT_SECRET ../.env', 'cp .env.local /tmp/x',
    'rm -r -f backend', 'rm --recursive --force backend', 'git reset HEAD~1 --hard', 'git -C backend reset --hard',
    'git push origin +main', 'docker compose -f x.yml down -v', 'docker-compose down --volumes', 'cat .env*',
  ]) assert.ok(bash(ukaz), ukaz)
})

test('običajnih ukazov ne ovira', () => {
  for (const ukaz of [
    'go test ./...', 'npm test', 'git push origin feature/x', 'git status', 'rm dist/app.js',
    'docker compose down', 'docker compose up -d postgres', 'go run ./cmd/migrate up',
    'cp .env.example .env.example.bak', 'cat .env.example', 'go test ./internal/config -run TestEnv',
    'rm -r dist', 'rm -f dist/app.js', 'git reset HEAD~1', 'echo a && rm -f x; ls -r',
  ]) assert.equal(bash(ukaz), null, ukaz)
})
