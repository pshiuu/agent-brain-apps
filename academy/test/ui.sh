#!/usr/bin/env bash
# The Studio pages' parsing (node), read through the cockpit's real /api/app-read. brain app test academy runs this.
exec node "$(cd "$(dirname "$0")" && pwd)/ui.test.mjs"
