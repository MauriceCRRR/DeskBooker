---
name: preveri-pred-oddajo
description: Požene vse preverbe DeskBookerja pred oddajo PR-ja (gofmt, go vet, go test, go build, npm lint/test/build) in izpiše tabelo rezultatov. Uporabi pred commitom za PR, ko uporabnik reče "preveri pred oddajo", "ali je vse zeleno" ali "pripravi za PR".
allowed-tools: Bash(bash .claude/skills/preveri-pred-oddajo/preveri.sh), Bash(git status:*), Bash(git diff:*)
---

# Preverjanje pred oddajo

1. Iz korena repozitorija poženi:

   ```bash
   bash .claude/skills/preveri-pred-oddajo/preveri.sh
   ```

   Skripta požene vsako preverbo posebej, se ob napaki ne ustavi in na koncu
   izpiše vrstico `USPEH` ali `NAPAKA` za vsako. Izhodna koda je 0 samo, če so
   uspele vse.
2. Rezultat presojaj po izhodni kodi, ne po besedilu izpisa.
3. Če je katera preverba padla, pokaži zadnje vrstice njenega izpisa, popravi
   vzrok in skripto poženi znova. Testa ne izklapljaj in ga ne briši, da bi
   preverba uspela.
4. Preveri še ročno:
   - `git status --short`: v spremembah ni `.env`, `dist/`, `node_modules/`;
   - `git diff --stat`: ni naključnih sprememb zunaj obsega naloge;
   - nov frontend test je na seznamu skript `test` in `test:coverage` v `frontend/package.json`;
   - naloge v `docs/specs/.../tasks.md` so odkljukane.
5. Poročaj s tabelo: preverba, rezultat, opomba. Jasno povej, česa nisi
   preveril (npr. integracijski testi brez testne baze so preskočeni).

Skripta ne spreminja datotek: `gofmt` samo izpiše neoblikovane datoteke.
Iste preverbe izvaja CI (`.github/workflows/ci-cd.yml`), zato lokalno zelen
rezultat pomeni, da bo PR najverjetneje zelen tudi tam.
