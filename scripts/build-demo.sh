#!/usr/bin/env bash
# Builds dist/demo.html: docs/demo.html with content.js inlined (one self-contained file).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
node -e '
const fs=require("fs");
const html=fs.readFileSync("docs/demo.html","utf8");
const js=fs.readFileSync("content.js","utf8");
const tag="<script src=\"../content.js\"></script>";
if(!html.includes(tag)) throw new Error("script tag not found");
fs.writeFileSync("dist/demo.html", html.replace(tag, () => "<script>\n"+js+"\n</script>"));
'
echo dist/demo.html
