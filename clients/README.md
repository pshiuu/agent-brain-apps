# clients — work for clients

A profile per client that every project for them reuses: what they handed over once (their
website, their market, their brand documents), their voice, and what the brain learned
about them. Install it when you do work for clients; leave it out when you don't.

With it:

- **New project** asks which client it is for. Inputs a playbook asks *once per client*
  (`per client` in its `inputs`) are asked the first time and kept in
  `memory/clients/<client>/profile.md`; the next project for that client skips them.
- **Clients** in the Studio: every client, their settings and their projects. A client can
  be **archived** (its folder moves to `memory/archive/clients/`, listed under Archived
  and restorable from there) or **deleted for good** (you type its name). Both are refused
  while one of its projects is unfinished; finished projects keep their record. Needs a
  brain whose cockpit has `/api/client-archive`.
- Agents get `Client memory:` in their prompt and the `client-memory` skill: how to read the
  profile and where a fact true of one client goes (`clients/<client>/<topic>.md`, never
  `knowledge/`).
- `brain new --client <slug>` at a terminal.

Without it, no project has a client: a `per client` input is asked with every project, the
Studio shows no client anywhere, and `memory/clients/` stays on disk unread until the app is
back. Removing the app deletes nothing in `memory/`.
