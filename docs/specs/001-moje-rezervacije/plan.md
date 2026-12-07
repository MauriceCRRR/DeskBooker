# Plan 001 – Moje rezervacije (US-10)

## API

Obe poti zahtevata JWT. Uporabnik se prebere iz žetona.

| Metoda in pot | Uspeh | Napake |
| --- | --- | --- |
| `GET /api/reservations` | 200 `{"reservations":[...]}`, najnovejši termin prvi | 401, 500 `reservations_failed` |
| `POST /api/reservations/:id/cancel` | 200 `{"reservation":{...}}` s statusom `CANCELLED` | 400 `invalid_reservation`, 401, 404 `reservation_not_found`, 409 `cancel_not_allowed`, 500 `cancel_failed` |

Element seznama je obstoječi `ReservationDTO` z dodanim poljem `resource`:

```json
{
  "id": "…", "resource_id": "…", "user_id": "…", "status": "CONFIRMED",
  "starts_at": "2026-12-10T08:00:00Z", "ends_at": "2026-12-10T16:00:00Z",
  "resource": { "id": "…", "name": "Miza B12", "type": "DESK", "floor": 2 }
}
```

Preklic nima telesa zahteve.

## Spremembe po plasteh

**Repository** (`backend/internal/repository/my_reservations.go`, nova datoteka)

- `ListMyReservations(ctx, userID)`: en `SELECT` z `JOIN public.resources`,
  urejen po `starts_at DESC, id`. Uporabi obstoječi indeks
  `reservations_user_starts_at_idx`.
- `CancelReservation(ctx, id, userID)`: en `UPDATE ... SET status='CANCELLED'
  WHERE id=$1 AND user_id=$2 AND status IN ('PENDING','CONFIRMED') AND ends_at > NOW()
  RETURNING ...`. Ob preklicu se `check_in_code` nastavi na `NULL`.
  Če ne vrne vrstice, drugi `SELECT` loči med »ni moja ali ne obstaja«
  (`pgx.ErrNoRows`) in »status ne dovoli preklica« (`ErrCancelNotAllowed`).
  En sam `UPDATE` je atomaren, zato transakcija ni potrebna.

**Model** (`backend/internal/models/my_reservation.go`): `MyReservation`
(rezervacija + vir) in njen DTO brez PIN kode.

**Handler** (`backend/internal/reservations/my_reservations.go`): `ListHandler`
in `CancelHandler` po vzoru `check_in.go`.

**Router** (`backend/internal/server/my_reservations.go`):
`RegisterMyReservations(router, requireJWT, list, cancel)` po vzoru
`analytics.go`; v `cmd/server/main.go` ena dodana vrstica. `router.go` ostane
nespremenjen.

**Frontend**

- `src/my-reservations-api.js`: `loadMyReservations`, `cancelReservation`.
- `src/my-reservations.js`: `splitReservations(list, now)`, `canCancel`,
  `statusLabel` (čista logika).
- `src/components/MyReservationsPage.jsx`: stran z dvema seznamoma in
  potrditvijo preklica v vrstici.
- `src/App.jsx`: pot `/my-reservations` namesto `ComingSoonPage` uporabi novo stran.

## Migracija

Ni potrebna. Status `CANCELLED` in vsi potrebni indeksi že obstajajo.

## Testi

| Test | Pokrije |
| --- | --- |
| `reservations/my_reservations_test.go` (lažna shramba) | AC-5, AC-6, AC-7, kode napak |
| `repository/my_reservations_integration_test.go` (prava baza, sicer preskočen) | AC-4, AC-5, AC-6 |
| `src/my-reservations.test.js` | AC-2, AC-3, AC-5 |
| `src/my-reservations-api.test.js` | klici, JWT, preslikava napak |
| `scripts/my-reservations-ui.test.mjs` (jsdom) | AC-1, AC-3, AC-4 |
| ročno prek API-ja na lokalni bazi | AC-4 (isti termin se da znova rezervirati) |

## Tveganja

- Pot `GET /api/reservations` deli predpono s `POST /api/reservations` in
  `GET /api/reservations/:id`; Gin to podpira, preveri pa se s testom
  `server/my_reservations_test.go`.
- Seznam testov v `frontend/package.json` je naveden dvakrat (`test` in
  `test:coverage`); nov test mora biti v obeh, sicer ga CI ne izvede.
