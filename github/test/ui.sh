#!/usr/bin/env bash
# The Studio page's parsing (node). brain app test github runs this.
exec node "$(cd "$(dirname "$0")" && pwd)/ui.test.mjs"
