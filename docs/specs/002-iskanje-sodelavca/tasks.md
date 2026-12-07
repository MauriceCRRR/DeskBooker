# Naloge 002 – Iskanje mesta sodelavca (US-11)

- [x] T1 Model `Colleague` in `ColleagueLocation`
      (`backend/internal/models/colleague.go`) – AC-5
- [x] T2 Repository `FindColleagues`
      (`backend/internal/repository/colleagues.go`) – AC-2, AC-3, AC-5, AC-7
- [x] T3 Handler s preverjanjem imena in datuma ter testi
      (`backend/internal/colleagues/search.go`, `search_test.go`) – AC-1, AC-6, AC-7
- [x] T4 Registracija poti, test poti in vezava v strežnik
      (`backend/internal/server/colleagues.go`, `colleagues_test.go`, `backend/cmd/server/main.go`)
- [x] T5 Integracijski test na pravi bazi
      (`backend/internal/repository/colleagues_integration_test.go`) – AC-2 do AC-5, AC-7
- [x] T6 Frontend API in čista logika s testi
      (`frontend/src/colleagues-api.js`, `colleagues.js`, testi) – AC-1, AC-2
- [x] T7 Stran `ColleaguesPage.jsx`, pot in navigacija, UI test
      (`frontend/scripts/colleagues-ui.test.mjs`) – AC-2, AC-3, AC-4
- [x] T8 Ročni preizkus na lokalnem API-ju – AC-2, AC-3, AC-5
- [x] T9 Dokumentacija: `docs/colleague-search.md`, README mape `backend` in `frontend`
- [x] T10 Zagon veščine `preveri-pred-oddajo` in zapis rezultata
