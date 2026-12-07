# 07 – Pregled projekta: kaj dejansko deluje

Pregled povezuje izvedeni MVP s petimi uporabniškimi zgodbami iz
[05-uporabniske-zgodbe.md](05-uporabniske-zgodbe.md). Vse spodaj je bilo
preverjeno **lokalno** 7. 12. 2026: celoten sklad v Dockerju (`docker compose up -d --build`),
klici prek nginx proxyja `http://localhost:5173/api`, in samodejni testi
(frontend `npm test`, backend `go test ./...` z integracijskim testom na pravi PostgreSQL bazi).
Uporabniški vmesnik v brskalniku pri tem pregledu ni bil ročno preklikan; UI tokovi so pokriti
s frontend testi (jsdom). Od naloge 8 tokove US-01, US-03, US-05 in US-06 v pravem brskalniku
preverjajo še E2E testi v `e2e/` ([kakovost.md](kakovost.md)); PIN potrditve (US-07) E2E ne pokriva.

| Zgodba | Kaj deluje (preverjeno) | Odstopanja od zapisanih meril |
| --- | --- | --- |
| **US-01** Registracija in prijava | `POST /api/auth/register` → 201, ponovna registracija istega e-naslova → 409, prijava → 200 z JWT, napačno geslo → 401. Stran `/register` in `/login`. | Geslo zahteva 12–72 bajtov (ne pravilo »8 znakov, številka, velika črka«). Registracija je omejena na eno domeno (`REGISTRATION_EMAIL_DOMAIN`). |
| **US-03** Dodajanje vira | Upravitelj/admin ustvari mizo (`POST /api/resources` → 201) in doda opremo (`POST /api/resources/:id/features` → 201). Zaposleni dobi 403. | Vlogo admin prvemu računu dodeli skrbnik v bazi (glej README). |
| **US-05** Iskanje prostih virov s filtri | `GET /api/resources?date=…&start=09:00&end=17:00&type=DESK` vrne nov aktiven vir; filtri tipa, časa in opreme, zavihki kategorij v UI. | – |
| **US-06** Rezervacija s PIN kodo | `POST /api/reservations` → 201, status `CONFIRMED`, štirimestni `check_in_pin`. Isti termin drugič → 409 (baza prepreči dvojno rezervacijo). | – |
| **US-07** Check-in s PIN kodo | Napačen PIN → 422, pravilen PIN v oknu (10 min pred do 15 min po začetku) → 200 in status `CHECKED_IN`. | – |

Dodatno deluje (ni med petimi izbranimi): samodejno sproščanje ob neprihodu (US-08,
pokrito z integracijskim testom), analitika in CSV izvoz za upravitelja/admina
(`GET /api/analytics` in `/api/analytics/export.csv` → 200, zaposleni → 403) ter
administracija vlog. Podatki ostanejo po `docker compose down` in `up`.

Ni izvedeno: pregled/preklic lastnih rezervacij (US-10), iskanje sodelavca (US-11)
in e-poštni opomniki.

## Lokalni preizkus MVP-ja (ponovljiv)

1. Iz korena: `cp .env.example .env`, nastavi geslo baze, `JWT_SECRET` (`openssl rand -hex 32`)
   in `REGISTRATION_EMAIL_DOMAIN=example.com`, nato `docker compose up -d --build --wait`.
2. `curl -i http://localhost:5173/api/health/db` mora vrniti 200.
3. Na `http://localhost:5173/register` registriraj dva računa (npr. `vodja@example.com`, `zaposleni@example.com`).
4. Vodjo povišaj v admina (SQL v README, poglavje *Prvi uporabnik in administrator*).
5. Kot admin dodaj mizo; kot zaposleni jo poišči za jutri in jo rezerviraj; zapiši PIN.
6. Za check-in rezerviraj termin, ki se začne čez nekaj minut: napačen PIN se zavrne, pravilen potrdi prisotnost.
7. Kot admin odpri analitiko in prenesi CSV; kot zaposleni dostop zavrne.
8. `docker compose down && docker compose up -d --wait` – računi, vir in rezervacija ostanejo.

## CI/CD

Samodejno preverjanje in nameščanje opisuje [ci.md](ci.md).
E2E testi ter preverjanja kakovosti in varnosti so opisani v [kakovost.md](kakovost.md).
