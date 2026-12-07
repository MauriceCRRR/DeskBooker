# Plan 002 – Iskanje mesta sodelavca (US-11)

## API

`GET /api/colleagues?name=<niz>&date=YYYY-MM-DD` zahteva JWT.

| Odgovor | Pomen |
| --- | --- |
| 200 `{"date":"…","colleagues":[…]}` | Najdeni sodelavci (lahko prazen seznam) |
| 400 `invalid_name` | Ime je krajše od 2 ali daljše od 50 znakov |
| 400 `invalid_date` | Datum ni `YYYY-MM-DD` ali ni med danes in danes + 30 dni |
| 401 | Ni prijave |
| 500 `colleague_search_failed` | Napaka baze (brez podrobnosti) |

```json
{
  "date": "2026-12-09",
  "colleagues": [
    {
      "first_name": "Ana", "last_name": "Novak", "department": "Razvoj",
      "locations": [
        { "resource_name": "Miza B12", "resource_type": "DESK", "floor": 2,
          "starts_at": "2026-12-09T07:00:00Z", "ends_at": "2026-12-09T15:00:00Z" }
      ]
    }
  ]
}
```

Sodelavec brez rezervacije ima `"locations": []`.

## Spremembe po plasteh

**Model** (`backend/internal/models/colleague.go`): `Colleague` in
`ColleagueLocation` z JSON polji iz zgornjega primera. Drugih polj ni, zato
e-naslov ali ID ne moreta uiti v odgovor.

**Repository** (`backend/internal/repository/colleagues.go`):
`FindColleagues(ctx, name, dayStart, dayEnd)`. Ena poizvedba: `users` z
`LEFT JOIN` na podpoizvedbo rezervacij (`JOIN resources`, statusi
`PENDING`/`CONFIRMED`/`CHECKED_IN`, tip `DESK`/`MEETING_ROOM`, prekrivanje z
dnevom). Pogoj `status='active'` in `ILIKE` z ubežnimi znaki. Vrstice se v Go
združijo po uporabniku; največ 20 sodelavcev.

**Handler** (`backend/internal/colleagues/search.go`, nov paket): preveri ime
in datum, izračuna meje dneva v `Europe/Ljubljana` in kliče shrambo. Ura se
poda kot funkcija, da je test datuma ponovljiv.

**Router** (`backend/internal/server/colleagues.go`):
`RegisterColleagues(router, requireJWT, search)`; ena vrstica v `main.go`.

**Frontend**

- `src/colleagues-api.js`: `searchColleagues(name, date, options)`.
- `src/colleagues.js`: `validateSearch`, `locationText`, `todayInOffice`.
- `src/components/ColleaguesPage.jsx`: obrazec in rezultati.
- `src/routes.js`, `src/App.jsx`: pot `/colleagues`, postavka »Najdi
  sodelavca«, vidna samo prijavljenim.

## Migracija

Ni potrebna. Iskanje po imenu z `ILIKE '%niz%'` pregleda tabelo `users`; pri
velikosti enega podjetja je to sprejemljivo, zato indeksa ne dodajam.

## Testi

| Test | Pokrije |
| --- | --- |
| `colleagues/search_test.go` (lažna shramba) | AC-1, AC-5, AC-6, AC-7, kode napak, meje dneva |
| `server/colleagues_test.go` | pot zahteva JWT |
| `repository/colleagues_integration_test.go` (prava baza) | AC-2, AC-3, AC-4, AC-5, AC-7, `%` in `_` |
| `src/colleagues.test.js`, `src/colleagues-api.test.js` | AC-1, AC-2, preslikava napak |
| `scripts/colleagues-ui.test.mjs` (jsdom) | AC-2, AC-3, AC-4 |
| ročno prek lokalnega API-ja | AC-2, AC-3, AC-5 |

## Tveganja

- Zasebnost je glavno tveganje: vsak prijavljeni vidi, kje bo sodelavec. To
  zgodba izrecno zahteva; omejitve so v AC-5 in AC-6.
- Naštevanje zaposlenih z iskanjem kratkih nizov omejujeta najmanjša dolžina
  2 in največ 20 zadetkov; omejevanja števila zahtev v tej zgodbi ni.
