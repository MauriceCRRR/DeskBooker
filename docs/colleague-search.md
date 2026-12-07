# Iskanje mesta sodelavca (US-11)

Specifikacija, načrt in naloge: [docs/specs/002-iskanje-sodelavca](specs/002-iskanje-sodelavca/spec.md).
Migracija ni potrebna.

## API

`GET /api/colleagues?name=<niz>&date=YYYY-MM-DD` zahteva JWT katerega koli
prijavljenega uporabnika.

- `name`: del imena, priimka ali »ime priimek«, 2 do 50 znakov, brez
  razlikovanja velikih in malih črk. Znaka `%` in `_` se iščeta dobesedno.
- `date`: dan v časovnem pasu `Europe/Ljubljana`, od danes do danes + 30 dni.

```json
{
  "date": "2026-12-10",
  "colleagues": [
    {
      "first_name": "Ana", "last_name": "Novak",
      "locations": [
        { "resource_name": "Miza A1", "resource_type": "DESK", "floor": 1,
          "starts_at": "2026-12-10T08:00:00+01:00", "ends_at": "2026-12-10T16:00:00+01:00" }
      ]
    }
  ]
}
```

Sodelavec brez rezervacije na ta dan ima `"locations": []`. Če imenu ne
ustreza nihče, je `colleagues` prazen seznam. Vrne se največ 20 sodelavcev,
urejenih po priimku in imenu.

| Odgovor | Pomen |
| --- | --- |
| 400 `invalid_name` | Ime je krajše od 2 ali daljše od 50 znakov |
| 400 `invalid_date` | Napačna oblika ali datum zunaj dovoljenega obdobja |
| 401 | Neveljavna ali manjkajoča prijava |

## Zasebnost

- Odgovor nima e-naslova, ID-ja uporabnika, vloge, PIN kode ali ID-ja rezervacije.
- Najdejo se samo računi s statusom `active`.
- Upoštevajo se rezervacije `PENDING`, `CONFIRMED` in `CHECKED_IN` na mizah in
  sejnih sobah. Parkirišča ter preklicane in potekle rezervacije se ne pokažejo.
- Preteklih dni ni mogoče iskati.

## Stran `/colleagues`

Postavka »Najdi sodelavca« je v navigaciji vidna prijavljenim. Obrazec ima
polje za ime in datum (privzeto danes). Rezultat je seznam, npr. »Ana Novak –
Miza A1, 1. nadstropje, 08:00–16:00«. Sodelavec brez rezervacije dobi besedilo
»Sodelavec na ta dan nima rezerviranega mesta«, iskanje brez zadetkov pa »Ni
sodelavca s tem imenom«.

## Omejitve

- Ni omejevanja števila zahtev; naštevanje zaposlenih omejujeta samo najmanjša
  dolžina imena in največ 20 zadetkov.
- Uporabnik se iz iskanja ne more izvzeti.
