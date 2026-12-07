"""Regresijski testi za pripetost MCP paketov v agent_config_pregled.py.

Zagon: python3 -m unittest discover -s .github/scripts -p 'test_*.py'
"""
import json
import os
import tempfile
import unittest

from agent_config_pregled import preglej


def preglej_json(podatki, ime=".mcp.json"):
    """Zapiše konfiguracijo v začasno datoteko in vrne najdbe pregleda."""
    with tempfile.TemporaryDirectory() as mapa:
        pot = os.path.join(mapa, ime)
        with open(pot, "w", encoding="utf-8") as f:
            f.write(podatki if isinstance(podatki, str) else json.dumps(podatki, indent=2))
        return preglej(pot)


def mcp(command, args=None):
    streznik = {"command": command}
    if args is not None:
        streznik["args"] = args
    return {"mcpServers": {"baza": streznik}}


class PripetostMcpPaketov(unittest.TestCase):
    def test_pripet_npx_paket_je_v_redu(self):
        najdbe = preglej_json(mcp("npx", ["-y", "@bytebase/dbhub@2.1.0", "--transport", "stdio"]))
        self.assertEqual(najdbe, [])

    def test_pripet_paket_v_nizu_ukaza_in_s_stikalom(self):
        self.assertEqual(preglej_json(mcp("npx -y server@1.2.3")), [])
        self.assertEqual(preglej_json(mcp("npx", ["--package=orodje@0.4.1", "orodje"])), [])
        self.assertEqual(preglej_json(mcp("uvx", ["mcp-server-git==2025.1.14"])), [])
        self.assertEqual(preglej_json(mcp("uvx", ["--from", "paket==1.0.0", "ukaz"])), [])

    def test_nepripet_ali_plavajoc_paket_je_najdba(self):
        for args in (["-y", "@bytebase/dbhub"],
                     ["-y", "@bytebase/dbhub@latest"],
                     ["-y", "@bytebase/dbhub@^2.1.0"],
                     ["-y", "@bytebase/dbhub@2"]):
            with self.subTest(args=args):
                najdbe = preglej_json(mcp("npx", args))
                self.assertEqual(len(najdbe), 1)
                self.assertIn("nepripet-mcp-paket", najdbe[0])
                # Diagnostika kaže na vrstico paketa (7. vrstica) in na pot v JSON.
                self.assertIn(":7`", najdbe[0])
                self.assertIn("mcpServers.baza", najdbe[0])
        self.assertEqual(len(preglej_json(mcp("uvx", ["mcp-server-git"]))), 1)
        self.assertEqual(len(preglej_json(mcp("uvx", ["mcp-server-git>=1.0"]))), 1)

    def test_manjkajoc_paket_je_najdba(self):
        najdbe = preglej_json(mcp("npx", ["-y"]))
        self.assertEqual(len(najdbe), 1)
        self.assertIn("nima navedenega paketa", najdbe[0])

    def test_neveljaven_json_je_najdba(self):
        najdbe = preglej_json('{"mcpServers": {"baza": {"command": "npx", "args": ["x"]}')
        self.assertEqual(len(najdbe), 1)
        self.assertIn("neveljaven-json", najdbe[0])

    def test_drugi_ukazi_niso_najdba(self):
        self.assertEqual(preglej_json(mcp("node", ["server.js"])), [])

    def test_besedilne_datoteke_se_preverjajo_po_vrsticah(self):
        with tempfile.TemporaryDirectory() as mapa:
            pot = os.path.join(mapa, "AGENTS.md")
            with open(pot, "w", encoding="utf-8") as f:
                f.write("Zaženi `npx strezniki`.\nZaženi `npx strezniki@1.0.0`.\n")
            najdbe = preglej(pot)
        self.assertEqual(len(najdbe), 1)
        self.assertIn("AGENTS.md:1`", najdbe[0])


if __name__ == "__main__":
    unittest.main()
