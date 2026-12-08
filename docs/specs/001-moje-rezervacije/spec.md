# Spec 001 – Moje rezervacije (US-10)

## Zgodba

> Kot zaposleni želim imeti pregled nad vsemi svojimi aktivnimi in preteklimi
> rezervacijami ter možnost preklica, če v pisarno ne bom prišel.

Vir: [US-10](../../05-uporabniske-zgodbe.md), funkcionalnost »Moji zahtevki in
pregled zgodovine rezervacij«.

## Izhodišče (preverjeno v kodi in bazi)

- Stran `/my-reservations` je danes samo obvestilo »V pripravi« (`App.jsx`).
- API ima `POST /api/reservations`, `GET /api/reservations/:id` in check-in.
  Seznama lastnih rezervacij in preklica ni.
- `repository.ListUserReservations` obstaja, vendar vrne rezervacije brez imena vira.
- Status `CANCELLED` je v bazi že dovoljen. Omejitev prekrivanja
  `reservations_no_active_overlap` velja samo za `PENDING`, `CONFIRMED` in
  `CHECKED_IN`, zato preklicana rezervacija termina ne blokira več.
- Omejitev `reservations_check_in_state_check` ne dovoli statusa `CANCELLED`,
  če je `checked_in_at` nastavljen. Shemo sem preveril z MCP strežnikom
  `deskbooker-db` (poizvedbe po `pg_constraint` in `pg_indexes`).
- Statusa `COMPLETED` trenutno ne nastavi nobena koda; pretekle rezervacije s
  potrjenim prihodom ostanejo `CHECKED_IN`.

## Obseg

Vključeno:

- seznam lastnih rezervacij z imenom, vrsto in nadstropjem vira;
- ločen prikaz »Aktivne rezervacije« in »Zgodovina«;
- preklic lastne aktivne rezervacije s potrditvijo.

Ni vključeno:

- preklic tujih rezervacij (pravica vodje pisarne);
- zapis preklica v revizijsko sled (tabela `reservation_audit_log` dovoli samo
  dogodek `NO_SHOW_EXPIRED`; razširitev zahteva migracijo);
- samodejni prehod v `COMPLETED`, obvestila po e-pošti in povezane rezervacije
  parkirišč (US-13, US-14).

## Merila sprejemljivosti

- **AC-1** Stran »Moje rezervacije« prikaže dva ločena seznama: »Aktivne
  rezervacije« in »Zgodovina«. Vsaka vrstica pokaže vir, termin in status.
- **AC-2** Rezervacija je aktivna, če ima status `PENDING`, `CONFIRMED` ali
  `CHECKED_IN` in se še ni končala. Vse druge (`CANCELLED`, `EXPIRED`,
  `COMPLETED` ali že končane) so v zgodovini.
- **AC-3** Ob aktivni rezervaciji s statusom `PENDING` ali `CONFIRMED` je gumb
  »Prekliči rezervacijo«. Preklic se izvede šele po dodatni potrditvi.
- **AC-4** Po potrditvi dobi rezervacija status `CANCELLED`, se premakne v
  zgodovino, isti termin istega vira pa lahko takoj rezervira nekdo drug.
- **AC-5** Rezervacije s statusom `CHECKED_IN`, `COMPLETED`, `CANCELLED` ali
  `EXPIRED` in rezervacije, ki so se že končale, ni mogoče preklicati: gumba
  ni, API pa vrne HTTP 409.
- **AC-6** Uporabnik vidi in prekliče samo svoje rezervacije. Tuja rezervacija
  se obnaša kot neobstoječa (HTTP 404). Brez prijave API vrne HTTP 401.
- **AC-7** Seznam nikoli ne vsebuje PIN kode za check-in.

## Pravila in robni primeri

- Prazen seznam: stran pokaže besedilo »Nimaš aktivnih rezervacij« in povezavo
  na iskanje virov.
- Napaka pri nalaganju: sporočilo in gumb »Poskusi znova«.
- Preklic, ki ga strežnik zavrne s 409 (npr. rezervacija je medtem potekla):
  stran pokaže sporočilo in osveži seznam.
- Dva hkratna preklica iste rezervacije: prvi uspe, drugi dobi 409.

## Odprta vprašanja in odločitve

| Vprašanje | Odločitev | Razlog |
| --- | --- | --- |
| Ali se sme preklicati rezervacija po check-inu? | Ne. | Uporabnik je že prisoten, baza pa tega prehoda ne dovoli. |
| Ali preklic zapišemo v revizijsko sled? | Ne v tej zgodbi. | Zahteva spremembo obstoječe omejitve z migracijo, kar je zunaj obsega US-10. |
| Kje se določi, kaj je »aktivno«? | Na frontendu iz statusa in `ends_at`. | API vrne vse rezervacije, razdelitev je čista funkcija s testom. |
