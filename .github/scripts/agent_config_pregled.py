"""Statični pregled sprememb v konfiguraciji AI agentov (naloga 8).

Uporaba: python3 agent_config_pregled.py porocilo.md datoteka1 datoteka2 ...

Datoteke samo preberemo kot besedilo. Ukazov iz MCP konfiguracije nikoli
ne zaženemo in se ne povežemo na noben MCP strežnik. Izhodna koda je 1,
če je najdena vsaj ena težava.

JSON datoteke razčlenimo in preverimo vsak ukaz, ki ga zažene npx ali uvx:
paket v argumentih mora biti pripet na točno verzijo. Ostale datoteke
preverimo po vrsticah.
"""
import json
import re
import shlex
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


NASVET_PIN = "MCP paket pripni na točno verzijo, npr. paket@1.2.3 (npx) ali paket==1.2.3 (uvx)."

# Točna verzija: npm zahteva celo semver, uvx sprejme paket==X ali paket@X.
NPM_PRIPET = re.compile(
    r"^(@[a-z0-9][\w.-]*/)?[a-z0-9][\w.-]*@\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$")
UVX_PRIPET = re.compile(r"^[A-Za-z0-9][\w.-]*(\[[\w,.-]+\])?(==|@)\d+(\.\d+)*[0-9A-Za-z.+!-]*$")

# Stikala zaganjalnika, katerih vrednost je paket.
STIKALA_PAKETA = {"npx": {"-p", "--package"}, "uvx": {"--from"}}


def paketi_zagona(ukaz):
    """Vrne (zaganjalnik, [paketi]) za seznam besed ukaza ali None, če to ni npx/uvx."""
    if not ukaz:
        return None
    zaganjalnik = ukaz[0].replace("\\", "/").rsplit("/", 1)[-1].removesuffix(".cmd")
    if zaganjalnik not in STIKALA_PAKETA:
        return None
    paketi, i = [], 1
    while i < len(ukaz):
        beseda = ukaz[i]
        ime, enacaj, vrednost = beseda.partition("=")
        if ime in STIKALA_PAKETA[zaganjalnik]:
            if enacaj:
                paketi.append(vrednost)
            elif i + 1 < len(ukaz):
                paketi.append(ukaz[i + 1])
                i += 1
        elif not beseda.startswith("-"):
            # Prvi navaden argument je paket, razen če ga je že določilo stikalo.
            if not paketi:
                paketi.append(beseda)
            break
        i += 1
    return zaganjalnik, paketi


def je_pripet(zaganjalnik, paket):
    vzorec = NPM_PRIPET if zaganjalnik == "npx" else UVX_PRIPET
    return bool(vzorec.match(paket))


def ukazi_v_json(vrednost, pot=""):
    """Poišče vse objekte s poljem "command" in vrne (json_pot, besede ukaza)."""
    if isinstance(vrednost, dict):
        ukaz = vrednost.get("command")
        if isinstance(ukaz, str):
            try:
                besede = shlex.split(ukaz)
            except ValueError:
                besede = ukaz.split()
            args = vrednost.get("args")
            besede += [str(a) for a in args] if isinstance(args, list) else []
            yield pot or "(koren)", besede
        for kljuc, pod in vrednost.items():
            yield from ukazi_v_json(pod, f"{pot}.{kljuc}" if pot else str(kljuc))
    elif isinstance(vrednost, list):
        for i, pod in enumerate(vrednost):
            yield from ukazi_v_json(pod, f"{pot}[{i}]")


def vrstica_z(vrstice, beseda):
    """Številka prve vrstice z JSON nizom besede (ali besedo samo, če je v nizu ukaza)."""
    for iskano in (json.dumps(beseda), beseda):
        for stevilka, vrstica in enumerate(vrstice, start=1):
            if iskano in vrstica:
                return stevilka
    return 1


def preglej_json(pot, besedilo):
    """Preveri pripetost paketov v JSON konfiguraciji."""
    try:
        podatki = json.loads(besedilo)
    except json.JSONDecodeError as napaka:
        return [f"| `{pot}:{napaka.lineno}` | neveljaven-json | JSON ni veljaven ({napaka.msg}), "
                "zato zagnanih paketov ni mogoče preveriti. Popravi sintakso (brez komentarjev). |"]
    vrstice = besedilo.splitlines()
    najdbe = []
    for json_pot, besede in ukazi_v_json(podatki):
        zagon = paketi_zagona(besede)
        if zagon is None:
            continue
        zaganjalnik, paketi = zagon
        if not paketi:
            vrstica = vrstica_z(vrstice, json.dumps(besede[0]))
            najdbe.append(f"| `{pot}:{vrstica}` | nepripet-mcp-paket | `{json_pot}`: {zaganjalnik} "
                          f"nima navedenega paketa. {NASVET_PIN} |")
        for paket in paketi:
            if not je_pripet(zaganjalnik, paket):
                vrstica = vrstica_z(vrstice, paket)
                najdbe.append(f"| `{pot}:{vrstica}` | nepripet-mcp-paket | `{json_pot}`: paket "
                              f"`{paket}` nima točne verzije. {NASVET_PIN} |")
    return najdbe


def preglej(pot):
    with open(pot, encoding="utf-8", errors="replace") as f:
        besedilo = f.read()
    najdbe = []
    for stevilka, vrstica in enumerate(besedilo.splitlines(), start=1):
        for ime, vzorec, nasvet in PRAVILA:
            if re.search(vzorec, vrstica):
                najdbe.append(f"| `{pot}:{stevilka}` | {ime} | {nasvet} |")
        # Zunaj JSON datotek ostane preverjanje po vrsticah: npx/uvx brez paket@verzija.
        if not pot.endswith(".json") and re.search(r"\b(npx|uvx)\b", vrstica) \
                and not re.search(r"(@|==)\d", vrstica):
            najdbe.append(f"| `{pot}:{stevilka}` | nepripet-mcp-paket | {NASVET_PIN} |")
    if pot.endswith(".json"):
        najdbe += preglej_json(pot, besedilo)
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
