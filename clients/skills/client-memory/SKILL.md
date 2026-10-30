---
name: client-memory
description: How to use a client's memory — the profile every project for that client reuses, the pages about that one client, their documents — and what belongs there instead of knowledge/. Use whenever your prompt names a Client memory folder, and before writing down anything true of only one client.
---

# Client memory

Your prompt's `Client memory:` line names `memory/clients/<client>/` when the project is
for a client, and `none` when it is not. When it is `none`, ignore this skill.

## What is there

- `profile.md` — who the client is, shared by all their projects. Its `##` sections may
  hold what the human handed over once for this client (their website, their market, their
  voice); a playbook's `per client` inputs land there under their label. Read it before
  you start.
- `<topic>.md` — what was learned about this one client: their figures, their template's
  defects, how they like things. Same format as a knowledge page (title, `tags:` line,
  summary, `## Sources`), listed under the client in `memory/index.md`.
- `sources/` — documents for this client that every one of their projects may cite.

## Where a fact goes

- **True of this client only → `clients/<client>/<topic>.md`**, never `knowledge/`: the
  next client's agents must not read it as how things are.
- True in general, learned on this client's work → `knowledge/`, with the client's project
  as one of its sources.
- A document handed over for one project → that project's `sources/`, not the client's.

`brain-mem` does not write client pages; write them by hand and add them to `index.md`
under the client. `brain lint` notes a knowledge page that is about one client.
