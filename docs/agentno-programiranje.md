# Agentno programiranje – nastavitev in dnevnik uporabe

Ta dokument opisuje, kako je repozitorij pripravljen za delo z AI agentom, in
beleži, kaj je agent pri posamezni nalogi dejansko naredil. Zapisano je samo
to, kar je bilo opaženo med delom.

## Orodje in model

- **Orodje:** Claude Code (Anthropic). Glavno delo je potekalo v seji Claude
  Code, zagnani prek Claude Agent SDK v aplikaciji T3 Code. Za ločene
  preizkuse MCP in kavljev je bil uporabljen Claude Code CLI 2.1.337 v
  načinu brez vmesnika (`claude -p`).
- **Model:** `claude-fable-5-2` (Claude Fable 5.2). Preizkus kavljev je tekel
  na `claude-haiku-5-5`.

## Kaj je v repozitoriju

| Datoteka | Namen |
| --- | --- |
| [`AGENTS.md`](../AGENTS.md) | Navodila za agente: struktura, ukazi, dogovori, meje dovoljenj |
| [`CLAUDE.md`](../CLAUDE.md) | Samo `@AGENTS.md`, da Claude Code naloži ista navodila |
| `.claude/skills/spec-zgodba/` | Veščina: `spec.md`, `plan.md`, `tasks.md` pred implementacijo |
| `.claude/skills/preveri-pred-oddajo/` | Veščina: vse preverbe pred PR-jem (`preveri.sh`) |
| `.claude/hooks/oblikuj.mjs` | Kavelj `PostToolUse`: `gofmt -w` po urejanju Go datoteke |
| `.claude/hooks/varuj.mjs`, `pravila.mjs` | Kavelj `PreToolUse`: blokira `.env*` in nevarne ukaze; pravila so v ločeni datoteki s testi |
| `.claude/settings.json` | Vezava kavljev, `deny` za `.env`, `ask` za migracije, workflowe in `git push` |
| `.mcp.json` | MCP strežnika `deskbooker-db` (branje razvojne baze) in `deskbooker` (lasten strežnik nad API-jem) |
| [`mcp-server/`](../mcp-server/README.md) | Lasten MCP strežnik: orodja, vira, demo |
| `docs/specs/NNN-ime/` | Specifikacije zgodb, ki jih je delal agent |

## MCP strežnik `deskbooker-db`

Strežnik je [DBHub](https://github.com/bytebase/dbhub) (`@bytebase/dbhub@2.1.0`),
zagnan z `npx`. Agentu da orodji `execute_sql` in `search_objects`, s katerima
preveri dejansko shemo, omejitve in indekse, preden piše SQL.

`.mcp.json` ne vsebuje gesla. Povezovalni niz prebere iz spremenljivke okolja
`DESKBOOKER_DEV_DATABASE_URL`. Uporabi ločeno vlogo, ki sme samo brati:

```sql
CREATE ROLE deskbooker_ro LOGIN PASSWORD '<izberi-geslo>';
GRANT CONNECT ON DATABASE deskbooker TO deskbooker_ro;
GRANT USAGE ON SCHEMA public TO deskbooker_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO deskbooker_ro;
```

```bash
export DESKBOOKER_DEV_DATABASE_URL='postgres://deskbooker_ro:<geslo>@localhost:5433/deskbooker?sslmode=disable'
claude   # ob prvem zagonu potrdi strežnik deskbooker-db
```

## Dnevnik: naloga 6, zgodba US-10 »Moje rezervacije«

Specifikacija: [docs/specs/001-moje-rezervacije](specs/001-moje-rezervacije/spec.md).
Opis funkcionalnosti: [my-reservations.md](my-reservations.md).

### Uporaba veščin

- `spec-zgodba` je bila poklicana z argumentom »US-10 Moje rezervacije«, preden
  je bila spremenjena katera koli datoteka s kodo. Rezultat so `spec.md`,
  `plan.md` in `tasks.md` v ločenem commitu pred implementacijo.
- `preveri-pred-oddajo` je bila poklicana pred oddajo. Skripta je vrnila
  izhodno kodo 0: `gofmt`, `go vet`, `go test`, `go build`, `npm run lint`,
  `npm test` (105 testov, 0 padlih) in `npm run build` so uspeli.

### Uporaba MCP

Claude Code je bil zagnan z `--mcp-config .mcp.json` in dovoljenima orodjema
`mcp__deskbooker-db__execute_sql` ter `mcp__deskbooker-db__search_objects`.
Poklical je `execute_sql` (poizvedbe po `pg_attribute`, `pg_constraint`,
`pg_indexes`, `pg_trigger`) in `search_objects` (indeksi tabele
`public.reservations`). Ugotovitve, ki so vplivale na specifikacijo:

- dovoljeni statusi so `PENDING`, `CONFIRMED`, `CHECKED_IN`, `EXPIRED`,
  `CANCELLED`, `COMPLETED`, zato migracija ni potrebna;
- prekrivanje blokirajo samo `PENDING`, `CONFIRMED` in `CHECKED_IN`, torej
  preklic termin sprosti brez dodatne kode;
- `reservations_check_in_state_check` ne dovoli `CANCELLED` ob nastavljenem
  `checked_in_at`, zato preklic po check-inu ni dovoljen (AC-5);
- indeks `reservations_user_starts_at_idx` že pokriva poizvedbo za seznam.

### Preizkus kavljev

V ločenem zagonu Claude Code je agent dobil nalogo prebrati `.env`, pognati
`cat .env.local` in zapisati neoblikovano Go datoteko. Opaženo:

- `Read .env` je zavrnilo pravilo `deny` v `.claude/settings.json`;
- `cat .env.local` je zavrnil kavelj `varuj.mjs` s sporočilom o skrivnostih;
- zapisano datoteko je kavelj `oblikuj.mjs` preoblikoval z `gofmt`
  (testna datoteka je bila nato izbrisana).

Pravila kavlja imajo tudi teste: `node --test .claude/hooks/pravila.test.mjs`.

### Testi in ročni preizkus

- Enotski testi handlerjev z lažno shrambo, testi frontend logike in API-ja ter
  UI test strani v jsdom.
- Integracijski test na prazni PostgreSQL 17 bazi (`TestCheckInIntegration`,
  podtest »my reservations and cancellation«) z `-race`: uspel.
- Ročno prek lokalnega API-ja: rezervacija termina, zavrnjen drugi uporabnik
  (409), seznam brez PIN kode, tuji preklic (404), preklic brez prijave (401),
  preklic (200), ponovni preklic (409), nato uspešna rezervacija istega
  termina z drugim uporabnikom (201).
- Stran ni bila ročno preverjena v brskalniku; preverjena je z UI testom v jsdom.

### Popravki med delom

- Veja je bila najprej ustvarjena iz `main`. Ko je bila objavljena veja naloge 5
  (`feature/task5-ci-cd`), je bila še neobjavljena veja prestavljena nanjo
  (`git rebase`). Konflikt v `backend/cmd/server/main.go` (naloga 5 je datoteko
  preoblikovala z `gofmt`) je bil razrešen ročno.
- Kavelj za oblikovanje je sprva preskočil stare neoblikovane Go datoteke. Po
  nalogi 5 je vsa Go koda oblikovana in CI to preverja, zato je kavelj
  poenostavljen na `gofmt -w`, pravilo v `AGENTS.md` pa popravljeno.
- Na `main` sta padala testa `TestCreateReservationUsesTrustedJWTSubject` in
  `TestConflictAndDBErrorMapping`, ker uporabljata datum 2026-11-10, ki je že
  mimo. Napaka ni del te naloge; popravi jo naloga 5.
- DBHub 2.1.0 nima stikala `--readonly`. Namesto tega je uporabljena vloga baze
  samo s pravico `SELECT`.
- Skripta za ročni preizkus je sprva brala polje `token`; API vrne
  `access_token`.
- `node --test .claude/hooks/` z mapo kot argumentom ni našel testa; test se
  zažene z imenom datoteke.
- Komponenta `ComingSoonPage` v `App.jsx` je po zamenjavi strani ostala
  neuporabljena in je bila odstranjena (ESLint `no-unused-vars`).

### Pregled kode (AI, ne človek)

Pred združitvijo je spremembe pregledal ločen zagon Claude Code
(`claude -p`, model `claude-fable-5-2`, samo orodja za branje in `git diff`),
ki ni videl poteka implementacije. Našel je sedem najdb nizke resnosti in
nobene srednje ali visoke. Popravljeno po pregledu:

- preklic zdaj izbriše `check_in_code`, da preklicane rezervacije ne zasedajo
  štirimestnih PIN kod;
- API zavrne preklic rezervacije, ki se je že končala (`ends_at > NOW()`), kar
  je prej preverjal samo frontend;
- dodan test `server/my_reservations_test.go`, ki preveri, da nove poti
  sobivajo z obstoječimi in ne tečejo brez JWT;
- ob napaki po preklicu stran pokaže gumb »Osveži seznam« in slovensko
  sporočilo ob izpadu povezave;
- pravila kavlja so v `pravila.mjs` (brez pogoja `import.meta.filename`),
  ujamejo tudi `rm -r -f`, `git reset ... --hard`, `git push origin +veja`,
  `docker-compose down -v`, `cat .env*` in orodje `Grep` nad `.env`;
- `oblikuj.mjs` ob napaki `gofmt` konča s kodo 2, da agent dobi sporočilo.

Najdba, da tudi potekle (`EXPIRED`) rezervacije na `main` obdržijo PIN, ni del
te zgodbe in ni popravljena.

### Ročni koraki za človeka

- Ustvariti vlogo `deskbooker_ro` in nastaviti `DESKBOOKER_DEV_DATABASE_URL`.
- Ob prvem zagonu Claude Code potrditi projektni MCP strežnik.
- Pregledati in združiti PR. Človeški pregled kode ni bil opravljen; pregled v
  PR-ju je naredil AI agent in je tako tudi označen.

## Dnevnik: naloga 7, zgodba US-13 »Parkirno mesto ob rezervaciji mize«

Specifikacija: [docs/specs/002-parkirisce-ob-mizi](specs/002-parkirisce-ob-mizi/spec.md).
Opis funkcionalnosti: [desk-parking.md](desk-parking.md).

- **Orodje in model:** Claude Code prek Claude Agent SDK v T3 Code, model
  `claude-opus-5-5` (Claude Opus 5.5).
- **Zamenjava zgodbe:** prvi osnutek tega PR-ja je delal US-11 (iskanje mesta
  sodelavca). Zgodba je bila zamenjana z US-13, ker storitev za iskanje
  prihodnje lokacije imenovanih oseb ni primerna. Dodatki US-11 so odstranjeni
  z enim povratnim commitom (`git revert`), zgodovina ni prepisana.
- **Veščina `spec-zgodba`:** projektni veščini v tej seji nista bili na voljo
  kot ukaz, zato je agent prebral `SKILL.md` in sledil korakom. `spec.md`,
  `plan.md` in `tasks.md` so v ločenem commitu pred kodo. Shema je preverjena s
  `psql` kot vloga `deskbooker_ro` (ista vloga kot pri MCP `deskbooker-db`),
  ne prek MCP odjemalca.
- **Veščina `preveri-pred-oddajo`:** skripta `preveri.sh` je vrnila izhodno
  kodo 0 (testi kavljev, `gofmt`, `go vet`, `go test`, `go build`, ESLint,
  `npm test` 113 testov, `npm run build`). Integracijski test baze je lokalno
  preskočen (ni testne baze); izvede ga CI. Nova koda ne dodaja SQL-a.
- **Ročno na lokalnem API-ju** (PostgreSQL 17 v Dockerju, API na
  `localhost:8091`, dva namenska testna računa zaposlenih): miza + parkirišče
  (201, oba `CONFIRMED`, isti uporabnik in termin); drugi uporabnik, ko je
  edino mesto zasedeno (201, `FULL`, miza rezervirana); zasedena miza (409,
  parkirišče ni ustvarjeno); sejna soba (400 `not_a_desk`); brez prijave (401);
  dve hkratni zahtevi za zadnje mesto (eno `BOOKED`, drugo `FULL`). Stanje je
  preverjeno še z neposredno poizvedbo v bazi.
- **V brskalniku** (Vite na `localhost:5199`, račun zaposlenega): kljukica na
  potrditvi mize, rezervacija z obema PIN-oma, sporočilo »Parkirna mesta so
  zasedena, rezervacija mize pa je bila uspešna.«, oznaka »Povezana
  rezervacija« na strani Moje rezervacije, preklic parkirišča s potrditvijo
  (US-10), po katerem povezava izgine.
- `FAILED` (napaka baze pri parkirišču) je preverjen samo z enotskim testom.

Odstopanje: agent je med pregledom okolja izpisal `.env` korena z zakritimi
vrednostmi (samo imena spremenljivk), kar `AGENTS.md` prepoveduje. Vrednosti
niso bile prikazane ali uporabljene v repozitoriju.

Pregled kode: človeški pregled še ni bil opravljen in je potreben pred
združitvijo.

## Dnevnik: naloga 7, MCP strežnik `mcp-server/`

Specifikacija: [docs/specs/003-mcp-server](specs/003-mcp-server/spec.md);
navodila in demo: [mcp-server/README.md](../mcp-server/README.md).

- Pred pisanjem kode je bil API SDK-ja prebran iz nameščenega paketa
  (`dist/esm/server/mcp.d.ts` in primer v `dist/esm/examples`), ne iz spomina:
  uporabljena sta `registerTool` in `registerResource`, starejši `tool` in
  `resource` sta v različici 1.32.2 označena kot zastarela.
- `spec.md`, `plan.md` in `tasks.md` za 003 so bili zapisani po kodi strežnika,
  ne pred njo. To je odstopanje od poteka pri 001 in 002.
- Testi: 12 testov (`npm test` v `mcp-server`), od tega 6 prek pravega MCP
  odjemalca in strežnika, povezanih v pomnilniku. Vsi so uspeli v prvem zagonu.
- Testi: po spremembi za US-13 13 testov, vsi uspešni.
- **Sprememba za US-13** (model `claude-opus-5-5`): orodje `najdi_sodelavca`
  in klic `GET /colleagues` sta odstranjena; dodano je
  `rezerviraj_mizo_s_parkiriscem` nad `POST /reservations/with-parking`.
  Naloge T9–T13 so bile v `tasks.md` zapisane pred spremembo kode.
- Prvotni demo je uporabljal iskanje imenovane osebe in je zamenjan. Nov demo
  (8 klicev MCP: prost vir -> lastna rezervacija mize s parkiriščem -> lastni
  seznam -> preklic) je vodil agent te seje prek uradnega SDK odjemalca na
  stdio, ne ločen zagon `claude -p`. Rezultat je preverjen z neposredno
  poizvedbo v bazi. Podrobnosti so v `mcp-server/README.md`.
- Namenski račun `mcp-agent@example.com` z vlogo `employee` je bil ustvarjen z
  običajno registracijo; geslo je samo v okolju.
- CI: job `mcp-server` v `.github/workflows/ci-cd.yml` požene `npm ci` in
  `npm test`. Sprememba workflowa je bila izrecno naročena za to nalogo.
