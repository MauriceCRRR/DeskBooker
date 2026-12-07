# Naloge 002 – Parkirno mesto ob rezervaciji mize (US-13)

- [x] T1 Iz `create.go` izloči `readCreateRequest` in `writeBookingError`;
      obstoječi testi `create_test.go` morajo ostati zeleni
- [x] T2 Handler `WithParkingHandler` s testi z lažno shrambo
      (`backend/internal/reservations/with_parking.go`, `_test.go`) – AC-2, AC-3, AC-5
- [x] T3 Pot `RegisterDeskParking`, test poti, vezava v `cmd/server/main.go`
      (`backend/internal/server/desk_parking.go`, `_test.go`) – AC-5
- [x] T4 Frontend API in čista logika s testi
      (`booking-api.js`, `booking-success.js`, `my-reservations.js`) – AC-2, AC-3, AC-4
- [x] T5 Kljukica na `BookingConfirmPage`, razdelek na `BookingSuccessPage`,
      povezava na `MyReservationsPage`; UI test `scripts/desk-parking-ui.test.mjs` – AC-1, AC-3, AC-4
- [x] T6 Ročni preizkus na lokalnem API-ju: oboje, vse zasedeno, hkratni
      zahtevi za zadnje mesto, zasedena miza, ne-miza, brez prijave – AC-2, AC-3, AC-5
- [x] T7 Preizkus v brskalniku z lastnim računom zaposlenega – AC-1, AC-3, AC-4
- [x] T8 Dokumentacija: `docs/desk-parking.md`, README mape `backend` in
      `frontend`, dnevnik v `docs/agentno-programiranje.md`
- [x] T9 Zagon veščine `preveri-pred-oddajo` in zapis rezultata
