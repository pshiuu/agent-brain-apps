# Ideas

A place to think before there is a project. Write an idea down in one line and keep
talking to an agent about it, for as many sessions as it takes. It asks, looks things up,
tries the cheap experiment in a scratch folder and keeps a living note of where the idea
stands. Links you put into the idea are read first, through a real browser, and saved
with it. There is no playbook, no brief to fill in and no gate to pass.

What makes it more than a chat window: the agent files what it learned about the tool,
the device or the market into the brain's knowledge, tagged by what the idea is about.
The next idea on the same thing, or a real project, starts from that instead of from
nothing.

```bash
brain idea "custom firmware for the m-wave fm1 synth"   # write it down and start talking
brain idea custom-firmware-for-the-m-wave-fm1-synth     # carry on where you stopped
brain idea                                              # the ideas you have
brain idea promote <name> <playbook>                    # it earned a real project
brain idea archive <name>                               # out of the list, record kept
brain idea rm <name>                                    # delete; asks what stays
```

In the Studio, **Ideas** has the same: a box for a new one, each idea's note, its sources
and what it taught, **Talk about it** (opens a Terminal window on the Mac), **Make it a
project**, and **Archive** or **Delete**.

## What an idea is made of

| Where | What |
| --- | --- |
| `memory/projects/<name>/brief.md` | the idea in your words, and `## Stack`: the words its knowledge is tagged by |
| `memory/projects/<name>/idea.md` | the living note: where it stands, what we know, options, open questions, next |
| `memory/projects/<name>/sources/` | what the agent fetched and saved: datasheets, manuals, threads |
| `~/dev/ideas/<name>/` | a scratch folder for code and experiments (`--dir` to use a folder of yours) |
| `memory/knowledge/` | what outlives the idea: pages about the tool or device, not about the plan |

## Ending one

- **Make it a project** keeps the same project and scratch folder and hands them to a
  playbook. The note and the first brief move into the project's `sources/`, where every
  phase reads them.
- **Archive** takes it out of the list and keeps everything.
- **Delete** asks: keep what it taught the wiki, or delete everything. Everything also
  removes the scratch folder, but only one this app made; a folder of your own is never
  touched.

## Limits

The agent works in a sandbox: it cannot reach USB, MIDI or a serial port. For hardware
it builds and explains, and you flash and report what you see; it records that.
