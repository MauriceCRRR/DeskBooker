---
name: spec-zgodba
description: Pripravi spec.md, plan.md in tasks.md za uporabniško zgodbo DeskBookerja v docs/specs/NNN-ime/, preden se začne implementacija. Uporabi, ko uporabnik reče "naredi spec za US-..", "pripravi plan za zgodbo" ali ko naj se začne delo na novi zgodbi.
argument-hint: "[US-številka ali kratek opis zgodbe]"
---

# Specifikacija zgodbe pred implementacijo

Cilj: tri kratke datoteke, iz katerih je jasno, kaj se gradi, kako in po
katerih korakih. Dokler niso napisane, se koda ne spreminja.

## Koraki

1. Preberi zgodbo in merila sprejemljivosti v `docs/05-uporabniske-zgodbe.md`.
   Če zgodbe tam ni, vprašaj uporabnika za besedilo.
2. Preglej, kaj že obstaja: poišči sorodne handlerje v `backend/internal/`,
   poizvedbe v `backend/internal/repository/`, migracije in strani v
   `frontend/src/components/`. Zapiši si, kaj se da ponovno uporabiti.
3. Če je na voljo MCP strežnik `deskbooker-db`, z njim preveri dejanske stolpce,
   omejitve in indekse tabel, ki jih zgodba uporablja. Ne ugibaj sheme.
4. Izberi naslednjo prosto številko: poglej mape v `docs/specs/` in vzemi
   naslednjo trimestno (`001`, `002`, ...). Ime mape: `NNN-kratko-ime`.
5. Napiši `spec.md`:
   - zgodba (dobesedno) in povezava na US;
   - obseg: kaj je vključeno in kaj izrecno ni;
   - merila sprejemljivosti, oštevilčena `AC-1`, `AC-2`, ... in preverljiva;
   - pravila in robni primeri (pravice, stanja, napake);
   - odprta vprašanja z odločitvijo, ki si jo sprejel, in razlogom.
6. Napiši `plan.md`:
   - API (metoda, pot, odgovor, kode napak);
   - spremembe po plasteh: repository, handler, router, frontend;
   - ali je potrebna migracija (če je, potrebuje potrditev človeka; glej `AGENTS.md`);
   - testi: kateri test pokrije kateri `AC`;
   - tveganja.
7. Napiši `tasks.md`: oštevilčen seznam `- [ ] T1 ...` majhnih nalog v vrstnem
   redu izvedbe. Vsaka naloga navede datoteke in `AC`, ki jih pokrije. Zadnji
   nalogi sta vedno dokumentacija in zagon veščine `preveri-pred-oddajo`.
8. Uporabniku pokaži povzetek (obseg, odprta vprašanja) in šele nato začni
   implementacijo. Med delom sproti odkljukaj naloge v `tasks.md`.

## Pravila

- Vsaka datoteka naj bo kratka (do približno 80 vrstic). Brez splošnih fraz.
- Piši v slovenščini; imena poti, polj in statusov pusti v izvirni obliki.
- Ne izmišljuj si obstoječega stanja: vsako trditev o kodi ali shemi preveri.
- Če merilo ni preverljivo s testom ali ročnim korakom, ga preoblikuj.
