#!/usr/bin/env bash
# Télécharge le binaire PocketBase à la version épinglée et vérifie sa somme de contrôle.
# Usage : ./pocketbase/get.sh   (depuis n'importe où)
set -euo pipefail

PB_VERSION="0.40.6"

cd "$(dirname "$0")"

case "$(uname -s)" in
  Linux) os=linux ;;
  Darwin) os=darwin ;;
  *) echo "Système non pris en charge : $(uname -s)" >&2; exit 1 ;;
esac
case "$(uname -m)" in
  x86_64|amd64) arch=amd64 ;;
  aarch64|arm64) arch=arm64 ;;
  *) echo "Architecture non prise en charge : $(uname -m)" >&2; exit 1 ;;
esac

if [ -x ./pocketbase ] && ./pocketbase --version 2>/dev/null | grep -q "$PB_VERSION"; then
  echo "PocketBase $PB_VERSION déjà présent."
  exit 0
fi

archive="pocketbase_${PB_VERSION}_${os}_${arch}.zip"
base="https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}"

curl -fsSL -o "$archive" "$base/$archive"
curl -fsSL -o checksums.txt "$base/checksums.txt"

expected="$(grep " ${archive}\$" checksums.txt | awk '{print $1}')"
if command -v sha256sum >/dev/null; then actual="$(sha256sum "$archive" | awk '{print $1}')"
else actual="$(shasum -a 256 "$archive" | awk '{print $1}')"; fi
if [ -z "$expected" ] || [ "$expected" != "$actual" ]; then
  echo "Somme de contrôle invalide pour $archive" >&2
  rm -f "$archive" checksums.txt
  exit 1
fi

if command -v unzip >/dev/null; then unzip -o -q "$archive" pocketbase
else python3 -c "import sys,zipfile; zipfile.ZipFile(sys.argv[1]).extract('pocketbase')" "$archive"; fi
chmod +x pocketbase
rm -f "$archive" checksums.txt
./pocketbase --version
