"""Iz rezultatov Semgrep in Trivy naredi kratko poročilo za komentar v PR-ju.

Uporaba: python3 varnostno_porocilo.py semgrep.json trivy.json porocilo.md
Izhodna koda je 1, če je najdena vsaj ena težava (preverjanje pade).
V poročilo gredo samo pot, vrstica, pravilo in nasvet, nikoli vsebina kode.
"""
import json
import sys

NAJVEC_VRSTIC = 40  # komentar ostane pregleden


def semgrep_vrstice(pot):
    with open(pot, encoding="utf-8") as f:
        podatki = json.load(f)
    vrstice = []
    for r in podatki.get("results", []):
        pravilo = r["check_id"].split(".")[-1]
        sporocilo = " ".join(r["extra"]["message"].split())[:200]
        mesto = f'`{r["path"]}:{r["start"]["line"]}`'
        vrstice.append(f"| {mesto} | {pravilo} | {sporocilo} |")
    return vrstice


def trivy_vrstice(pot):
    with open(pot, encoding="utf-8") as f:
        podatki = json.load(f)
    vrstice = []
    for rezultat in podatki.get("Results", []):
        for v in rezultat.get("Vulnerabilities") or []:
            popravek = v.get("FixedVersion") or "popravek še ne obstaja"
            nasvet = f'posodobi `{v["PkgName"]}` {v["InstalledVersion"]} → {popravek}'
            vrstice.append(
                f'| `{rezultat["Target"]}` | {v["VulnerabilityID"]} ({v["Severity"]}) | {nasvet} |'
            )
    return vrstice


def tabela(naslov, glava, vrstice):
    if not vrstice:
        return [f"#### ✅ {naslov}: brez najdb", ""]
    deli = [f"#### ❌ {naslov}: {len(vrstice)} najdb", "", glava, "|---|---|---|"]
    deli += vrstice[:NAJVEC_VRSTIC]
    if len(vrstice) > NAJVEC_VRSTIC:
        deli.append(f"| … | še {len(vrstice) - NAJVEC_VRSTIC} najdb | glej artifact `varnost` |")
    return deli + [""]


def main():
    semgrep = semgrep_vrstice(sys.argv[1])
    trivy = trivy_vrstice(sys.argv[2])
    deli = ["### Varnostno preverjanje (Semgrep + Trivy)", ""]
    deli += tabela("Semgrep (koda frontend + backend)", "| Mesto | Pravilo | Kaj popraviti |", semgrep)
    deli += tabela("Trivy (odvisnosti frontend + backend)", "| Datoteka | Ranljivost | Kaj popraviti |", trivy)
    with open(sys.argv[3], "w", encoding="utf-8") as f:
        f.write("\n".join(deli))
    sys.exit(1 if semgrep or trivy else 0)


if __name__ == "__main__":
    main()
