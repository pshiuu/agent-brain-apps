#!/usr/bin/env bash
# The Team page's parsing (node). brain app test team runs this.
exec node "$(cd "$(dirname "$0")" && pwd)/ui.test.mjs"
