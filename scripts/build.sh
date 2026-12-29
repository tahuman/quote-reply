#!/usr/bin/env bash
# Builds dist/quote-reply-<version>.zip containing only the files the extension needs.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p "require('./manifest.json').version")
mkdir -p dist
out="dist/quote-reply-${version}.zip"
rm -f "$out"
zip -q -r "$out" manifest.json content.js icons LICENSE
echo "$out"
