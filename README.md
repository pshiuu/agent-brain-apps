# agent-brain-apps

The apps for [agent-brain](https://github.com/pshiuu): one folder per app. An app is a
domain packaged for the brain — its roles, playbooks, skills and Studio pages — that
installs onto the base and comes out again cleanly.

```
seo/          SEO, AEO and GEO content (seo-article, aeo-refresh, article-combiner)
web/          websites: redesign-website, new-website (Payload)
academy/      theses and papers (brain academy)
```

## Install

From a brain (its `system/brain.conf` names this repo as `APPS_SOURCE`):

```bash
brain app install seo        # copies seo/ to system/apps/seo/ after brain app check passes
brain app                    # what is installed, and from which commit
brain app remove seo
```

## One app

```
seo/
  app.conf          name, label, version, brain >= N, requires
  README.md
  roles.conf  roles/<role>.md
  playbooks/<name>/
  skills/<name>/SKILL.md  skills.list
  test/*.sh
  ui/app.json  ui/main.js
```

The full contract is the brain's `system/skills/app-format/SKILL.md`.

## Developing one

Work in this repo and install from the folder, without pushing:

```bash
brain app install seo --from ~/agent-brain-apps seo
brain app check seo && brain app test seo
```

Names are global across the base and every app, so prefix roles and playbooks with the
app's domain (`seo-writer`, not `writer`).
