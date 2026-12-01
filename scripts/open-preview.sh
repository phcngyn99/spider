#!/bin/bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
open -a "Google Chrome" "$root/Resources/web/index.html?debug=1"
