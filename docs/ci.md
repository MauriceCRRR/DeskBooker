# CI/CD

Workflow: [`.github/workflows/ci-cd.yml`](../.github/workflows/ci-cd.yml).
Teče ob vsakem pull requestu in ob vsakem pushu na `main`.
E2E testi ter preverjanja kakovosti in varnosti so v ločenih workflowih,
opisanih v [kakovost.md](kakovost.md).

| Stopnja | Kaj naredi | Frontend | Backend |
| --- | --- | --- | --- |
| `lint` | statična analiza | ESLint (`npm run lint`) | `gofmt -l` + `go vet` |
| `build` | gradnja in pakiranje | `vite build` → Pages artefakt `github-pages` | Linux binarki `server`, `migrate` + `migrations/` → artefakt `backend-release` |
| `test` | testi in pokritost | `node --test` s pokritostjo (lcov) | `go test -race` s pokritostjo; integracijski test na PostgreSQL 17 (service container) |
| `deploy` | namestitev | GitHub Pages | slika `ghcr.io/mauricecrrr/deskbooker-backend` → Render (deploy hook) |

- `lint`, `build` in `test` so ločeni in obvezni (branch protection na `main`).
- Odvisnosti se predpomnijo (`setup-node` npm cache, `setup-go` modul/gradbeni cache).
- Poročila pokritosti so arhivirana kot artefakt `coverage` (`lcov.info`, `coverage.out`, `coverage.html`).
- `deploy` teče **samo po združitvi na `main`** in samo, če so vse tri stopnje uspešne.
  Uporabi artefakte iz `build` brez ponovne gradnje, v GitHub okolju `production`.
- Skrivnosti so samo v okolju `production` (npr. `BACKEND_DEPLOY_HOOK_URL`).
  Javne nastavitve frontenda so repo spremenljivke `API_BASE_URL` in `REGISTRATION_EMAIL_DOMAIN`.
- Backend tece na Render (brezplacni web service iz slike + brezplacni PostgreSQL):
  https://deskbooker-api.onrender.com/api. Prvi zahtevek po mirovanju traja do ene minute.

## Lokalno enako kot v CI

```bash
cd frontend && npm ci && npm run lint && npm run test:coverage && npm run build
cd ../backend && gofmt -l . && go vet ./... && go test ./... && go build ./...
```

Integracijski test s pravo bazo se brez `CHECK_IN_TEST_DATABASE_URL` preskoči. Uporabi samo
prazno, ločeno testno bazo:

```bash
go test -race ./internal/repository -run TestCheckInIntegration -count=1 -v
```

## Docker smoke

Skripta `scripts/docker-smoke.py` ustvari testni račun, zato jo zaganjaj samo v ločenem
Compose projektu s svojim `.env` in praznim volume (`COMPOSE_PROJECT_NAME=deskbooker-smoke`,
`REGISTRATION_EMAIL_DOMAIN=example.com`, nato `docker compose up -d --build --wait`,
`python3 scripts/docker-smoke.py`, `docker compose down`). Več v [docker.md](docker.md).
