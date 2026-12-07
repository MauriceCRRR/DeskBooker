# Spec 003 – MCP strežnik nad DeskBooker API-jem

## Namen

AI agent (npr. Claude Code) naj lahko prek protokola MCP dela to, kar
zaposleni dela v aplikaciji: poišče prost vir, rezervira ga zase (mizo tudi
skupaj s prostim parkirnim mestom, US-13), pregleda svoje rezervacije in jih
prekliče. Strežnik ne dostopa do baze; kliče samo REST API, zato
zanj veljajo ista pravila in pravice kot za vsakega uporabnika.

## Obseg

Vključeno: strežnik v `mcp-server/` na uradnem SDK-ju
`@modelcontextprotocol/sdk`, prenos stdio, pet orodij in dva vira. Vsa orodja
delajo samo s prostimi viri in z rezervacijami računa, s katerim je strežnik
prijavljen.

Ni vključeno: prenos HTTP, orodja za vodjo ali administratorja (upravljanje
virov, analitika, vloge), check-in s PIN kodo, iskanje ali prikaz drugih
oseb in njihovih rezervacij.

## Merila sprejemljivosti

- **AC-1** Vsaj tri orodja s tipiziranim vhodom (zod), od tega vsaj eno bralno
  in eno pisalno. Neveljaven vhod se zavrne, preden se pokliče API.
- **AC-2** Vsaj en vir na modelu aplikacije (rezervacije, viri) v obliki JSON.
- **AC-3** Vsa orodja in vira kličejo dejanski DeskBooker API z JWT.
- **AC-4** Strežnik se prijavi z namenskim računom z vlogo `employee`.
  Naslov API-ja, e-naslov in geslo pridejo samo iz okolja; privzetega gesla ni
  in brez nastavitev se strežnik ne zažene.
- **AC-5** Napaka API-ja se agentu vrne kot napaka orodja s statusom in kodo,
  brez gesla ali žetona.
- **AC-6** Agent z več klici MCP opravi dejansko nalogo na živem API-ju (prost
  vir -> lastna rezervacija -> lastni seznam in preklic), brez podatkov o
  drugih osebah; potek in ugotovitve so zapisani v `mcp-server/README.md`.
- **AC-7** Testi strežnika tečejo v CI v ločenem majhnem jobu.

## Odločitve

| Vprašanje | Odločitev | Razlog |
| --- | --- | --- |
| Baza ali API? | Samo API. | Pravice, preverjanja in omejitve ostanejo na enem mestu. |
| Čigav račun? | Namenski `employee` račun za agenta. | Dejanja agenta so v podatkih ločena od ljudi in imajo najmanjše pravice. |
| Kako agent poda čas? | Datum in `HH:MM` v `Europe/Ljubljana`. | Enako kot iskanje v API-ju; odmik izračuna strežnik. |
| Ali orodje vrne PIN? | Da, ob rezervaciji. | API ga pokaže samo takrat; brez njega rezervacije ni mogoče potrditi. |
