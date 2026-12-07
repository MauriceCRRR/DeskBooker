# Parkirno mesto ob rezervaciji mize (US-13)

Specifikacija, načrt in naloge: [docs/specs/002-parkirisce-ob-mizi](specs/002-parkirisce-ob-mizi/spec.md).
Migracija ni potrebna; zadnja verzija ostane 13.

## Uporaba

Na potrditvi rezervacije **mize** (`/reservations/confirm`) je kljukica
»Dodaj rezervacijo parkirnega mesta«. Če jo uporabnik izbere, en klik na
»Potrdi rezervacijo« rezervira mizo in prvo prosto parkirno mesto za isti
termin. Stran uspeha pokaže oba PIN-a. Če parkirnih mest ni, pokaže
»Parkirna mesta so zasedena, rezervacija mize pa je bila uspešna.«

Na strani »Moje rezervacije« sta lastna miza in parkirno mesto z enakim
terminom označena z »Povezana rezervacija: …«. Vsako se prekliče posebej.

## API

`POST /api/reservations/with-parking` zahteva JWT. Telo je enako kot pri
`POST /api/reservations`; `resource_id` mora biti miza.

```json
{ "resource_id": "…", "starts_at": "2026-12-16T08:00:00+01:00", "ends_at": "2026-12-16T16:00:00+01:00" }
```

Handler (`backend/internal/reservations/with_parking.go`):

1. preveri vir: neobstoječ 404 `resource_not_found`, ne-miza 400 `not_a_desk`;
2. rezervira mizo za uporabnika iz JWT; napake so enake kot pri
   `POST /api/reservations` (npr. 409 `reservation_conflict`) in takrat se
   parkirišče ne išče;
3. poišče aktivna parkirna mesta, prosta v istem terminu (`SearchResources`),
   in jih po imenu poskuša rezervirati za istega uporabnika. Mesto, ki ga je
   medtem vzel nekdo drug (omejitev `reservations_no_active_overlap`), preskoči.

Odgovor je 201, ko je miza rezervirana. Polje `parking.status` pove izid:

| `parking.status` | Pomen | Dodatna polja |
| --- | --- | --- |
| `BOOKED` | Parkirno mesto je rezervirano | `reservation`, `check_in_pin`, `resource` |
| `FULL` | Prostega mesta ni | – |
| `FAILED` | Napaka pri parkirišču; miza ostane | – |

Miza in parkirišče namenoma nista v eni transakciji: neuspešno parkirišče ne
sme razveljaviti mize.

## Povezava brez novega stolpca

Tabela `reservations` nima stolpca za povezavo. Frontend (`linkedReservation`
v `frontend/src/my-reservations.js`) poveže lastno mizo in parkirno mesto z
enakim začetkom in koncem; preklicane se ne povezujejo. Zato je kot povezano
prikazano tudi parkirišče, ki ga je uporabnik za isti termin rezerviral posebej.

## Testi

- `backend/internal/reservations/with_parking_test.go`: oboje, vse zasedeno,
  prvo mesto vzeto medtem, napaka parkirišča, ne-miza, zasedena miza, brez JWT.
- `backend/internal/server/desk_parking_test.go`: pot sobiva z `/:id` potmi in
  zahteva JWT.
- Frontend: `booking-api.test.js`, `booking-success.test.js`,
  `my-reservations.test.js`, `scripts/desk-parking-ui.test.mjs` (jsdom).
