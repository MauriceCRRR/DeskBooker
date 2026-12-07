#!/usr/bin/env bash
# Požene vse preverbe pred oddajo in izpiše povzetek. Ne spreminja datotek.
# Uporaba (iz korena repozitorija): bash .claude/skills/preveri-pred-oddajo/preveri.sh

koren="$(git rev-parse --show-toplevel)" || exit 2
povzetek=()
napake=0

pozeni() { # pozeni <ime> <mapa> <ukaz...>
  local ime="$1" mapa="$2"
  shift 2
  echo
  echo "== $ime =="
  if (cd "$koren/$mapa" && "$@"); then
    povzetek+=("USPEH   $ime")
  else
    povzetek+=("NAPAKA  $ime")
    napake=$((napake + 1))
  fi
}

# gofmt preveri samo Go datoteke, ki so nove ali spremenjene glede na origin/main.
# Starih neoblikovanih datotek namenoma ne preoblikujemo (glej AGENTS.md).
preveri_gofmt() {
  local datoteke neoblikovane
  datoteke="$( (git diff --name-only --diff-filter=AM origin/main -- '*.go'
    git ls-files --others --exclude-standard -- '*.go') | sort -u)"
  [ -z "$datoteke" ] && return 0
  neoblikovane="$(echo "$datoteke" | xargs gofmt -l)"
  [ -z "$neoblikovane" ] && return 0
  echo "Neoblikovane datoteke (poženi gofmt -w):"
  echo "$neoblikovane"
  return 1
}

ima_lint() { grep -q '"lint"' "$koren/frontend/package.json"; }

pozeni "gofmt (spremenjene datoteke)" . preveri_gofmt
pozeni "go vet" backend go vet ./...
pozeni "go test" backend go test ./...
pozeni "go build" backend go build ./...
if ima_lint; then pozeni "npm run lint" frontend npm run lint; fi
pozeni "npm test" frontend npm test
pozeni "npm run build" frontend npm run build
if [ -f "$koren/mcp-server/package.json" ]; then
  pozeni "mcp-server npm test" mcp-server npm test
fi

echo
echo "== Povzetek =="
printf '%s\n' "${povzetek[@]}"
[ "$napake" -eq 0 ]
