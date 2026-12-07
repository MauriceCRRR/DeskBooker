# Plan 003 – MCP strežnik

## Zgradba

| Datoteka | Vloga |
| --- | --- |
| `mcp-server/src/api.js` | Odjemalec API-ja: prijava, žeton v pomnilniku, ponovna prijava ob 401, `ApiError` |
| `mcp-server/src/server.js` | `createServer(api)`: registracija orodij in virov, sheme zod |
| `mcp-server/src/index.js` | Zagon prek stdio; sporočila za človeka na stderr |

`createServer` dobi odjemalca kot parameter, zato testi uporabijo lažnega.

## Orodja in viri

| Ime | Vrsta | Klic API-ja |
| --- | --- | --- |
| `isci_proste_vire` | bralno | `GET /resources?date&start&end[&type]` |
| `moje_rezervacije` | bralno | `GET /reservations` |
| `najdi_sodelavca` | bralno | `GET /colleagues?name&date` |
| `rezerviraj_vir` | pisalno | `POST /reservations` |
| `preklici_rezervacijo` | pisalno | `POST /reservations/:id/cancel` |
| `deskbooker://rezervacije/moje` | vir | `GET /reservations` |
| `deskbooker://viri` | vir | `GET /resources` |

Strežnik je odvisen od poti iz specifikacij 001 in 002, zato ta PR sledi njima.

## Nastavitve

`DESKBOOKER_API_URL`, `DESKBOOKER_MCP_EMAIL`, `DESKBOOKER_MCP_PASSWORD`.
`.mcp.json` jih posreduje iz okolja z `${...}`; vrednosti niso v repozitoriju.

## Odvisnosti

`@modelcontextprotocol/sdk` 1.32.2 in `zod` 4.6.7 (točni različici, obe
objavljeni oktobra 2026). Druge odvisnosti niso potrebne; `fetch` je del Node.

## Testi

| Test | Pokrije |
| --- | --- |
| `src/api.test.js` (lažni `fetch`) | AC-3, AC-4, AC-5: prijava, ponovna prijava, napake, manjkajoče okolje |
| `src/server.test.js` (pravi MCP odjemalec in strežnik v pomnilniku) | AC-1, AC-2, AC-5 |
| zagon z živim API-jem in agentom | AC-3, AC-6 |

## Tveganja

- CI teh testov ne izvaja, ker workflow pozna samo `backend` in `frontend`;
  spreminjanje workflowov zahteva potrditev človeka (`AGENTS.md`). Testi se
  poženejo lokalno s skripto `preveri.sh`.
- Agent z orodjem `rezerviraj_vir` dejansko zasede vir. Zato ima namenski
  račun in samo pravice zaposlenega.
