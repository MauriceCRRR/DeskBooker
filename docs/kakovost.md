# Kakovost in varnost kode (naloga 8)

Ta dokument opisuje preverjanja, ki tečejo ob vsakem pull requestu v `main`.
Dopolnjujejo osnovni CI/CD iz naloge 5 (`.github/workflows/ci-cd.yml`), ki
skrbi za teste enot in gradnjo. Datoteke iz naloge 5 so spremenjene samo za
varnostni popravek odvisnosti: različica Go (glej spodaj).

| Workflow | Kdaj teče | Kaj preveri | Kdaj pade |
| --- | --- | --- | --- |
| `e2e.yml` | vsak PR v `main` | 5 E2E testov v brskalniku | padel test |
| `quality.yml` | vsak PR v `main` | MegaLinter, Semgrep, Trivy | napaka linterja ali varnostna najdba |
| `agent-config.yml` | PR, ki spremeni datoteke AI agentov | statični pregled konfiguracije | najdba |

Vsi trije uporabljajo le `GITHUB_TOKEN`. Joba, ki izvajata kodo, imata pravico
samo za branje (`contents: read`). Komentar v PR objavi ločen job s pravico
`pull-requests: write`, ki kode iz PR-ja ne izvaja. Komentarji se objavijo le za
PR-je iz istega repozitorija. Gesla za testno bazo in JWT ključ se ustvarijo
naključno ob vsakem zagonu in se ne shranijo.

## E2E testi (`e2e/`)

Testi uporabljajo Playwright in tečejo proti celotni aplikaciji, ki jo zažene
`docker compose up` (PostgreSQL, migracije, Go API, React prek nginx).
Vsak test ustvari svoje račune, zato so testi neodvisni.

| Test | Tok |
| --- | --- |
| `01-registracija-in-prijava` | neujemajoči gesli → registracija → napačno geslo → prijava → profil → odjava → zaščitena stran preusmeri na prijavo |
| `02-urejanje-profila` | prijava → prazno ime se zavrne → sprememba imena in oddelka → ostane po osvežitvi |
| `03-pravice-zaposlenega` | zaposleni ne vidi skrbniških povezav; `/analytics`, `/admin/users`, `/admin/resources/new` zavrnejo dostop |
| `04-upravljanje-virov` | skrbnik doda mizo → vidi jo v seznamu in na `/desks` → deaktivira → ni je več na `/desks` |
| `05-rezervacija-in-check-in` | skrbnik doda mizo → zaposleni poišče termin za jutri → potrdi rezervacijo → PIN → check-in še ni odprt → termin ni več prost |

Skrbnika test nastavi v testni bazi z `docker compose exec postgres psql`,
enako kot opisuje README, ker aplikacija nima privzetega skrbnika.

Ob padlem testu Playwright shrani posnetek (`video.webm`), zaslonsko sliko in
sled. Workflow jih naloži kot artifact `e2e-posnetki-napak` (hranjen 7 dni) in
v PR doda komentar s povezavo na artifact.

Lokalni zagon (aplikacija mora teči na `http://localhost:5173`):

```bash
docker compose up -d --build --wait
cd e2e
npm ci
npx playwright install chromium
npx playwright test
```

Za druga vrata nastavi `E2E_BASE_URL`, za drugo domeno registracije `E2E_EMAIL_DOMAIN`.

## MegaLinter (`.mega-linter.yml`)

Na PR-ju MegaLinter preveri samo spremenjene datoteke (`VALIDATE_ALL_CODEBASE: false`).
Tako stare težave ne blokirajo novega dela, nova koda pa mora biti čista.

| Linter | Del | Konfiguracija | Kaj preveri |
| --- | --- | --- | --- |
| `JAVASCRIPT_ES` | frontend, e2e | `eslint.config.js` | možne napake (neuporabljene spremenljivke, nedosegljiva koda, `==`), vzdrževanost (kompleksnost do 15, globina do 4, do 5 parametrov, do 300 vrstic) |
| `GO_REVIVE` | backend | privzeta revive pravila | Go slog in vzdrževanost |
| `COPYPASTE_JSCPD` | cel projekt | `.jscpd.json` | podvojena koda; prag 3 %, blok od 8 vrstic in 60 žetonov |
| `REPOSITORY_SEMGREP` | spremenjene datoteke | `.semgrep/bliznjice.yml` | bližnjice (spodaj) |

`jscpd` izpusti teste, migracije, SQL skripte, lock datoteke in dokumentacijo,
ker je tam podobnost pričakovana. Ob uvedbi je bila podvojenost 1,30 % (7 klonov v Go kodi).

### Pravila proti bližnjicam (`.semgrep/bliznjice.yml`)

| Pravilo | Jezik | Primer, ki pade |
| --- | --- | --- |
| `prazen-catch` | JS/JSX | `try { ... } catch {}` |
| `prazna-obravnava-napake-go` | Go | `if err != nil { }` |
| `preskocen-test-js` | JS | `test.skip(...)`, `it.only(...)`, `test('x', { skip: true }, ...)` |
| `preskocen-test-go` | Go | `t.Skip(...)`, razen kadar manjka testna nastavitev (`if url == "" { t.Skip(...) }`) |
| `ni-implementirano` | JS | `throw new Error('Not implemented')` |
| `ni-implementirano-go` | Go | `panic("not implemented")`, `errors.New("TODO")` |

Pravila sem preizkusil na namenskih slabih primerih (vsa so se sprožila) in na
obstoječi kodi. Obstoječa koda ima en `catch` samo s komentarjem v
`frontend/src/auth-session.js:18`; ker se pravila uporabijo le za spremenjene
datoteke, ta PR ne pade. Ob spremembi te datoteke je treba napako obravnavati ali
namerno izjemo označiti z `// nosemgrep: prazen-catch` in razlogom.

## Varnost (`quality.yml`, job `varnost`)

- **Semgrep** z javnimi nabori `p/golang`, `p/javascript`, `p/react`, `p/secrets`
  pregleda `frontend`, `backend` in `e2e`, brez prijave in brez metrik.
- **Trivy** (`fs --scanners vuln`, HIGH in CRITICAL) pregleda odvisnosti v
  `frontend/package-lock.json`, `e2e/package-lock.json` in `backend/go.mod`.
- Skripta `.github/scripts/varnostno_porocilo.py` združi rezultate v tabelo
  (mesto, pravilo ali CVE, kaj popraviti) in job pade ob vsaki najdbi.
  Tabela gre v komentar PR-ja, ki se ob novem zagonu posodobi.

Orodja tečejo iz Docker slik, pripetih na verzijo in digest. Akcije GitHub so
pripete na commit SHA.

## Pregled konfiguracije AI agentov (`agent-config.yml`)

Workflow teče le, ko PR spremeni `.claude/`, `.mcp.json`, `AGENTS.md`,
`CLAUDE.md`, `SKILL.md`, `.cursor/`, `.codex/`, `.gemini/`, `.vscode/mcp.json`
ali `.github/copilot-instructions.md`. Skripta
`.github/scripts/agent_config_pregled.py` spremenjene datoteke samo prebere
in išče skrivnosti, žetone v konfiguraciji, izklop varovalk (npr.
`bypassPermissions`), prenos in zagon skript s spleta, nepripete MCP pakete,
nešifrirane MCP URL-je, poskuse prompt injectiona in nevidne znake.
MCP strežnikov iz PR-ja nikoli ne zažene. Rezultat objavi kot komentar v PR.

Snyk Agent Scan ni uporabljen: potrebuje Snyk račun in `SNYK_TOKEN`, za
pridobivanje opisov orodij pa zažene stdio MCP strežnike ali se poveže na
oddaljene. Na nepreverjenem PR-ju tega nočemo, zato je uporabljen ožji
statični pregled.

## Skladnost z ADR (`.claude/skills/skladnost-z-adr/SKILL.md`)

Dostopa do GitHub Agentic Workflows (GitHub Education) nisem mogel preveriti,
zato je uporabljena zamenjava: skill za Claude Code. Agent prebere diff PR-ja,
ADR-je v `docs/adr/` in povezano specifikacijo, nato poda tabelo neskladij z
mestom in predlogom popravka. Nejasna pravila označi kot dvoumnost. Skill sem
izvedel na tem PR-ju; poročilo je v komentarju PR-ja.

## Kaj je bilo preverjeno (7. 12. 2026, PR #2 v forku)

- E2E: vseh 5 testov je uspelo lokalno in v GitHub Actions
  ([zagon 47911637493](https://github.com/MauriceCRRR/DeskBooker/actions/runs/47911637493)).
- Padel test: začasna namerna napaka (commit `0dbafa4`, nato revert) je ustavila
  preverjanje, naložila artifact s `video.webm`, sliko in sledjo ter v PR dodala
  komentar s povezavo ([zagon 47912313181](https://github.com/MauriceCRRR/DeskBooker/actions/runs/47912313181)).
- MegaLinter: ESLint in Semgrep pravila sta pregledala 8 spremenjenih datotek, brez napak.
  MegaLinter izpis jscpd prikaže le ob napaki; zato sem njegov ustvarjeni
  `jscpd-config.json` ponovil lokalno: 110 datotek, 1,30 % (pod 3 %), pri pragu 1 % pade.
- Pravila proti bližnjicam so sprožila vse namerne slabe primere (JS in Go),
  pogojen `t.Skip` in `catch` z obravnavo pa ne.
- Varnost: Semgrep brez najdb; Trivy je najprej našel 17 HIGH v backendu
  (`golang.org/x/crypto` v0.45.0, `golang.org/x/net` v0.47.0), job je padel,
  tabela s popravki je v komentarju PR-ja
  ([zagon 47912887785](https://github.com/MauriceCRRR/DeskBooker/actions/runs/47912887785)).
  To je pravi primer padca varnostnega preverjanja.
- Popravek: `x/crypto` v0.60.0 in `x/net` v0.63.0 (z njima `x/sys`, `x/text`,
  `x/sync`), ki zahtevata Go 1.26. Go je zato povsod 1.26.11 (najnovejša
  izdaja najstarejše podprte veje): `backend/go.mod`, `golang:1.26.11-alpine` v
  `backend/Dockerfile`, `GO_VERSION` v `ci-cd.yml` in README-ja. Brez izjem in
  brez spremembe pragov. Lokalno: ista slika Trivy 0.77.0 na starem `go.mod`
  najde 17 HIGH, na novem 0; `govulncheck` brez najdb; `gofmt`, `go vet`,
  `go test -race` (s PostgreSQL 17) in `docker build` backenda uspejo.
- Slika backenda: lokalni `trivy image` (Trivy 0.77.0, baza z dne 7. 12. 2026,
  `--scanners vuln`, HIGH in CRITICAL, vključno s sistemskimi paketi) je na
  `alpine:3.22` (3.22.8) našel 7 HIGH, vse s popravkom: `busybox`,
  `busybox-binsh` in `ssl_client` 1.37.0-r20 (CVE-2026-140044), `libcrypto3`
  in `libssl3` 3.5.9-r0 (CVE-2026-107494, CVE-2026-124709). `backend/Dockerfile`
  in `backend/release.Dockerfile` zato uporabljata `alpine:3.25.0`, pripet na
  digest (`sha256:6944…78bc`, izdaja 3. 12. 2026, podpora do 1. 11. 2028).
  Nameščeno: `busybox` 1.38.0-r9, `libssl3`/`libcrypto3` 3.5.10-r0. Ista
  preverba na obeh slikah (razvojna in izdajna iz binarnih datotek kot v CI):
  0 najdb v Alpine paketih in Go binarnih datotekah, brez izjem. Obe sliki
  sta z enkratno bazo PostgreSQL 17 izvedli migracije in vrnili
  `/api/health/db` `{"database":"connected","status":"ok"}`, kot uporabnik `app`.
- Pregled agent konfiguracije je pregledal `SKILL.md` brez najdb in objavil komentar;
  na namenskih slabih primerih je našel vse vrste težav.
- `ci-cd.yml` iz naloge 5 ostane zelen na tej veji.

## Znane vrzeli

- Trivy v CI pregleda le odvisnosti (`fs`), ne končne slike. Sliko backenda
  sem pregledal lokalno (spodaj); ob novih CVE v Alpine paketih je treba
  pregled ponoviti in posodobiti digest osnovne slike.
- Trivy 0.77.0 Alpine 3.25 še nima na seznamu EOL in izpiše opozorilo
  `This OS version is not on the EOL list`. Na zaznavo ranljivosti to ne
  vpliva: baza ima vedro `alpine 3.25` z istimi CVE in verzijami popravkov.
- Obstoječi frontend ima 9 napak ESLint po teh pravilih, vse zaradi
  kompleksnosti nad 15 (npr. `ResourceSearchPage`, `validateSearchFilters`).
  Pokažejo se, ko PR spremeni te datoteke. `frontend/eslint.config.js` iz
  naloge 5 ostane za `npm run lint`; korenski `eslint.config.js` uporablja MegaLinter.
- Skript za varnostno poročilo in pregled agentov se izvede iz kode PR-ja.
  Job ima le pravico za branje, zato spremenjen skript ne more pisati v
  repozitorij; lahko pa skrije najdbe, zato mora spremembe teh skript
  pregledati človek.
- Komentarji se ne objavijo za PR-je iz tujih forkov, ker GitHub tam
  `GITHUB_TOKEN` omeji na branje. Rezultati so takrat v artifactih in v
  povzetku zagona.
