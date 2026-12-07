---
name: skladnost-z-adr
description: Preveri, ali sprememba ali PR v DeskBooker ustreza arhitekturnim odločitvam (docs/adr) in specifikaciji (docs/*.md, README.md). Uporabi pred združitvijo PR-ja ali ko uporabnik vpraša, ali je sprememba skladna z ADR-ji.
---

# Skladnost spremembe z ADR-ji in specifikacijo

Ta skill je preprosta zamenjava za GitHub Agentic Workflows: agent ga izvede
ročno ali v lokalni seji in rezultat objavi v PR kot komentar.
Skill samo bere kodo in dokumente. Ne spreminja datotek in ne zaganja aplikacije.

## Vhod

- Številka PR-ja ali obseg commitov (npr. `main...feature/x`).
- Če ni podan, uporabi trenutno vejo proti `main`.

## Postopek

1. Preberi seznam spremenjenih datotek in diff:
   `git diff --stat main...HEAD` in `git diff main...HEAD`.
   Za PR uporabi `gh pr diff <številka> --repo <lastnik>/<repo>`.
2. Preberi vse ADR-je v `docs/adr/` (brez `adr-template.md`). Za vsakega
   zapiši odločitev in posledice v enem stavku.
3. Preberi specifikacijo, ki se nanaša na spremenjene dele:
   - `README.md` (zagon, vloge, testi, CI),
   - `docs/04-arhitektura-in-tehnoloski-sklad.md`,
   - `docs/05-uporabniske-zgodbe.md`,
   - tematske dokumente v `docs/`, ki jih diff omenja (npr. `docs/ci.md`).
4. Za vsako spremenjeno datoteko preveri:
   - ali krši sprejeto odločitev (npr. drug sklad, obhod JWT, poslovna
     logika v frontendu namesto v API-ju, neposreden dostop do baze iz frontenda),
   - ali dokumentacija še drži (README in `docs/` opisujeta novo stanje),
   - ali sprememba potrebuje nov ADR (nova tehnologija ali storitev, nov način
     nameščanja, nova zunanja odvisnost).
5. Vsako neskladje navedi z mestom in predlogom popravka. Če dokument ni
   jasen ali si nasprotuje, tega ne razglasi za napako, ampak za
   **dvoumnost** in napiši, kaj je treba razjasniti.
6. Ne ugibaj. Trditev, ki je nisi preveril v kodi ali dokumentu, označi kot
   »ni preverjeno«.

## Izhod

Poročilo v slovenščini, v tej obliki:

```markdown
## Skladnost z ADR in specifikacijo – <PR ali obseg>

| # | Vrsta | Mesto | ADR / spec | Opis | Predlog popravka |
|---|-------|-------|------------|------|------------------|
| 1 | Neskladje | `pot/datoteka:vrstica` | ADR 0005 | ... | ... |
| 2 | Dvoumnost | `docs/...` | README | ... | Kaj razjasniti |

Skladno: kratek seznam preverjenih točk brez težav.
Ni preverjeno: kar ni bilo mogoče preveriti in zakaj.
```

Vrsta je `Neskladje` (sprememba krši ADR ali spec), `Zastarela dokumentacija`
(koda je pravilna, dokument ne) ali `Dvoumnost` (pravilo ni jasno).
Poročilo naj bo kratko: največ ena vrstica na težavo.

## Objava

Poročilo objavi samo kot komentar na PR v lastnem forku:
`gh pr comment <številka> --repo <lastnik>/<repo> --body-file porocilo.md`.
V poročilo ne kopiraj vrednosti iz `.env`, gesel, žetonov ali PIN-ov.
