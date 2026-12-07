# AGENTS.md – navodila za AI agente v DeskBookerju

DeskBooker je sistem za rezervacijo miz, sejnih sob in parkirišč.
React aplikacija kliče Go REST API, podatki so v PostgreSQL.
Ta datoteka je kratka namenoma: podrobnosti so v `docs/`, tukaj je samo to,
kar agent potrebuje pri vsaki nalogi.

## Struktura

| Pot | Vsebina |
| --- | --- |
| `backend/cmd/` | Vstopne točke: `server`, `migrate`, `seed` |
| `backend/internal/<področje>/` | HTTP handlerji po področjih (`auth`, `resources`, `reservations`, ...) |
| `backend/internal/repository/` | Ves SQL; handlerji SQL-a ne pišejo |
| `backend/internal/server/` | Router, CORS in registracija poti |
| `backend/migrations/` | Oštevilčene SQL migracije (`up` in `down`) |
| `frontend/src/` | `*-api.js` (klici API-ja), čista logika in testi `*.test.js` |
| `frontend/src/components/` | React strani in komponente |
| `frontend/scripts/` | UI testi z jsdom (`*-ui.test.mjs`) |
| `docs/` | Zasnova, podatkovni model, opis API-jev po področjih |
| `docs/05-uporabniske-zgodbe.md` | Uporabniške zgodbe US-01 do US-15 z merili sprejemljivosti |
| `docs/adr/` | Arhitekturne odločitve; nova odločitev = nov ADR po `adr-template.md` |
| `docs/specs/NNN-ime/` | `spec.md`, `plan.md`, `tasks.md` za vsako zgodbo, ki jo dela agent |
| `mcp-server/` | MCP strežnik nad REST API-jem (`@modelcontextprotocol/sdk`) |

## Ukazi

Backend (vedno iz mape `backend`):

```bash
gofmt -l .            # oblika; izpis mora biti prazen
go vet ./...          # lint
go test ./...         # testi (integracijski se brez testne baze preskočijo)
go build ./...
go run ./cmd/migrate up && go run ./cmd/server   # lokalni zagon
```

Frontend (vedno iz mape `frontend`):

```bash
npm ci
npm run lint          # ESLint
npm test              # node --test, seznam datotek je v package.json
npm run build
npm run dev           # http://localhost:5173
```

MCP strežnik (iz mape `mcp-server`): `npm ci && npm test`. CI ga preverja v jobu `mcp-server`.

Iste preverbe izvaja CI ob vsakem PR-ju (`.github/workflows/ci-cd.yml`, opis v `docs/ci.md`).
Baza za lokalni razvoj: `docker compose up -d postgres` iz korena. Zagon celote
in nastavitve `.env` opisuje `README.md`.

## Potek dela

1. Preden pišeš kodo, preberi zgodbo v `docs/05-uporabniske-zgodbe.md` in
   pripravi `docs/specs/NNN-ime/{spec,plan,tasks}.md` (veščina `spec-zgodba`).
2. Delaj na svoji veji `feature/...`, nikoli neposredno na `main`.
3. Sproti odkljukaj naloge v `tasks.md`.
4. Pred oddajo poženi vse preverbe (veščina `preveri-pred-oddajo`). PR oddaj
   samo, če so zelene, in v opis napiši, kaj si dejansko pognal.
5. Novo ali spremenjeno API pot opiši v `docs/` in jo dodaj v README mape.

## Dogovori v kodi

- Koda naj bo preprosta in berljiva. Brez novih abstrakcij, če jih rabi samo en klic.
- Besedila za uporabnika so v slovenščini. Imena v kodi in JSON polja so angleška.
- V novi programski kodi pišemo slovenske besede brez č, š, ž (c, s, z); komentarjev
  samo toliko, kot je nujno.
- Napaka API-ja ima vedno obliko `{"error":{"code":"...","message":"..."}}`.
- Uporabnika handler prebere iz JWT (`c.GetString("auth_user_id")`), nikoli iz telesa zahteve.
- Tuja rezervacija se obnaša kot neobstoječa (HTTP 404), da ne razkrijemo, da obstaja.
- PIN za check-in se vrne samo ob ustvarjanju rezervacije, v seznamih nikoli.
- Nove skupine poti registriraj s svojo funkcijo `server.Register...` (vzorec:
  `backend/internal/server/analytics.go`), ne z novim parametrom v `router.go`.
- Vsak handler ima test z lažno shrambo (vzorec: `reservations/check_in_test.go`).
- Frontend: klic API-ja gre v `src/<ime>-api.js` prek `authorizedFetch`, čista
  logika v svojo datoteko s testom, stran v `src/components/`.
- Nov frontend test dodaj na seznam v skriptah `test` in `test:coverage` v
  `frontend/package.json`, sicer se ne izvede.
- Go koda mora biti oblikovana z `gofmt`; CI neoblikovano kodo zavrne.
- Nove odvisnosti samo, če brez njih ne gre, in jih omeni v opisu PR-ja.

## Meje dovoljenj

Brez izrecne potrditve človeka agent **ne sme**:

- spreminjati ali brisati obstoječih migracij v `backend/migrations/`; nova
  migracija je dovoljena samo, če je v `plan.md` utemeljena in ima `down`;
- spreminjati `.github/workflows/` in drugih CI nastavitev;
- brati, izpisovati ali spreminjati `.env`, `.env.local` in drugih datotek s
  skrivnostmi (dovoljeni so samo `.env.example`);
- poganjati `go run ./cmd/migrate down`, `docker compose down -v`, `DROP`/`TRUNCATE`
  na razvojni bazi, `git push --force`, `git reset --hard` ali `rm -rf`;
- združevati PR-jev, objavljati komentarjev v tujih repozitorijih ali pisati
  sodelavcem v imenu človeka.

Del teh pravil uveljavlja `.claude/settings.json` (pravila `deny`/`ask` in
kavelj `.claude/hooks/varuj.mjs`). Kavelj ni popolna zaščita, zato pravila
veljajo tudi tam, kjer te nič ne ustavi.

Skrivnosti (gesla, JWT ključ, žetoni) ne sodijo v kodo, teste, dokumentacijo,
`.mcp.json` ali opis PR-ja. Uporabi spremenljivke okolja.

## Orodja agenta

- **Veščini:** `.claude/skills/spec-zgodba` in `.claude/skills/preveri-pred-oddajo`.
- **Kavlja:** `oblikuj.mjs` po urejanju oblikuje Go datoteke z `gofmt`;
  `varuj.mjs` blokira občutljive datoteke in nevarne ukaze.
- **MCP:** `.mcp.json` nastavi strežnik `deskbooker-db` (samo branje razvojne
  baze). Povezovalni niz bere iz `DESKBOOKER_DEV_DATABASE_URL`. Uporabi ga, da
  preveriš dejansko shemo in omejitve, preden pišeš SQL v `repository`.
  Strežnik `deskbooker` (`mcp-server/`) dela prek API-ja kot namenski
  zaposleni; z njim preizkusi tok rezervacije, ne uporabljaj ga na produkciji.
