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

## Dnevnik: naloga 7, zgodba US-11 »Iskanje mesta sodelavca«

Specifikacija: [docs/specs/002-iskanje-sodelavca](specs/002-iskanje-sodelavca/spec.md).
Opis funkcionalnosti: [colleague-search.md](colleague-search.md).
Orodje in model sta enaka kot pri nalogi 6 (Claude Code, `claude-fable-5-2`).

- Veščina `spec-zgodba` je bila poklicana z argumentom »US-11 Iskanje mesta
  sodelavca«; `spec.md`, `plan.md` in `tasks.md` so v ločenem commitu pred kodo.
  MCP strežnik `deskbooker-db` tokrat ni bil uporabljen; shema je prebrana iz
  migracij, kar je zapisano tudi v specifikaciji.
- Pred oddajo je bila pognana skripta veščine `preveri-pred-oddajo`
  (izhodna koda 0; `npm test` 113 testov, 0 padlih).
- Integracijski podtest »colleague search« na prazni PostgreSQL 17 bazi z
  `-race`: uspel.
- Ročno prek lokalnega API-ja: Ana rezervira mizo, Bojan jo najde z iskanjem
  »nov«; za dan brez rezervacije je `locations` prazen; neznano ime vrne
  prazen seznam; prekratko ime in včerajšnji datum vrneta 400; brez prijave 401.
- Stran ni bila ročno preverjena v brskalniku; preverjena je z UI testom v jsdom.

Popravek med delom: prvi zagon integracijskega testa je padel, ker je testna
priprava vstavila rezervacijo `CHECKED_IN` brez `checked_in_at`, kar baza
zavrne (`reservations_check_in_state_check`). Popravljena je priprava testa,
ne koda.

Pregled kode je naredil isti agent ob ponovnem branju diffa (ne ločen zagon in
ne človek); ugotovitve so v opisu PR-ja.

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
- Demo z agentom na živem API-ju: 3 klici orodij (dva bralna, en pisalni) in
  branje enega vira; brez napak. Rezervacija je bila nato potrjena z
  neposredno poizvedbo v bazi. Podrobnosti so v `mcp-server/README.md`.
- Namenski račun `mcp-agent@example.com` z vlogo `employee` je bil ustvarjen z
  običajno registracijo; geslo je samo v okolju.
- CI testov `mcp-server` ne izvaja, ker workflowa agent brez potrditve ne
  spreminja. To ostaja ročni korak za človeka.
