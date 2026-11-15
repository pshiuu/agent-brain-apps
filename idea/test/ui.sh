#!/usr/bin/env bash
# The Studio page's parsing (node). brain app test idea runs this.
exec node "$(cd "$(dirname "$0")" && pwd)/ui.test.mjs"
