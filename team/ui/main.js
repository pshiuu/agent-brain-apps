/* Team in the Studio: who you share projects with, whether you are in sync, who is running
   what, and what the others did. The Studio loads this module and calls its default export
   with its kit (system/skills/app-format/SKILL.md).

   The cockpit cannot run git, so everything shown is what `brain watch` wrote into
   memory/apps/team/ (cli.sh): status.txt (teams, projects, claims, apps, the last commits)
   and last.txt (what the last button did). A button stages `.team-request`, one line;
   team_requests checks every word of it on the Mac.

   The parsing at the top is pure, so test/ui.test.mjs runs it in node. */

const US = '\x1f'
export const URL_OK = /^(https:\/\/|ssh:\/\/|file:\/\/|git@|\/)[A-Za-z0-9@:/._~+-]+$/
export const DIR_OK = /^\/[A-Za-z0-9_./-]+$/

/** status.txt: one record a line, fields split by the unit separator. */
export function parseStatus (text) {
  const s = { me: '', teams: [] }, by = new Map()
  for (const line of String(text || '').split('\n')) {
    const f = line.split(US), t = by.get(f[1])
    if (f[0] === 'M') s.me = f[1] || ''
    else if (f[0] === 'T' && f[1]) {
      const team = { name: f[1], remote: f[2] || '', dir: f[3] || '', rc: +f[4] || 0, syncedAt: +f[5] || 0, said: (f[6] || '').trim(), projects: [], apps: [], log: [] }
      by.set(team.name, team); s.teams.push(team)
    } else if (f[0] === 'P' && t) t.projects.push({ name: f[2], holder: f[3] || '', since: +f[4] || 0 })
    else if (f[0] === 'A' && t) t.apps.push({ name: f[2], state: f[3], theirs: f[4], here: f[5] === '-' ? '' : f[5], source: f[6] === '-' ? '' : f[6] })
    else if (f[0] === 'L' && t) {
      const subject = f.slice(3).join(' '), cut = subject.indexOf(': ')
      t.log.push({ at: +f[2] || 0, who: cut > 0 ? subject.slice(0, cut) : '', what: cut > 0 ? subject.slice(cut + 2) : subject })
    }
  }
  return s
}

/** last.txt: "<unix-time> <exit> <verb>", then what the host said. */
export function parseLast (text) {
  const [first, ...rest] = String(text || '').split('\n'), m = first.match(/^(\d+) (\d+) ([a-z]+)$/)
  return m ? { at: +m[1], exit: +m[2], verb: m[3], said: rest.join('\n').trim() } : null
}

export function since (at, now = Date.now() / 1000) {
  const s = Math.max(0, Math.round(now - at))
  return s < 45 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`
}

/** Whether this brain and the team's repo agree, in the Studio's tag words. */
export function syncState (team, now = Date.now() / 1000) {
  if (team.rc === 2) return { key: 'stuck', icon: 'warning-circle', label: 'Needs you' }
  if (team.rc === 1) return { key: 'you', icon: 'wifi-slash', label: 'Offline' }
  if (team.rc === 3) return { key: 'you', icon: 'cloud-arrow-up', label: 'Not pushed yet' }
  if (!team.syncedAt) return { key: 'paused', icon: 'clock', label: 'Not synced yet' }
  return now - team.syncedAt > 180 ? { key: 'paused', icon: 'clock', label: `Synced ${since(team.syncedAt, now)}` } : { key: 'done', icon: 'check-circle', label: 'In sync' }
}

/** Everyone seen on the team — in its commits and its claims — you first, then the latest active. */
export function people (team, me) {
  const seen = new Map()
  for (const c of team.log) if (c.who && !seen.has(c.who)) seen.set(c.who, c.at)
  for (const p of team.projects) if (p.holder) seen.set(p.holder, Math.max(seen.get(p.holder) || 0, p.since))
  if (me && !seen.has(me)) seen.set(me, 0)
  return [...seen].map(([who, at]) => ({ who, at, you: who === me, running: team.projects.filter(p => p.holder === who).map(p => p.name) }))
    .sort((a, b) => b.you - a.you || b.at - a.at)
}

/** A commit's subject as the feed says it: "home, started a run on task1" with the projects' titles. */
export function sentence (what, titled = n => n) {
  return String(what || '').split(', ').filter(Boolean).map(part => {
    const run = part.match(/^(started|finished) a run on (.+)$/)
    if (run) return `${run[1]} a run on ${titled(run[2])}`
    if (part === 'the team apps') return 'updated the team\'s apps'
    if (part === 'joined the team') return part
    if (part === 'app memory') return 'updated the app\'s memory'
    return `changed ${titled(part)}`
  }).join(', ') || 'synced'
}

export const nameOf = who => who.split('@')[0] || who
export const initials = who => (nameOf(who).match(/[A-Za-z0-9]+/g) || ['?']).slice(0, 2).map(w => w[0].toUpperCase()).join('')
/** A steady colour per person, from the Studio's own tag palettes. */
export const hueOf = who => ['work', 'done', 'you', 'bad', 'idle'][[...who].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 5]

/** What needs the human: a stopped sync, or apps at another version than the team's. */
export const attention = status => status.teams.reduce((n, t) => n + (t.rc === 2) + (t.apps.some(a => a.state !== 'same') ? 1 : 0), 0)

export default function team (k) {
  if (!document.querySelector('link[data-team-style]')) {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/apps/team/style.css'; css.dataset.teamStyle = ''; document.head.append(css)
  }
  const { $, frame, head, card, pad, empty, note, toast, link, btn, tagOf, watchingNote, icon, keep, titleOf, status } = k
  const FILES = ['status.txt', 'last.txt', '.team-request']
  let known = { me: '', teams: [] } // the last status read, for the sidebar's badge
  const load = () => k.read(null, FILES, 'data').then(f => {
    known = parseStatus(f['status.txt']?.content)
    return { s: known, last: parseLast(f['last.txt']?.content), waiting: !!f['.team-request'] }
  })
  load().then(() => k.render()).catch(() => {})

  /* What was last drawn is drawn again at once, so a refresh never blinks; the page asks
     again every 5 seconds while it is open, and never redraws under typed text. */
  let cached = null
  function live (draw) {
    const box = $('div', 'tm-live')
    const show = d => box.replaceChildren(...[draw(d)].flat().filter(Boolean))
    const run = () => load().then(d => {
      const j = JSON.stringify(d)
      if (cached?.j === j && box.childNodes.length && !box.querySelector('.skel')) return
      cached = { j, d }
      if (!box.querySelector('[data-keep]')) show(d)
    }).catch(e => box.replaceChildren(note('err', 'warning-circle', e.message)))
    if (cached) show(cached.d); else box.append($('div', 'skel'), $('div', 'skel'))
    run()
    const t = setInterval(() => box.isConnected ? run() : clearInterval(t), 5000)
    return box
  }

  /** Stage one line for the host, wait for its answer, say how it went, draw again. */
  async function ask (line, button, busy) {
    const box = button.closest('.tm-live')
    box?.querySelectorAll('button').forEach(b => { b.disabled = true })
    button.lastChild.textContent = busy
    try {
      const before = (await load()).last?.at || 0
      const r = await k.request(null, '.team-request', { content: line + '\n' })
      if (!r.watching) toast('Saved. It runs as soon as the helper runs on this Mac.')
      else {
        let d = null
        for (let i = 0; i < 300; i++) {
          await new Promise(ok => setTimeout(ok, 1000))
          d = await load()
          if (!d.waiting && (d.last?.at || 0) !== before) break
        }
        if (d?.last?.exit === 0) toast(d.last.said.split('\n').pop() || 'Done.')
      }
    } catch (e) { toast(e.message) }
    box?.querySelectorAll('[data-keep]').forEach(el => { delete el.dataset.keep })
    cached = null
    k.render()
  }

  const avatar = (who, big) => { const a = $('span', `tm-avatar ${hueOf(who)}${big ? ' big' : ''}`, initials(who)); a.title = who; return a }
  const field = (label, input, hint) => { const f = $('label', 'field'); f.append($('span', 'tm-label', label), input); if (hint) f.append($('span', 'tm-hint', hint)); return f }
  const text = (placeholder, value = '') => { const i = keep($('input')); i.type = 'text'; i.placeholder = placeholder; i.value = value; i.spellcheck = false; i.autocapitalize = 'off'; return i }
  const everything = () => [...k.state.projects.map(p => ({ ...p, idea: false })), ...(k.state.ideas || []).map(i => ({ ...i, idea: true }))]
  const titled = name => { const p = everything().find(x => x.name === name); return p ? (p.idea ? p.title || p.name : titleOf(p)) : name }
  const hrefOf = name => { const p = everything().find(x => x.name === name); return p ? `#/${p.idea ? 'ideas' : 'a'}/${encodeURIComponent(name)}` : '' }

  /* ---------- start a team, or join one ---------- */
  function shareForm (s) {
    const taken = new Set(s.teams.flatMap(t => t.projects.map(p => p.name)))
    const free = everything().filter(p => p.hostDir && !taken.has(p.name))
    const pick = keep($('select')), url = text('git@github.com:your-team/app-memory.git'), go = btn('primary', 'share-network', 'Share with the team')
    const folders = new Map(); for (const p of free) folders.set(p.hostDir, [...(folders.get(p.hostDir) || []), p])
    for (const p of free) { const o = $('option', '', `${p.idea ? p.title || p.name : titleOf(p)}  ·  ${p.hostDir.split('/').pop()}`); o.value = p.name; pick.append(o) }
    const also = $('p', 'tm-hint')
    const say = () => {
      const p = free.find(x => x.name === pick.value), n = p ? folders.get(p.hostDir).length - 1 : 0
      also.textContent = p ? `Shares every project in ${p.hostDir}${n ? `: this one and ${n} more` : ''}, and every task started there later. Your knowledge, clients and other projects stay yours.` : ''
    }
    pick.onchange = say; say()
    go.onclick = () => {
      if (!URL_OK.test(url.value.trim())) { toast('Paste the address of an empty private git repository your team can push to.'); url.focus(); return }
      ask(`share ${pick.value} ${url.value.trim()}`, go, 'Sharing…')
    }
    if (!free.length) return card('Start a team', 'Share a project and everything on its code folder.', null, empty('folder-open', 'Nothing to share yet', 'A project needs a code folder before a team can work on it.'))
    return card('Start a team', 'Pick a project. Your team gets it, with its brief, decisions, results and status.', null,
      pad(field('Project', pick), also, field('The team\'s repository', url, 'An empty private git repository. It holds the shared memory, not the code.'), bar(go)))
  }
  function joinForm () {
    const url = text('git@github.com:your-team/app-memory.git'), dir = text(`${k.state.hostDev || '/Users/you/dev'}/the-app`), go = btn('primary', 'sign-in', 'Join the team')
    go.onclick = () => {
      if (!URL_OK.test(url.value.trim())) { toast('Paste the address of the team\'s repository: a teammate has it on their Team page.'); url.focus(); return }
      if (!DIR_OK.test(dir.value.trim())) { toast('Give the full path of the code folder on this Mac.'); dir.focus(); return }
      ask(`join ${url.value.trim()} ${dir.value.trim()}`, go, 'Joining…')
    }
    return card('Join a team', 'A teammate shared projects. Bring them into this brain.', null,
      pad(field('The team\'s repository', url, 'The address a teammate copied from their Team page.'),
        field('Where the code is on this Mac', dir, 'Your checkout of the app. If the folder is not there yet, the code is cloned into it. A Frappe app: its folder in your bench.'), bar(go)))
  }
  const bar = (...kids) => { const b = $('div', 'bar'); b.append(...kids.filter(Boolean)); return b }

  /* ---------- one team ---------- */
  function teamCards (t, s) {
    const st = syncState(t), now = Date.now() / 1000, out = []
    const sync = btn('', 'arrows-clockwise', 'Sync now'); sync.onclick = () => ask('sync', sync, 'Syncing…')
    const top = $('div', 'tm-top'), who = $('div', 'tm-people')
    for (const p of people(t, s.me)) {
      const chip = $('div', 'tm-person'), words = $('div')
      words.append($('strong', '', p.you ? `${nameOf(p.who)} (you)` : nameOf(p.who)),
        $('span', 'dim', p.running.length ? `Running ${p.running.map(titled).join(', ')}` : p.at ? `Active ${since(p.at, now)}` : 'No changes yet'))
      chip.append(avatar(p.who, true), words); if (p.running.length) chip.classList.add('on')
      who.append(chip)
    }
    const invite = $('div', 'tm-invite'), cmd = $('code', '', t.remote), copy = btn('quiet', 'copy', 'Copy')
    copy.onclick = () => navigator.clipboard.writeText(t.remote).then(() => toast('Copied. A teammate pastes it under Join a team.'), () => toast(t.remote))
    invite.append($('span', 'dim', 'Invite a teammate: they paste this under Join a team'), cmd, copy)
    top.append(who, invite)
    const notes = []
    if (t.rc === 2) notes.push(note('err', 'warning-circle', `Syncing stopped: ${t.said}`))
    else if (t.rc === 1) notes.push(note('warn', 'wifi-slash', 'The team\'s repository does not answer. Your work is kept and goes out when it does; runs start without telling the team.'))
    out.push(card(t.name, `Code in ${t.dir}`, bar(tagOf(st), sync), pad(...notes, top)))

    // Projects: where each stands and who is on it.
    const rows = t.projects.map(p => {
      const r = $('div', 'tm-row'), full = everything().find(x => x.name === p.name), href = hrefOf(p.name)
      const name = $('div', 'tm-name'); name.append(href ? link(href, 't', titled(p.name)) : $('span', 't', titled(p.name)), $('span', 'dim', full?.idea ? 'The plan' : full?.playbook ? k.human(full.playbook) : ''))
      const state = $('div', 'tm-state'); if (full && !full.idea) state.append(tagOf(status(full)))
      const hold = $('div', 'tm-hold')
      if (p.holder) {
        const mine = p.holder === s.me
        const words = $('span', 'tm-who', mine ? 'You are running it' : `${nameOf(p.holder)} is running it`); words.append($('span', 'dim', ` · ${since(p.since, now)}`))
        hold.append(avatar(p.holder), words)
        if (!mine) {
          const free = btn('quiet', 'lock-open', 'Release'); free.title = 'Only when that run is dead: it lets someone else run this project.'
          free.onclick = () => { if (window.confirm(`Release ${titled(p.name)}? Do this only when ${nameOf(p.holder)}'s run is dead. If it is still going, two runs will write over each other.`)) ask(`release ${p.name}`, free, 'Releasing…') }
          hold.append(free)
        }
      } else hold.append($('span', 'dim', 'Free'))
      r.append(name, state, hold); return r
    })
    const list = $('div', 'tm-rows'); list.append(...rows)
    out.push(card('Projects', 'Every project on the team\'s code folder. A run holds its project until it ends.', null,
      rows.length ? list : empty('folder-open', 'No projects yet', 'A project made on the team\'s code folder shows here by itself.')))

    // Apps: only loud when this brain differs from the team.
    const off = t.apps.filter(a => a.state !== 'same')
    if (off.length) {
      const list = $('ul', 'tm-apps')
      for (const a of off) {
        const li = $('li'); li.append($('strong', '', a.name), $('span', '', a.state === 'missing' ? `Not installed here. The team runs ${a.theirs}.` : a.state === 'local' ? 'From a folder on a teammate\'s Mac. Ask them for it.' : `Here ${a.here}, the team ${a.theirs}.`))
        list.append(li)
      }
      const can = off.filter(a => a.state !== 'local'), match = btn('primary', 'download-simple', 'Install the team\'s versions'), mine = btn('', 'upload-simple', 'Make mine the team\'s')
      match.onclick = () => { if (window.confirm(`Install ${can.map(a => `${a.name} ${a.theirs} from ${a.source}`).join(', ')}? An app's commands run on this Mac and its pages in your Studio. Install only from sources your team trusts.`)) ask(`apps ${t.name}`, match, 'Installing…') }
      mine.title = 'Writes this brain\'s app versions into the team\'s setup, for everyone to match.'
      mine.onclick = () => ask(`pin ${t.projects[0]?.name || ''}`, mine, 'Saving…')
      out.push(card('Apps', 'This brain runs other versions than the team. Agents may then work to different rules.', tagOf({ key: 'you', icon: 'warning-circle', label: 'Differs' }),
        pad(list, bar(can.length ? match : null, t.projects.length ? mine : null))))
    } else if (t.apps.length) out.push(card('Apps', `Same as the team: ${t.apps.map(a => `${a.name} ${a.theirs}`).join(', ')}.`, tagOf({ key: 'done', icon: 'check-circle', label: 'Same setup' })))

    // Activity: the team's last changes, newest first.
    const feed = $('ol', 'tm-feed')
    for (const c of t.log.slice(0, 15)) {
      const li = $('li'), words = $('div'); words.append($('strong', '', c.who === s.me ? 'You' : nameOf(c.who || 'Someone')), $('span', '', ' ' + sentence(c.what, titled)))
      li.append(avatar(c.who || '?'), words, $('span', 'dim', since(c.at, now))); feed.append(li)
    }
    out.push(card('Activity', 'What changed in the shared projects.', null, t.log.length ? feed : empty('clock-counter-clockwise', 'Nothing yet', 'Changes show here as you and your team work.')))
    return out
  }

  function page () {
    const body = live(({ s, last, waiting }) => {
      const out = []
      if (waiting) out.push(note('', 'circle-notch', 'A request is waiting for the helper on this Mac.'))
      if (last && last.exit && Date.now() / 1000 - last.at < 600) {
        const r = $('div', 'tm-result'), h = $('div', 'tm-result-head'); h.append(icon('warning-circle'), $('strong', '', `${last.verb} did not go through`), $('span', 'dim', since(last.at)))
        r.append(h, $('pre', '', last.said)); out.push(r)
      }
      if (!s.teams.length) {
        const hero = $('div', 'tm-hero'), steps = $('ol')
        for (const [h, p] of [['Share', 'One of you shares a project. Everything on its code folder goes with it.'], ['Join', 'The others join with the repository\'s address and their own checkout of the code.'], ['Work', 'Everyone runs agents on their own Mac. Briefs, results and status stay in sync, and a run holds its project so no two collide.']]) {
          const li = $('li'); li.append($('strong', '', h), $('span', '', p)); steps.append(li)
        }
        hero.append($('h2', '', 'Work on the same projects, each on your own Mac'), steps); out.push(hero)
        const two = $('div', 'tm-two'); two.append(shareForm(s), joinForm()); out.push(two)
        return out
      }
      for (const t of s.teams) out.push(...teamCards(t, s))
      const more = $('details', 'tm-more'), two = $('div', 'tm-two'); two.append(shareForm(s), joinForm())
      more.append($('summary', '', 'Start or join another team'), two); out.push(more)
      return out
    })
    return frame([['Team', '', 'users-three']], [], head('Team', 'Projects you share with other people\'s brains: in sync through your team\'s repository, one run per project at a time.'), watchingNote(), body)
  }

  k.route('team', () => page(), () => 'team')
  k.nav({ label: 'Team', items: () => [{ href: '#/team', label: known.teams.length === 1 ? known.teams[0].name : 'Team', icon: 'users-three', key: 'team', n: attention(known) }] })

  // On another app's page for a code folder (the Frappe app page): who else is on it.
  k.provide?.('workspace-tasks', async ({ path }) => {
    const { s } = await load(), t = s.teams.find(x => x.dir === path)
    if (!t) return null
    const busy = t.projects.filter(p => p.holder), line = $('div', 'tm-panel')
    line.append(tagOf(syncState(t)), $('span', '', busy.length ? busy.map(p => `${p.holder === s.me ? 'You' : nameOf(p.holder)} on ${titled(p.name)}`).join(' · ') : 'Nobody is running a task right now'), link('#/team', 'btn quiet', 'Open the team'))
    return card(`Shared with the team ${t.name}`, `${people(t, s.me).length} people`, null, pad(line))
  })
}
