# Naloge 001 – Moje rezervacije (US-10)

- [ ] T1 Model `MyReservation` in DTO brez PIN kode
      (`backend/internal/models/my_reservation.go`) – AC-7
- [ ] T2 Repository `ListMyReservations` in `CancelReservation`
      (`backend/internal/repository/my_reservations.go`) – AC-4, AC-5, AC-6
- [ ] T3 Handlerja `ListHandler` in `CancelHandler` s testi z lažno shrambo
      (`backend/internal/reservations/my_reservations.go`, `_test.go`) – AC-5, AC-6, AC-7
- [ ] T4 Registracija poti in vezava v strežnik
      (`backend/internal/server/my_reservations.go`, `backend/cmd/server/main.go`)
- [ ] T5 Integracijski test na pravi bazi
      (`backend/internal/repository/my_reservations_integration_test.go`) – AC-4, AC-5, AC-6
- [ ] T6 Frontend API in čista logika s testi
      (`frontend/src/my-reservations-api.js`, `my-reservations.js`, testi) – AC-2, AC-3, AC-5
- [ ] T7 Stran `MyReservationsPage.jsx`, pot v `App.jsx`, UI test
      (`frontend/scripts/my-reservations-ui.test.mjs`) – AC-1, AC-3, AC-4
- [ ] T8 Ročni preizkus na lokalnem API-ju: rezerviraj, prekliči, znova rezerviraj isti termin – AC-4
- [ ] T9 Dokumentacija: `docs/my-reservations.md`, README mape `backend` in `frontend`
- [ ] T10 Zagon veščine `preveri-pred-oddajo` in zapis rezultata
