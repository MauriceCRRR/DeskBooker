# Spec 002 – Parkirno mesto ob rezervaciji mize (US-13)

## Zgodba

> Kot zaposleni želim ob rezervaciji delovne mize z enim klikom rezervirati še
> prosto parkirno mesto za isti časovni interval.

Vir: [US-13](../../05-uporabniske-zgodbe.md), funkcionalnost »Rezervacija
parkirnega mesta vezana na delovno mesto«.

## Izhodišče (preverjeno v kodi in bazi)

- `POST /api/reservations` ustvari eno potrjeno rezervacijo s PIN-om
  (`reservations.CreateHandler`, `repository.BookingStore`).
- `repository.Store` že ima `GetResource` (vrsta vira) in `SearchResources`
  (aktivni viri izbrane vrste, prosti v terminu).
- Vrsta `PARKING_SPOT` obstaja. Omejitev `reservations_no_active_overlap`
  prepreči dve aktivni rezervaciji istega vira v prekrivajočem terminu, tudi ob
  hkratnih zahtevah. Shemo sem preveril z vlogo `deskbooker_ro` (`\d
  public.reservations`), ki jo uporablja tudi MCP `deskbooker-db`.
- Tabela `reservations` nima stolpca, ki bi povezal dve rezervaciji.
- Seznam »Moje rezervacije« (US-10) vrne vse lastne rezervacije z virom.

## Obseg

Vključeno:

- kljukica »Dodaj rezervacijo parkirnega mesta« na potrditvi rezervacije mize;
- en klic API-ja, ki rezervira mizo in nato prvo prosto parkirno mesto za isti
  termin, za istega prijavljenega uporabnika;
- sporočilo, če so vsa parkirna mesta zasedena ali parkiranje ne uspe;
- prikaz povezane rezervacije na strani »Moje rezervacije«.

Ni vključeno:

- izbira določenega parkirnega mesta (sistem vzame prvo prosto po imenu);
- skupni preklic mize in parkirišča (vsako se prekliče posebej);
- parkirišče ob sejni sobi ali drugem parkirišču.

## Merila sprejemljivosti

- **AC-1** Na potrditvi rezervacije **mize** je kljukica »Dodaj rezervacijo
  parkirnega mesta«, privzeto neizbrana. Pri drugih vrstah virov je ni.
- **AC-2** Če je kljukica izbrana, en klik ustvari rezervacijo mize in
  vzporedno rezervacijo prostega vira tipa `PARKING_SPOT` za isti termin in
  istega uporabnika. Obe imata status `CONFIRMED` in svoj PIN.
- **AC-3** Če so vsa parkirna mesta zasedena, je miza vseeno rezervirana,
  stran pa izpiše »Parkirna mesta so zasedena, rezervacija mize pa je bila
  uspešna«.
- **AC-4** Na strani »Moje rezervacije« je parkirno mesto označeno kot
  povezana rezervacija mize (in obratno).
- **AC-5** Zasedena miza vrne 409 in ne rezervira parkirišča. Vir, ki ni miza,
  vrne 400. Brez prijave 401.

## Pravila in robni primeri

- Uporabnik se vedno prebere iz JWT; parkirišče dobi isti `user_id` kot miza.
- Dve hkratni zahtevi za zadnje parkirno mesto: eno dobi prva, druga poskusi
  naslednje prosto mesto; če ga ni, velja AC-3.
- Napaka baze pri parkirišču po uspešni mizi: miza ostane, odgovor pove, da
  parkirišče ni uspelo (`FAILED`), stran pa predlaga ločeno rezervacijo.
- Neaktivna parkirna mesta se ne ponudijo (`SearchResources` vrne samo aktivne).

## Odprta vprašanja in odločitve

| Vprašanje | Odločitev | Razlog |
| --- | --- | --- |
| Kako zapisati povezavo? | Brez migracije: povezani sta lastna miza in parkirišče z enakim terminom. | Tabela nima povezave; nova migracija bi zahtevala potrditev in je za AC-4 ni treba. |
| Ali neuspešno parkirišče razveljavi mizo? | Ne. | AC-3 izrecno zahteva, da miza ostane. |
| Nova pot ali polje v obstoječi? | Nova pot `POST /api/reservations/with-parking`. | Obstoječi handler in njegovi testi ostanejo nespremenjeni. |
