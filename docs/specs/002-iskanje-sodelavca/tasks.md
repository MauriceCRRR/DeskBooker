# Naloge 002 – Iskanje mesta sodelavca (US-11)

- [ ] T1 Model `Colleague` in `ColleagueLocation`
      (`backend/internal/models/colleague.go`) – AC-5
- [ ] T2 Repository `FindColleagues`
      (`backend/internal/repository/colleagues.go`) – AC-2, AC-3, AC-5, AC-7
- [ ] T3 Handler s preverjanjem imena in datuma ter testi
      (`backend/internal/colleagues/search.go`, `search_test.go`) – AC-1, AC-6, AC-7
- [ ] T4 Registracija poti, test poti in vezava v strežnik
      (`backend/internal/server/colleagues.go`, `colleagues_test.go`, `backend/cmd/server/main.go`)
- [ ] T5 Integracijski test na pravi bazi
      (`backend/internal/repository/colleagues_integration_test.go`) – AC-2 do AC-5, AC-7
- [ ] T6 Frontend API in čista logika s testi
      (`frontend/src/colleagues-api.js`, `colleagues.js`, testi) – AC-1, AC-2
- [ ] T7 Stran `ColleaguesPage.jsx`, pot in navigacija, UI test
      (`frontend/scripts/colleagues-ui.test.mjs`) – AC-2, AC-3, AC-4
- [ ] T8 Ročni preizkus na lokalnem API-ju – AC-2, AC-3, AC-5
- [ ] T9 Dokumentacija: `docs/colleague-search.md`, README mape `backend` in `frontend`
- [ ] T10 Zagon veščine `preveri-pred-oddajo` in zapis rezultata
