# Moje rezervacije in preklic (US-10)

Specifikacija, načrt in naloge: [docs/specs/001-moje-rezervacije](specs/001-moje-rezervacije/spec.md).
Migracija ni potrebna; zadnja verzija ostane 13.

## Seznam lastnih rezervacij

`GET /api/reservations` zahteva JWT. Vrne vse rezervacije prijavljenega
uporabnika, urejene po začetku (najnovejši termin prvi). Vsak element vsebuje
podatke rezervacije in polje `resource` z imenom, vrsto in nadstropjem vira.
PIN za check-in se ne vrne.

```json
{
  "reservations": [
    {
      "id": "…", "user_id": "…", "resource_id": "…", "status": "CONFIRMED",
      "starts_at": "2026-12-09T07:00:00Z", "ends_at": "2026-12-09T15:00:00Z",
      "resource": { "id": "…", "name": "Miza B12", "type": "DESK", "floor": 2 }
    }
  ]
}
```

## Preklic

`POST /api/reservations/:id/cancel` zahteva JWT lastnika in nima telesa.
Preklicati je mogoče samo rezervacijo s statusom `PENDING` ali `CONFIRMED`,
ki se še ni končala. Ob preklicu se PIN za check-in izbriše.
Uspeh vrne HTTP 200 in `reservation` s statusom `CANCELLED`. Preklicana
rezervacija ostane v bazi kot zgodovina, termina pa ne blokira več, ker
omejitev prekrivanja velja samo za `PENDING`, `CONFIRMED` in `CHECKED_IN`.

| Odgovor | Pomen |
| --- | --- |
| 400 `invalid_reservation` | ID ni UUID |
| 401 | Neveljavna ali manjkajoča prijava |
| 404 `reservation_not_found` | Neobstoječa ali tuja rezervacija |
| 409 `cancel_not_allowed` | Status ne dopušča preklica (`CHECKED_IN`, `COMPLETED`, `CANCELLED`, `EXPIRED`) ali je termin že mimo |

Preklic je en sam `UPDATE` s pogojem na status, zato od dveh hkratnih zahtev
uspe samo ena; druga dobi 409.

## Stran `/my-reservations`

Stran prikaže »Aktivne rezervacije« (status `PENDING`, `CONFIRMED` ali
`CHECKED_IN` in termin se še ni končal) in »Zgodovino« (vse ostalo). Ob
rezervaciji, ki jo je še mogoče preklicati, je gumb »Prekliči rezervacijo«;
preklic se izvede šele po potrditvi »Da, prekliči«. Potrjena rezervacija ima
tudi povezavo na check-in.

## Omejitve

- Preklic se ne zapiše v `reservation_audit_log`; tabela trenutno dovoli samo
  dogodek `NO_SHOW_EXPIRED`.
- Vodja pisarne še ne more preklicati tuje rezervacije.
- Status `COMPLETED` se ne nastavlja samodejno. Končana rezervacija s
  potrjenim prihodom ostane `CHECKED_IN` in jo stran pokaže v zgodovini.
