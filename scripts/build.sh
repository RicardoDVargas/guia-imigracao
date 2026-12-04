#!/usr/bin/env bash
# Monta dist/ = site/ + data/ (o que é publicado)
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist
cp -r site/. dist/
mkdir -p dist/data && cp -r data/. dist/data/
echo "dist pronto: $(find dist -type f | wc -l) arquivos"
