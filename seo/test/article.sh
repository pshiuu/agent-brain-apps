#!/usr/bin/env bash
# The seo-content skill's paste and checks (node). brain app test seo runs this.
exec node "$(cd "$(dirname "$0")" && pwd)/article.test.mjs"
