# Spec 002 – Iskanje mesta sodelavca (US-11)

## Zgodba

> Kot zaposleni želim po imenu poiskati sodelavca, da vidim, katero mizo ima
> rezervirano na določen dan in lahko sedem blizu njega.

Vir: [US-11](../../05-uporabniske-zgodbe.md), funkcionalnost »Iskanje mesta
sodelavca (Find my colleague)«.

## Izhodišče (preverjeno v kodi in migracijah)

- API nima nobene poti, ki bi zaposlenemu vrnila podatke o drugem uporabniku.
  `GET /api/admin/users` je samo za administratorja in vrne tudi e-naslov.
- Tabela `users` ima `first_name`, `last_name`, `department` in `status`
  (`active`, `inactive`, `suspended`; migracija 8).
- Tabela `reservations` ima indeks `reservations_user_starts_at_idx`
  (`user_id, starts_at DESC`), ki pokrije iskanje rezervacij enega uporabnika.
- Poslovni dan se drugod v kodi računa v časovnem pasu `Europe/Ljubljana`
  (`resources/availability.go`, `repository/analytics.go`).
- Sheme tokrat nisem preverjal z MCP strežnikom `deskbooker-db`; uporabljeni
  stolpci so isti kot v specifikaciji 001 in v migracijah 3, 6 in 8.

## Obseg

Vključeno:

- iskanje aktivnih sodelavcev po delu imena ali priimka za izbrani dan;
- prikaz mize ali sejne sobe, nadstropja in termina za ta dan;
- stran »Najdi sodelavca« v navigaciji prijavljenega uporabnika.

Ni vključeno:

- prikaz na tlorisu in gumb »rezerviraj mizo zraven« (uporabnik nadaljuje v
  obstoječem iskanju virov);
- možnost, da se uporabnik iz iskanja izvzame;
- iskanje po oddelku ali e-naslovu.

## Merila sprejemljivosti

- **AC-1** Iskalno polje sprejme del imena ali priimka (vsaj 2 znaka, brez
  razlikovanja velikih in malih črk) in datum; privzeti datum je današnji.
- **AC-2** Za vsakega najdenega sodelavca z rezervacijo na izbrani dan se
  pokaže ime, priimek, vir, nadstropje in termin, npr. »Janez Novak – Miza
  B12, 2. nadstropje, 08:00–16:00«.
- **AC-3** Če najdeni sodelavec na ta dan nima rezervacije, se ob njegovem
  imenu izpiše »Sodelavec na ta dan nima rezerviranega mesta«.
- **AC-4** Če imenu ne ustreza noben aktiven sodelavec, se izpiše »Ni
  sodelavca s tem imenom«.
- **AC-5** Zasebnost: odgovor API-ja ne vsebuje e-naslova, ID-ja uporabnika,
  vloge, PIN kode ali ID-ja rezervacije. Upoštevajo se samo rezervacije s
  statusom `PENDING`, `CONFIRMED` ali `CHECKED_IN` na mizah in sejnih sobah;
  parkirišča in preklicane ali potekle rezervacije se ne pokažejo.
- **AC-6** Zgodovine ni mogoče brskati: datum mora biti med danes in danes +
  30 dni (v `Europe/Ljubljana`), sicer API vrne HTTP 400.
- **AC-7** Iskanje zahteva prijavo (HTTP 401 brez JWT). Neaktivni in
  suspendirani računi se med rezultati ne pojavijo.

## Pravila in robni primeri

- Iskalni niz se obreže; krajši od 2 ali daljši od 50 znakov vrne HTTP 400.
- Znaka `%` in `_` v iskalnem nizu se obravnavata dobesedno, ne kot vzorec.
- Iskanje se ujema z imenom, priimkom ali »ime priimek«.
- Rezultat je omejen na 20 sodelavcev, urejenih po priimku in imenu.
- Rezervacija, ki se začne prejšnji dan in sega v izbrani dan, se upošteva.
- Uporabnik lahko najde tudi sebe; to ni napaka.

## Odprta vprašanja in odločitve

| Vprašanje | Odločitev | Razlog |
| --- | --- | --- |
| Ali pokažemo parkirno mesto? | Ne. | Zgodba govori o tem, kje sodelavec sedi; registrska mesta niso potrebna. |
| Kako daleč nazaj in naprej sme datum? | Danes do +30 dni. | AC zgodbe prepoveduje prikaz pretekle zgodovine; 30 dni zadošča za načrtovanje. |
| Ali pokažemo oddelek? | Da, če je vpisan. | Pomaga ločiti sodelavce z enakim imenom in je službeni podatek. |
| Ali pokažemo e-naslov? | Ne. | AC-4 zgodbe: brez osebnih stikov. |
