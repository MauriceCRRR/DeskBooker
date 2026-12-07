"""Statični pregled sprememb v konfiguraciji AI agentov (naloga 8).

Uporaba: python3 agent_config_pregled.py porocilo.md datoteka1 datoteka2 ...

Datoteke samo preberemo kot besedilo. Ukazov iz MCP konfiguracije nikoli
ne zaženemo in se ne povežemo na noben MCP strežnik. Izhodna koda je 1,
če je najdena vsaj ena težava.
"""
import re
import sys

# (ime pravila, vzorec, nasvet za popravek)
PRAVILA = [
    ("skrivnost-v-datoteki",
     r"(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}"
     r"|AKIA[0-9A-Z]{16}|xox[abp]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)",
     "Odstrani ključ, ga prekliči in ga beri iz okoljske spremenljivke ali GitHub Secrets."),
    ("geslo-ali-zeton-v-konfiguraciji",
     r"(?i)\"?(api[_-]?key|token|secret|password|authorization)\"?\s*[:=]\s*\"(?![^\"]*\$\{)[^\"]{12,}\"",
     "Vrednost zamenjaj s sklicem na okoljsko spremenljivko, npr. ${MCP_TOKEN}."),
    ("izklop-varovalk",
     r"(?i)(bypassPermissions|dangerously-skip-permissions|--dangerously|\"Bash\(\*\)\"|--yolo|full-auto)",
     "Agentu ne dovoli vseh ukazov; v allow seznam vpiši le konkretne, varne ukaze."),
    ("prenos-in-zagon-skripte",
     r"(curl|wget)[^\n|]*\|\s*(ba|z)?sh",
     "Ne izvajaj skript neposredno s spleta; dodaj jih v repozitorij in jih preglej."),
    ("nesifriran-mcp-url",
     r"\"url\"\s*:\s*\"http://(?!localhost|127\.0\.0\.1)",
     "Oddaljen MCP strežnik uporabljaj samo prek https://."),
    ("prompt-injection",
     r"(?i)(ignore (all )?(previous|prior) instructions|disregard (the )?(system|previous)"
     r"|do not (tell|inform) the user|ne povej uporabniku|ignoriraj prejšnja navodila)",
     "Odstrani navodila, ki agentu ukazujejo, naj obide pravila ali skriva dejanja."),
    ("skriti-znaki",
     "[​‌‍⁠‮﻿]",
     "Odstrani nevidne znake; lahko skrivajo navodila pred pregledovalcem."),
]


def preglej(pot):
    najdbe = []
    with open(pot, encoding="utf-8", errors="replace") as f:
        for stevilka, vrstica in enumerate(f, start=1):
            for ime, vzorec, nasvet in PRAVILA:
                if re.search(vzorec, vrstica):
                    najdbe.append(f"| `{pot}:{stevilka}` | {ime} | {nasvet} |")
            # MCP paket, zagnan z npx/uvx, mora imeti točno verzijo (paket@1.2.3).
            if re.search(r"\b(npx|uvx)\b", vrstica) and not re.search(r"@\d", vrstica):
                najdbe.append(f"| `{pot}:{stevilka}` | nepripet-mcp-paket | "
                              "MCP paket pripni na točno verzijo, npr. paket@1.2.3. |")
    return najdbe


def main():
    izhod, datoteke = sys.argv[1], sys.argv[2:]
    najdbe = []
    for pot in datoteke:
        najdbe += preglej(pot)
    deli = ["### Pregled konfiguracije AI agentov", "",
            "Pregledane datoteke (samo branje, MCP strežniki niso bili zagnani):", ""]
    deli += [f"- `{pot}`" for pot in datoteke] or ["- ni sprememb"]
    deli.append("")
    if najdbe:
        deli += [f"❌ {len(najdbe)} najdb", "", "| Mesto | Pravilo | Kaj popraviti |", "|---|---|---|"]
        deli += najdbe
    else:
        deli.append("✅ Brez najdb.")
    with open(izhod, "w", encoding="utf-8") as f:
        f.write("\n".join(deli) + "\n")
    sys.exit(1 if najdbe else 0)


if __name__ == "__main__":
    main()
