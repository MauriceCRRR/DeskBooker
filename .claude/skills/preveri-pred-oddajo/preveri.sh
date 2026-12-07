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

# gofmt -l izpiše neoblikovane datoteke; prazen izpis pomeni uspeh.
preveri_gofmt() {
  local neoblikovane
  neoblikovane="$(gofmt -l .)"
  [ -z "$neoblikovane" ] && return 0
  echo "Neoblikovane datoteke (poženi gofmt -w):"
  echo "$neoblikovane"
  return 1
}

pozeni "testi kavljev" . node --test .claude/hooks/pravila.test.mjs
pozeni "gofmt" backend preveri_gofmt
pozeni "go vet" backend go vet ./...
pozeni "go test" backend go test ./...
pozeni "go build" backend go build ./...
pozeni "npm run lint" frontend npm run lint
pozeni "npm test" frontend npm test
pozeni "npm run build" frontend npm run build
if [ -f "$koren/mcp-server/package.json" ]; then
  pozeni "mcp-server npm test" mcp-server npm test
fi

echo
echo "== Povzetek =="
printf '%s\n' "${povzetek[@]}"
[ "$napake" -eq 0 ]
