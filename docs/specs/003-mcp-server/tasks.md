# Naloge 003 – MCP strežnik

- [x] T1 `package.json` z uradnim SDK-jem in `zod` (`mcp-server/`)
- [x] T2 Odjemalec API-ja s testi (`src/api.js`, `src/api.test.js`) – AC-3, AC-4, AC-5
- [x] T3 Orodja in vira s testi prek pravega MCP odjemalca
      (`src/server.js`, `src/server.test.js`) – AC-1, AC-2, AC-5
- [x] T4 Zagon prek stdio (`src/index.js`) in vpis v `.mcp.json`
- [x] T5 Namenski račun `mcp-agent@example.com` in nastavitve okolja – AC-4
- [x] T6 Dejanska naloga agenta na živem API-ju z zapisom ugotovitev – AC-6
- [x] T7 `mcp-server/README.md`: zagon, orodja, vir, demo, nastavitve
- [x] T8 Zagon skripte veščine `preveri-pred-oddajo`

Popravek za US-13 (zapisan pred spremembo kode):

- [ ] T9 Odstrani orodje `najdi_sodelavca` in klic `GET /colleagues`
      (`src/server.js`, `src/api.js`, testi)
- [ ] T10 Orodje `rezerviraj_mizo_s_parkiriscem` nad
      `POST /reservations/with-parking` s testi – AC-1, AC-3
- [ ] T11 Job `mcp-server` v CI – AC-7
- [ ] T12 Nov demo brez drugih oseb: prost vir -> lastna rezervacija ->
      lastni seznam -> preklic – AC-6
- [ ] T13 README strežnika, korenski README, `AGENTS.md`, dnevnik; zagon
      `preveri-pred-oddajo`

Opomba: pri tem delu so bile `spec.md`, `plan.md` in `tasks.md` zapisane po
tem, ko je koda strežnika že obstajala (drugače kot pri specifikacijah 001 in
002). Naloge so zato označene kot opravljene že ob nastanku datoteke.
