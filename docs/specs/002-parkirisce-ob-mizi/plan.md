# Plan 002 – Parkirno mesto ob rezervaciji mize (US-13)

## API

`POST /api/reservations/with-parking` (JWT). Telo je enako kot pri
`POST /api/reservations`: `{"resource_id","starts_at","ends_at"}`, kjer je
`resource_id` miza.

Uspeh 201, tudi če parkirišča ni bilo mogoče dobiti:

```json
{
  "reservation": { "...": "rezervacija mize" },
  "check_in_pin": "1234",
  "parking": {
    "status": "BOOKED",
    "reservation": { "...": "rezervacija parkirišča" },
    "check_in_pin": "5678",
    "resource": { "id": "…", "name": "Parkirno mesto P1", "type": "PARKING_SPOT", "floor": 0 }
  }
}
```

`parking.status` je `BOOKED`, `FULL` (ni prostega mesta) ali `FAILED`
(napaka pri parkirišču). Pri `FULL` in `FAILED` je samo polje `status`.

Napake (miza ni rezervirana, parkirišče se ne išče): 400 `invalid_reservation`,
400 `not_a_desk`, 401, 404 `resource_not_found`, 409 `reservation_conflict`,
409 `resource_unavailable`, 415, 500 `reservation_failed`.

## Spremembe po plasteh

**Repository:** brez sprememb. Uporabi `GetResource`, `SearchResources` in
`BookingStore.CreateConfirmedReservation`.

**Handler** (`backend/internal/reservations/with_parking.go`, nova datoteka):

1. prebere in preveri zahtevo enako kot `CreateHandler` (skupna funkcija
   `readCreateRequest`, izločena iz `create.go`);
2. `GetResource`: neobstoječ vir 404, vrsta ni `DESK` 400 `not_a_desk`;
3. rezervira mizo; napake preslika ista funkcija kot `CreateHandler`
   (`writeBookingError`, izločena iz `create.go`);
4. `SearchResources` z vrsto `PARKING_SPOT` in istim terminom; po vrsti
   poskusi rezervirati vsako mesto. Konflikt (`23P01`) ali neaktivno mesto:
   naslednje. Druga napaka: `FAILED`. Ni mesta: `FULL`.

**Router** (`backend/internal/server/desk_parking.go`): `RegisterDeskParking`
po vzorcu `RegisterMyReservations`; vezava v `cmd/server/main.go`.

**Frontend:**

- `booking-api.js`: `createBooking(..., { withParking })` pokliče novo pot in
  preveri obliko `parking`;
- `BookingConfirmPage.jsx`: kljukica samo za `DESK`;
- `booking-success.js` + `BookingSuccessPage.jsx`: razdelek o parkirišču
  (PIN in check-in ali sporočilo AC-3);
- `my-reservations.js`: `linkedReservation(item, list)`; `MyReservationsPage`
  pokaže »Povezana rezervacija: …«.

Migracija ni potrebna.

## Testi

| Test | AC |
| --- | --- |
| `reservations/with_parking_test.go` (lažna shramba): oboje rezervirano, isti uporabnik; vse zasedeno; prvo mesto v konfliktu, drugo uspe; napaka parkirišča; ne-miza; zasedena miza; brez JWT | AC-2, AC-3, AC-5 |
| `server/desk_parking_test.go`: pot sobiva z obstoječimi in zahteva JWT | AC-5 |
| `booking-api.test.js`, `booking-success.test.js`, `my-reservations.test.js` | AC-2, AC-3, AC-4 |
| `scripts/desk-parking-ui.test.mjs` (jsdom): kljukica samo pri mizi, klic nove poti, sporočilo AC-3 | AC-1, AC-3 |
| Ročno na lokalnem API-ju in v brskalniku: oboje, zadnje mesto zasedeno, hkratni zahtevi, zasedena miza | AC-1–AC-5 |

## Tveganja

- Povezava brez stolpca pokaže kot povezani tudi ločeno rezervirano lastno
  parkirišče v enakem terminu. Za uporabnika je to pravilno (isti dan, isti
  čas), v dokumentaciji je zapisano.
- Miza in parkirišče nista v eni transakciji; to je namerno (AC-3).
