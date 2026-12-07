# DeskBooker MCP strežnik

MCP strežnik, prek katerega AI agent uporablja DeskBooker kot zaposleni:
poišče prost vir, ugotovi, kje sedi sodelavec, rezervira in prekliče.
Zgrajen je na uradnem SDK-ju [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk)
in kliče samo DeskBooker REST API; do baze nima dostopa.

Specifikacija: [docs/specs/003-mcp-server](../docs/specs/003-mcp-server/spec.md).

## Zagon

Potrebuješ Node.js 22.12+ in delujoč DeskBooker API (glej [glavni README](../README.md)).

```bash
cd mcp-server
npm ci
npm test          # 12 testov, API je v testih lažen
```

Strežnik teče prek stdio, zato ga običajno zažene MCP odjemalec. Ročni zagon:

```bash
export DESKBOOKER_API_URL=http://localhost:8080/api
export DESKBOOKER_MCP_EMAIL=mcp-agent@example.com
export DESKBOOKER_MCP_PASSWORD='<geslo namenskega računa>'
npm start
```

Brez vseh treh spremenljivk se strežnik ne zažene in izpiše, katera manjka.

## Nastavitve in namenski račun

| Spremenljivka | Pomen |
| --- | --- |
| `DESKBOOKER_API_URL` | Naslov API-ja, npr. `http://localhost:8080/api` |
| `DESKBOOKER_MCP_EMAIL` | E-naslov namenskega računa agenta |
| `DESKBOOKER_MCP_PASSWORD` | Geslo tega računa |

Imena so tudi v [`.env.example`](.env.example). Vrednosti ne sodijo v
repozitorij; strežnik jih bere samo iz okolja in datoteke `.env` ne nalaga.

Agent naj ima **svoj račun z vlogo `employee`**, ne osebnega računa in ne
računa vodje ali administratorja. Tako so njegove rezervacije v podatkih
ločene od človeških, pravice pa najmanjše možne. Račun ustvariš enkrat z
običajno registracijo (domena mora ustrezati `REGISTRATION_EMAIL_DOMAIN`):

```bash
curl -X POST http://localhost:8080/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"first_name":"MCP","last_name":"Agent","email":"mcp-agent@example.com","password":"<izberi-geslo>"}'
```

Privzetega gesla ni. Žeton JWT je samo v pomnilniku procesa; ko poteče
(15 minut), se strežnik prijavi znova.

## Nastavitev odjemalca

Korenski [`.mcp.json`](../.mcp.json) že vsebuje strežnik `deskbooker` in
vrednosti vzame iz okolja:

```json
"deskbooker": {
  "command": "node",
  "args": ["mcp-server/src/index.js"],
  "env": {
    "DESKBOOKER_API_URL": "${DESKBOOKER_API_URL:-http://localhost:8080/api}",
    "DESKBOOKER_MCP_EMAIL": "${DESKBOOKER_MCP_EMAIL}",
    "DESKBOOKER_MCP_PASSWORD": "${DESKBOOKER_MCP_PASSWORD}"
  }
}
```

V korenu repozitorija nastavi spremenljivke, zaženi `claude` in potrdi strežnik.

## Orodja

Čas je vedno v pasu `Europe/Ljubljana`. Vhod preveri shema zod; neveljaven
vhod se zavrne, preden se pokliče API.

| Orodje | Vrsta | Vhod | Klic API-ja |
| --- | --- | --- | --- |
| `isci_proste_vire` | bralno | `date` (YYYY-MM-DD), `start`, `end` (HH:MM), neobvezno `type` (`DESK`, `MEETING_ROOM`, `PARKING_SPOT`) | `GET /resources` |
| `moje_rezervacije` | bralno | brez | `GET /reservations` |
| `najdi_sodelavca` | bralno | `name` (2–50 znakov), `date` | `GET /colleagues` |
| `rezerviraj_vir` | pisalno | `resource_id` (UUID), `date`, `start`, `end` | `POST /reservations` |
| `preklici_rezervacijo` | pisalno | `reservation_id` (UUID) | `POST /reservations/:id/cancel` |

Rezultat je JSON odgovor API-ja kot besedilo. Napaka API-ja se vrne kot
napaka orodja, npr. `Napaka API (409 reservation_conflict): ...`.
`rezerviraj_vir` vrne tudi PIN za check-in, ker ga API pokaže samo ob
ustvarjanju rezervacije.

## Vira

| URI | Vsebina (JSON) |
| --- | --- |
| `deskbooker://rezervacije/moje` | Rezervacije računa agenta z virom in statusom (model `Reservation`) |
| `deskbooker://viri` | Vsi aktivni viri z opremo (model `Resource`) |

## Demo: dejanska naloga agenta

Izvedeno 7. 12. 2026 na lokalnem API-ju in PostgreSQL 17 s Claude Code CLI
2.1.337 (`claude -p`, model `claude-fable-5-2`), prijavljen namenski račun
`mcp-agent@example.com`. Pred tem je uporabnica Ana Novak prek API-ja
rezervirala Mizo A1 za 10. 12. 2026.

Naloga agentu:

> Sodelavka Ana Novak bo 2026-12-10 v pisarni. 1) Ugotovi, kje in kdaj sedi.
> 2) Poišči prosto mizo v istem nadstropju za isti termin. 3) Rezerviraj jo
> zame. 4) Preberi MCP vir deskbooker://rezervacije/moje in potrdi, da je
> rezervacija na seznamu.

Ukaz (dovoljena so bila samo orodja tega strežnika in branje virov MCP):

```bash
claude -p "<naloga>" --mcp-config .mcp.json --strict-mcp-config \
  --allowedTools "mcp__deskbooker__isci_proste_vire,mcp__deskbooker__moje_rezervacije,mcp__deskbooker__najdi_sodelavca,mcp__deskbooker__rezerviraj_vir,mcp__deskbooker__preklici_rezervacijo,ReadMcpResourceTool,ListMcpResourcesTool"
```

Klici MCP, kot jih je poročal agent:

| # | Vrsta | Ime | Argumenti |
| --- | --- | --- | --- |
| 1 | orodje | `najdi_sodelavca` | `name: "Novak"`, `date: "2026-12-10"` |
| 2 | orodje | `isci_proste_vire` | `date: "2026-12-10"`, `start: "08:00"`, `end: "16:00"`, `type: "DESK"` |
| 3 | orodje | `rezerviraj_vir` | `resource_id` Mize A2, `date: "2026-12-10"`, `start: "08:00"`, `end: "16:00"` |
| 4 | vir | `deskbooker://rezervacije/moje` | brez |

Ugotovitve agenta:

1. Ana Novak sedi pri Mizi A1 v 1. nadstropju, 08:00–16:00.
2. V tem terminu sta bili prosti Miza A2 (1. nadstropje) in Miza B12
   (2. nadstropje); izbral je Mizo A2, ker je edina v Aninem nadstropju.
3. Rezervacija je bila ustvarjena s statusom `CONFIRMED`.
4. Vir je vseboval natanko to rezervacijo in ni vseboval PIN kode.

Vsi štirje klici so uspeli v prvem poskusu. Rezultat je bil nato preverjen
neodvisno od agenta z neposredno poizvedbo v bazi: račun
`mcp-agent@example.com` ima eno rezervacijo, Miza A2, `CONFIRMED`,
10. 12. 2026 08:00–16:00.

## Omejitve

- Samo prenos stdio in samo pravice zaposlenega.
- CI teh testov še ne izvaja (workflow pozna `backend` in `frontend`);
  požene jih `bash .claude/skills/preveri-pred-oddajo/preveri.sh`.
- Strežnik zaupa odjemalcu: kdor ga zažene z gesli računa, lahko v njegovem
  imenu rezervira in preklicuje.
