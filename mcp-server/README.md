# DeskBooker MCP strežnik

MCP strežnik, prek katerega AI agent uporablja DeskBooker kot zaposleni:
poišče prost vir, ga rezervira zase (mizo tudi skupaj s prostim parkirnim
mestom, US-13), pregleda svoje rezervacije in jih prekliče. Do podatkov drugih
oseb nima orodja.
Zgrajen je na uradnem SDK-ju [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk)
in kliče samo DeskBooker REST API; do baze nima dostopa.

Specifikacija: [docs/specs/003-mcp-server](../docs/specs/003-mcp-server/spec.md).

## Zagon

Potrebuješ Node.js 22.12+ in delujoč DeskBooker API (glej [glavni README](../README.md)).

```bash
cd mcp-server
npm ci
npm test          # 13 testov, API je v testih lažen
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
| `rezerviraj_vir` | pisalno | `resource_id` (UUID), `date`, `start`, `end` | `POST /reservations` |
| `rezerviraj_mizo_s_parkiriscem` | pisalno | `desk_id` (UUID mize), `date`, `start`, `end` | `POST /reservations/with-parking` |
| `preklici_rezervacijo` | pisalno | `reservation_id` (UUID) | `POST /reservations/:id/cancel` |

Rezultat je JSON odgovor API-ja kot besedilo. Napaka API-ja se vrne kot
napaka orodja, npr. `Napaka API (409 reservation_conflict): ...`.
Pisalni orodji vrneta tudi PIN za check-in, ker ga API pokaže samo ob
ustvarjanju rezervacije. `rezerviraj_mizo_s_parkiriscem` vrne v
`parking.status` izid parkirišča (`BOOKED`, `FULL` ali `FAILED`); miza je
rezervirana v vseh treh primerih ([opis US-13](../docs/desk-parking.md)).

## Vira

| URI | Vsebina (JSON) |
| --- | --- |
| `deskbooker://rezervacije/moje` | Rezervacije računa agenta z virom in statusom (model `Reservation`) |
| `deskbooker://viri` | Vsi aktivni viri z opremo (model `Resource`) |

## Demo: dejanska naloga agenta

Izvedeno 7. 12. 2026 na lokalnem API-ju (`localhost:8091`) in PostgreSQL 17,
prijavljen namenski račun `mcp-agent@example.com`. Klice je vodil agent te
seje (Claude Code, `claude-opus-5-5`) prek uradnega SDK odjemalca
(`Client` + `StdioClientTransport`), ki je za vsak klic zagnal
`node src/index.js`. Vsak naslednji klic je izbran na podlagi prejšnjega
odgovora. Ločen zagon `claude -p` tokrat ni bil uporabljen. Podatkov o drugih
osebah demo ne uporablja.

Naloga: »Za 17. 12. 2026 od 08:00 do 16:00 rezerviraj zame prosto mizo s
parkiriščem, preveri moj seznam, nato prekliči parkirišče in preveri znova.«

| # | Vrsta | Ime | Argumenti | Rezultat |
| --- | --- | --- | --- | --- |
| 1 | orodje | `isci_proste_vire` | `date: "2026-12-17"`, `start: "08:00"`, `end: "16:00"`, `type: "DESK"` | Miza A1, Miza A2, Miza B12 |
| 2 | orodje | `isci_proste_vire` | isti termin, `type: "PARKING_SPOT"` | Parkirno mesto P1 |
| 3 | orodje | `rezerviraj_mizo_s_parkiriscem` | `desk_id` Mize B12, isti termin | miza `CONFIRMED`, `parking.status: "BOOKED"` (P1, `CONFIRMED`), dva PIN-a |
| 4 | vir | `deskbooker://rezervacije/moje` | – | obe novi rezervaciji, isti termin, brez PIN-a |
| 5 | orodje | `preklici_rezervacijo` | `reservation_id` parkirišča | `CANCELLED` |
| 6 | orodje | `preklici_rezervacijo` | isti ID še enkrat | napaka orodja `409 cancel_not_allowed` |
| 7 | orodje | `moje_rezervacije` | – | Miza B12 `CONFIRMED`, P1 `CANCELLED` |
| 8 | orodje | `rezerviraj_mizo_s_parkiriscem` | `desk_id: "ni-uuid"`, `date: "17.12."` | zavrnjeno s shemo zod, API ni bil klican |

Klici 1–5 in 7 so uspeli v prvem poskusu; 6 in 8 sta namerni napaki. Stanje
je bilo nato preverjeno neodvisno od strežnika z neposredno poizvedbo v bazi:
račun ima Mizo B12 `CONFIRMED` in Parkirno mesto P1 `CANCELLED` za
17. 12. 2026 08:00–16:00 (ter starejšo lastno testno rezervacijo Mize A2 za
10. 12.).

Isti tok lahko ponoviš v Claude Code: nastavi spremenljivke, zaženi `claude`
v korenu repozitorija in agentu daj zgornjo nalogo.

## Omejitve

- Samo prenos stdio in samo pravice zaposlenega.
- Testi tečejo v CI v jobu `mcp-server` in lokalno s
  `bash .claude/skills/preveri-pred-oddajo/preveri.sh`.
- Strežnik zaupa odjemalcu: kdor ga zažene z gesli računa, lahko v njegovem
  imenu rezervira in preklicuje.
