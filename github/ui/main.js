/* GitHub in the Studio: every linked task's repository at a glance, and one task's git —
   what is uncommitted, its branches, its commits, and the buttons to commit, push and pull.
   The Studio loads this module and calls its default export with its kit
   (system/skills/app-format/SKILL.md).

   The cockpit cannot run git, so everything shown is what `brain watch` wrote into the
   project's memory (cli.sh): github.json (the task's status), github-repo.txt (branches,
   commits, uncommitted files) and github-last.txt (what the last button did). A button
   stages `.github-request`; github_watch answers it on the Mac with its own git login.

   The parsing at the top is pure, so test/ui.test.mjs runs it in node. */

const US = '\x1f'

/** github-repo.txt: one record a line, fields split by the unit separator. */
export function parseRepo (text) {
  const r = { current: '', remote: 'origin', task: '', refs: [], commits: [], files: [] }
  for (const line of String(text || '').split('\n')) {
    const f = line.split(US)
    if (f[0] === 'H' && ['current', 'remote', 'task'].includes(f[1])) r[f[1]] = f[2] || ''
    else if (f[0] === 'B') r.refs.push({ ref: f[1], sha: f[2], at: +f[3] || 0, subject: f.slice(4).join(' ') })
    else if (f[0] === 'C') r.commits.push({ sha: f[1], parents: f[2] ? f[2].split(' ') : [], author: f[3] || '', at: +f[4] || 0, subject: f.slice(5).join(' ') })
    else if (f[0] === 'F') r.files.push({ xy: f[1] || '', path: f.slice(2).join(' ') })
  }
  r.by = new Map(r.commits.map(c => [c.sha, c]))
  return r
}

/** Every commit a commit can reach, itself included, as far as the file goes back. */
export function reach (repo, sha) {
  const seen = new Set(), todo = [sha]
  while (todo.length) {
    const s = todo.pop()
    if (!s || seen.has(s) || !repo.by.has(s)) continue
    seen.add(s); todo.push(...repo.by.get(s).parents)
  }
  return seen
}
const minus = (a, b) => [...a].filter(s => !b.has(s)).length

/** Local and remote branches joined by name, each measured against the base and against
 *  its own copy on the remote: { name, local, remote, tip, ahead, behind, toPush, toPull, sync }.
 *  ahead/behind are null when the base is nowhere in this repo. */
export function branches (repo, base) {
  const pre = `refs/remotes/${repo.remote}/`, map = new Map()
  const at = n => map.get(n) || map.set(n, { name: n, local: null, remote: null }).get(n)
  for (const b of repo.refs) {
    if (b.ref.startsWith('refs/heads/')) at(b.ref.slice(11)).local = b
    else if (b.ref.startsWith(pre) && b.ref !== pre + 'HEAD') at(b.ref.slice(pre.length)).remote = b
  }
  const bb = map.get(base), inBase = bb ? reach(repo, (bb.remote || bb.local).sha) : null
  const rank = b => b.name === repo.task ? 0 : b.name === repo.current ? 1 : b.name === base ? 2 : 3
  return [...map.values()].map(b => {
    const tip = b.local || b.remote, mine = reach(repo, tip.sha)
    const toPush = b.local && b.remote ? minus(mine, reach(repo, b.remote.sha)) : 0
    const toPull = b.local && b.remote ? minus(reach(repo, b.remote.sha), mine) : 0
    return {
      ...b, tip, toPush, toPull,
      ahead: inBase ? minus(mine, inBase) : null, behind: inBase ? minus(inBase, mine) : null,
      sync: !b.remote ? 'local' : !b.local ? 'remote' : toPush && toPull ? 'diverged' : toPush ? 'push' : toPull ? 'pull' : 'synced'
    }
  }).sort((a, b) => rank(a) - rank(b) || b.tip.at - a.tip.at)
}

/** One branch's commits, newest first: each with `pushed` (some branch on the remote has
 *  it), `inBase` (the base has it) and `heads` (the branches that end on it). */
export function commitsOf (repo, name, base) {
  const all = branches(repo, base), b = all.find(x => x.name === name)
  if (!b) return []
  const mine = reach(repo, b.tip.sha), pushed = new Set(), bb = all.find(x => x.name === base)
  for (const x of all) if (x.remote) for (const s of reach(repo, x.remote.sha)) pushed.add(s)
  const inBase = bb ? reach(repo, (bb.remote || bb.local).sha) : new Set()
  const heads = new Map()
  for (const x of all) for (const [ref, label] of [[x.local, x.name], [x.remote, `${repo.remote}/${x.name}`]]) {
    if (ref) heads.set(ref.sha, [...(heads.get(ref.sha) || []), label])
  }
  return repo.commits.filter(c => mine.has(c.sha)).map(c => ({ ...c, pushed: pushed.has(c.sha), inBase: inBase.has(c.sha), heads: heads.get(c.sha) || [] }))
}

/** `feat(scope): subject` apart, for the type chip; a plain subject has no type. */
export function subjectParts (s) {
  const m = String(s || '').match(/^([a-z]+)(?:\(([^)]+)\))?(!)?:\s+(.*)$/)
  return m ? { type: m[1], scope: m[2] || '', text: m[4] } : { type: '', scope: '', text: String(s || '') }
}

/** What `git status --porcelain` calls a file, in a word. */
export const fileState = xy => xy === '??' ? 'New' : xy.includes('D') ? 'Deleted' : xy.includes('R') ? 'Renamed' : xy.includes('A') ? 'Added' : xy.includes('U') ? 'Conflict' : 'Changed'

/** github-last.txt: "<verbs> <exit> <unix-time>", then what was said. */
export function lastResult (text) {
  const [first, ...rest] = String(text || '').split('\n')
  const m = first.match(/^([a-z ]+) (\d+) (\d+)$/)
  return m ? { verbs: m[1].trim().split(/\s+/), exit: +m[2], at: +m[3] * 1000, said: rest.join('\n').trim() } : null
}

/** Where a task's work is, as a Studio tag: the furthest step reached. */
export function gitState (g) {
  if (!g) return { key: '', icon: 'clock', label: 'Not checked yet' }
  if (!g.git) return { key: '', icon: 'minus-circle', label: 'No git repository' }
  const pr = g.pr, n = (c, w) => `${c} ${w}${c === 1 ? '' : 's'}`
  if (pr?.state === 'MERGED') return { key: 'done', icon: 'git-merge', label: `Merged into ${pr.baseRefName}` }
  if (g.uncommitted) return { key: 'you', icon: 'pencil-simple', label: `${n(g.uncommitted, 'file')} not committed` }
  if (pr?.state === 'CLOSED') return { key: 'stuck', icon: 'x-circle', label: `Pull request #${pr.number} closed` }
  if (!g.own_branch) return { key: 'stuck', icon: 'warning-circle', label: `On ${g.branch || 'no branch'}, which nobody commits to` }
  if (g.base_found === false) return { key: 'stuck', icon: 'warning-circle', label: `Base branch ${g.base} is missing` }
  if (g.pushed && g.unpushed) return { key: 'you', icon: 'upload-simple', label: `${n(g.unpushed, 'commit')} to push` }
  if (pr?.state === 'OPEN') return { key: 'done', icon: 'git-pull-request', label: `${pr.isDraft ? 'Draft pull request' : 'Pull request'} #${pr.number}` }
  if (g.pushed) return { key: 'done', icon: 'cloud-check', label: 'Pushed' }
  return g.commits ? { key: 'you', icon: 'git-commit', label: `${n(g.commits, 'commit')}, not pushed` } : { key: '', icon: 'circle', label: 'No commits yet' }
}

/** What each button may do now: { label } to offer it, { why } to say why not.
 *  The host checks all of it again (cli.sh, github_do); this only keeps a button honest. */
export function actions (g, repo) {
  if (!g?.git) return { commit: { why: '' }, push: { why: '' }, pull: { why: '' } }
  const here = !repo.current || repo.current === g.branch
  const away = `The checkout is on ${repo.current}, not this task's ${g.branch}.`
  const commit = !repo.files.length ? { why: 'Nothing is uncommitted.' }
    : !here ? { why: `${away} What is uncommitted there belongs to that branch.` }
    : !g.own_branch ? { why: `${g.branch} is a branch nobody commits to directly.` } : { label: 'Commit' }
  const open = g.pr?.state === 'OPEN'
  const push = !g.own_branch ? { why: `${g.branch || 'No branch'} is not a task's own branch, so there is nothing to push from here.` }
    : g.base_found === false ? { why: `The base branch ${g.base} does not exist in this repository, so nothing can be measured against it or opened into it.` }
    : g.pr?.state === 'MERGED' ? { why: 'Merged. Nothing left to push.' }
    : !g.commits ? { why: `No commits beyond ${g.base} yet.` }
    : g.pushed && !g.unpushed && (open || g.delivery !== 'pr') ? { why: 'Everything committed is on GitHub.' }
    : !here ? { why: `${away} Switch back to it to push.` }
    : { label: g.delivery === 'pr' && !open ? 'Push and open pull request' : 'Push', after: repo.files.length ? 'commit' : '' }
  return { commit, push, pull: { label: 'Pull' } }
}

/** Seconds since 1970 as "5 min ago", "3 h ago", "2 days ago", then a date. */
export function since (unix, now = Date.now()) {
  const s = Math.max(0, Math.round(now / 1000 - unix))
  if (s < 90) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86400) return `${Math.round(s / 3600)} h ago`
  if (s < 86400 * 14) return `${Math.round(s / 86400)} days ago`
  return new Date(unix * 1000).toLocaleDateString()
}

export default function github (k) {
  if (!document.querySelector('link[data-github-style]')) {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/apps/github/style.css'; css.dataset.githubStyle = ''; document.head.append(css)
  }
  const { $, frame, head, card, pad, table, td, rowLink, empty, note, toast, link, btn, tagOf, watchingNote, icon, keep, titleOf } = k
  const FILES = ['github.json', 'github-repo.txt', 'github-last.txt', '.github-request', '.github-request.taken']
  const json = t => { try { return JSON.parse(t || 'null') } catch { return null } }
  const ext = (href, cls, ...kids) => { const a = link(href, cls, ...kids); a.target = '_blank'; a.rel = 'noopener'; return a }

  // A project the cockpit will not let this app read is not linked to it: asked once.
  const unlinked = new Set()
  const load = name => unlinked.has(name) ? Promise.resolve(null) : k.read(name, FILES, 'memory').then(f => ({
    g: json(f['github.json']?.content), repo: parseRepo(f['github-repo.txt']?.content),
    last: lastResult(f['github-last.txt']?.content), waiting: !!(f['.github-request'] || f['.github-request.taken'])
  })).catch(e => { if (e.status === 404) unlinked.add(name); return null })

  /* What was last drawn is drawn again at once, so a live refresh never blinks; the page
     asks again every 15 seconds while it is open, and never redraws under typed text. */
  const cache = new Map(), drafts = new Map() // a commit message survives a redraw and a refused commit
  function live (key, get, draw) {
    const box = $('div', 'gh-live')
    const show = d => box.replaceChildren(...[draw(d)].flat().filter(Boolean))
    const run = () => get().then(d => {
      const j = JSON.stringify(d, (_, v) => v instanceof Map ? undefined : v)
      if (cache.get(key)?.j === j && box.childNodes.length && !box.querySelector('.skel')) return
      cache.set(key, { j, d })
      if (!box.querySelector('[data-keep]')) show(d)
    }).catch(e => box.replaceChildren(note('err', 'warning-circle', e.message)))
    if (cache.has(key)) show(cache.get(key).d); else box.append($('div', 'skel'))
    run()
    const t = setInterval(() => box.isConnected ? run() : clearInterval(t), 15000)
    return box
  }

  const chip = (cls, text, ico) => { const c = $('span', `gh-chip ${cls}`); if (ico) c.append(icon(ico)); c.append(text); return c }
  const hrefOf = (name, branch) => `#/github/${encodeURIComponent(name)}${branch ? '/' + encodeURIComponent(branch) : ''}`
  const prLink = pr => ext(pr.url, '', `#${pr.number} · ${pr.state === 'MERGED' ? 'merged' : pr.isDraft ? 'draft' : pr.state.toLowerCase()}`)

  /* ---------- every linked task, by repository ---------- */
  function overview () {
    const all = () => Promise.all(k.state.projects.map(p => load(p.name).then(d => d && { name: p.name, title: titleOf(p), hostDir: p.hostDir, ...d })))
      .then(list => list.filter(Boolean).map(({ repo, ...rest }) => ({ ...rest, current: repo.current, files: repo.files.length })))
    const body = live('overview', all, list => {
      if (!list.length) {
        return card('Repositories', '', null, empty('github-logo', 'No linked projects yet',
          'A project shows here once it is linked to the GitHub app: INTEGRATIONS=github in its project.env, which a playbook can set for all of its projects (the Frappe playbooks do).'))
      }
      const groups = new Map()
      for (const x of list) { const key = x.g?.repo || x.hostDir || x.name; groups.set(key, [...(groups.get(key) || []), x]) }
      return [...groups.entries()].map(([key, items]) => {
        const first = items[0], rows = items.map(x => {
          const r = $('tr'), g = x.g; rowLink(r, hrefOf(x.name))
          r.append(td('', link(hrefOf(x.name), 't', x.title)), td('hide-sm', g?.branch ? $('code', 'gh-branch', g.branch) : $('span', 'dim', '—')),
            td('', tagOf(gitState(g))), td('dim num hide-sm', g?.git ? `${g.commits} beyond ${g.base}` : ''),
            td('hide-sm', g?.pr ? prLink(g.pr) : $('span', 'dim', '—')))
          return r
        })
        return card(first.g?.repo || 'Local repository', [first.hostDir, first.current && `checked out: ${first.current}`].filter(Boolean).join(' · '), first.g?.repo ? ext(`https://github.com/${first.g.repo}`, 'btn', icon('arrow-square-out'), $('span', '', 'Open on GitHub')) : null,
          table([['Task', ''], ['Branch', 'hide-sm'], ['State', ''], ['Commits', 'hide-sm'], ['Pull request', 'hide-sm']], rows, ''))
      })
    })
    return frame([['GitHub', '', 'github-logo']], [],
      head('GitHub', 'Where every task\'s work is in git: its branch, what is committed, what is pushed, and its pull request. Open a task to commit, push and pull.'),
      watchingNote(), body)
  }

  /* ---------- one task ---------- */
  function detail (name, picked) {
    const p = k.state.projects.find(x => x.name === name)
    const crumbs = [['GitHub', '#/github', 'github-logo'], [p ? titleOf(p) : name, '']]
    if (!p) return frame(crumbs, [], card('Not found', '', null, empty('github-logo', 'No such project', `There is no project called ${name}.`)))

    /** Stage verbs for the host, wait for its answer, then draw again. */
    async function ask (verbs, message, button, busy) {
      button.closest('.gh-live')?.querySelectorAll('button').forEach(b => { b.disabled = true })
      button.lastChild.textContent = busy
      try {
        const before = (await load(name))?.last?.at || 0
        const r = await k.request(name, '.github-request', { content: `${verbs}\n${message || ''}\n` })
        if (!r.watching) toast('Saved. It runs as soon as the helper runs on this Mac.')
        else {
          for (let i = 0; i < 180; i++) {
            await new Promise(ok => setTimeout(ok, 1000))
            const d = await load(name)
            if (d && !d.waiting && (d.last?.at || 0) !== before) break
          }
        }
        if (verbs.startsWith('commit') && (await load(name))?.last?.exit === 0) drafts.delete(name)
      } catch (e) { toast(e.message) }
      button.closest('.gh-live')?.querySelectorAll('[data-keep]').forEach(el => { delete el.dataset.keep })
      cache.delete(`task:${name}`)
      k.render()
    }

    const body = live(`task:${name}`, () => load(name), d => {
      if (!d) return card('Not linked', '', null, empty('github-logo', 'Not linked to GitHub', 'This project is not linked to the GitHub app. Add INTEGRATIONS=github to its project.env to see it here.'))
      const { g, repo, last, waiting } = d
      if (!g) return note('', 'clock', 'Not checked yet. The GitHub app looks at every project within a minute while brain watch runs.')
      if (!g.git) return note('', 'minus-circle', `${p.hostDir || 'Its code folder'} is not a git repository yet. The phase that writes the code makes it.`)
      const act = actions(g, repo), all = branches(repo, g.base)
      const shown = all.find(b => b.name === picked) ? picked : (all.find(b => b.name === g.branch) ? g.branch : repo.current || all[0]?.name || '')

      // What needs saying before anything is pressed.
      const warns = []
      if (g.base_found === false) warns.push(note('warn', 'warning-circle', `The base branch ${g.base} does not exist in this repository, here or on GitHub. Commits cannot be counted against it and a pull request has nowhere to go. Create ${g.base} on GitHub, or name another base in Admin → Apps → GitHub or under "## Git" in this project's brief.`))
      if (repo.current && repo.current !== g.branch) warns.push(note('', 'git-branch', `The checkout is on ${repo.current}. This task's branch is ${g.branch}; its next phase switches back by itself.`))
      if (waiting) warns.push(note('', 'circle-notch', 'A request is waiting for the helper on this Mac.'))

      // Sync: push and pull, and what the last button did.
      const bar = $('div', 'bar gh-actions')
      if (act.push.label) {
        const b = btn(act.push.after ? '' : 'primary', 'upload-simple', act.push.label)
        if (act.push.after) { b.disabled = true; b.title = 'Commit what is uncommitted first.' } else b.onclick = () => ask('push', '', b, 'Pushing…')
        bar.append(b)
      }
      const pull = btn('', 'download-simple', 'Pull'); pull.title = 'Fetch from GitHub and fast-forward this branch and the base. Never merges.'
      pull.onclick = () => ask('pull', '', pull, 'Pulling…')
      const again = btn('quiet', 'arrows-clockwise', 'Refresh'); again.onclick = () => ask('refresh', '', again, 'Checking…')
      bar.append(pull, again)
      const whys = [act.push.why, act.push.after ? 'Commit what is uncommitted, then push.' : ''].filter(Boolean).map(w => $('p', 'dim gh-why', w))
      let result = null
      if (last && last.verbs.join() !== 'refresh') {
        const what = last.verbs.join(' and '), when = since(last.at / 1000)
        result = $('div', `gh-result ${last.exit ? 'bad' : 'ok'}`)
        const h = $('div', 'gh-result-head'); h.append(icon(last.exit ? 'warning-circle' : 'check-circle'), $('strong', '', last.exit ? `${what} did not go through` : `${what}: done`), $('span', 'dim', when))
        result.append(h); if (last.said) result.append($('pre', '', last.said.replace(/^(▸ |brain: )/gm, '')))
      }
      const info = $('div', 'gh-facts')
      const fact = (label, ...value) => { const f = $('div', 'gh-fact'); const v = $('div'); v.append(...value); f.append($('span', 'dim', label), v); info.append(f) }
      fact('Branch', $('code', 'gh-branch', g.branch || '(none)'))
      fact('Into', $('code', 'gh-branch', g.pr?.baseRefName || g.base))
      fact('Commits', `${g.commits} beyond ${g.base}`)
      fact('On GitHub', g.pushed ? (g.unpushed ? `Yes, ${g.unpushed} newer not yet` : 'Yes') : 'Not pushed')
      fact('Pull request', g.pr ? prLink(g.pr) : $('span', 'dim', 'None'))
      const checked = `Checked ${since(Date.parse(g.checked_at) / 1000)}. Publishing runs on this Mac with your own GitHub login${g.delivery === 'local' ? '; delivery is set to local, so only this button pushes' : ''}.`
      const sync = card('Status', checked, tagOf(gitState(g)), pad(info, bar, ...whys, result))

      // The working tree: what is uncommitted, and the commit form.
      let tree
      if (!repo.files.length) tree = card('Uncommitted changes', 'Nothing. Everything in the checkout is committed.', null)
      else {
        const list = $('ul', 'gh-files')
        for (const f of repo.files) { const li = $('li'), s = fileState(f.xy); li.append(chip(s.toLowerCase(), s), $('code', '', f.path)); list.append(li) }
        const kids = [list]
        if (act.commit.label) {
          const msg = keep($('textarea', 'gh-message')); msg.rows = 3; msg.placeholder = 'Commit message: a short subject line, then details if needed'
          msg.setAttribute('aria-label', 'Commit message'); msg.value = drafts.get(name) || ''
          msg.addEventListener('input', () => drafts.set(name, msg.value))
          const only = btn('primary', 'git-commit', 'Commit'), both = btn('', 'upload-simple', 'Commit and push'), fbar = $('div', 'bar')
          const go = (verbs, b, busy) => { if (!msg.value.trim()) { toast('Write a commit message first.'); msg.focus(); return } ask(verbs, msg.value.trim(), b, busy) }
          only.onclick = () => go('commit', only, 'Committing…'); both.onclick = () => go('commit push', both, 'Committing…')
          if (act.push.why && !/^(No commits|Everything)/.test(act.push.why)) { both.disabled = true; both.title = act.push.why }
          fbar.append(only, both, $('span', 'dim', `All ${repo.files.length} file${repo.files.length === 1 ? '' : 's'} above go into the commit.`))
          kids.push(msg, fbar)
        } else kids.push($('p', 'dim gh-why', act.commit.why))
        tree = card('Uncommitted changes', `${repo.files.length} file${repo.files.length === 1 ? '' : 's'} on ${repo.current || 'a detached checkout'}.`, null, pad(...kids))
      }

      // Branches: local and on the remote, measured against the base.
      const syncTag = b => ({
        local: chip('you', 'Only on this Mac', 'desktop'), remote: chip('', 'Only on GitHub', 'cloud'),
        synced: chip('done', 'Pushed', 'cloud-check'), push: chip('you', `${b.toPush} to push`, 'upload-simple'),
        pull: chip('', `${b.toPull} to pull`, 'download-simple'), diverged: chip('bad', `${b.toPush} to push, ${b.toPull} to pull`, 'arrows-split')
      })[b.sync]
      const rows = all.map(b => {
        const r = $('tr', b.name === shown ? 'gh-on' : ''), nameCell = $('div', 'gh-bname')
        rowLink(r, hrefOf(name, b.name))
        nameCell.append(icon('git-branch'), $('code', 'gh-branch', b.name))
        if (b.name === g.branch) nameCell.append(chip('task', 'This task'))
        if (b.name === repo.current) nameCell.append(chip('', 'Checked out'))
        if (b.name === g.base) nameCell.append(chip('', 'Base'))
        const lastC = $('div', 'gh-last'); lastC.append($('span', '', subjectParts(b.tip.subject).text || b.tip.subject), $('span', 'dim', since(b.tip.at)))
        const vs = b.name === g.base || b.ahead === null ? $('span', 'dim', '—') : $('span', 'num', `${b.ahead} ahead${b.behind ? ` · ${b.behind} behind` : ''}`)
        r.append(td('', nameCell), td('hide-sm', lastC), td('hide-sm', vs), td('', syncTag(b)))
        return r
      })
      const branchCard = card('Branches', `${all.length} in this repository. Pick one to see its commits.`, null,
        table([['Branch', ''], ['Last commit', 'hide-sm'], [`Against ${g.base}`, 'hide-sm'], ['GitHub', '']], rows, 'No branches yet.'))

      // Commits of the picked branch, as a timeline; what the base already has is folded.
      const commits = commitsOf(repo, shown, g.base), own = shown === g.base ? commits : commits.filter(c => !c.inBase), rest = shown === g.base ? [] : commits.filter(c => c.inBase)
      const row = c => {
        const li = $('li', `gh-commit ${c.pushed ? 'pushed' : 'local'}`), s = subjectParts(c.subject), main = $('div', 'gh-c-main'), title = $('div', 'gh-c-title'), meta = $('div', 'gh-c-meta dim')
        if (s.type) title.append(chip(`type ${s.type}`, s.scope ? `${s.type} · ${s.scope}` : s.type))
        title.append($('span', '', s.text))
        const sha = c.pushed && g.repo ? ext(`https://github.com/${g.repo}/commit/${c.sha}`, 'gh-sha', c.sha.slice(0, 7)) : $('code', 'gh-sha', c.sha.slice(0, 7))
        meta.append(sha, $('span', '', c.author), $('span', '', since(c.at)))
        if (!c.pushed) meta.append(chip('you', 'Not pushed', 'upload-simple'))
        for (const h of c.heads) meta.append(chip(h.startsWith(repo.remote + '/') ? '' : 'task', h, h.startsWith(repo.remote + '/') ? 'cloud' : 'git-branch'))
        main.append(title, meta); li.append($('span', 'gh-dot'), main)
        return li
      }
      const timeline = $('ol', 'gh-timeline'); timeline.append(...own.map(row))
      const kids = [own.length ? timeline : $('p', 'dim gh-why', shown === g.base ? 'No commits.' : `Nothing on ${shown} beyond ${g.base}.`)]
      if (rest.length) {
        const fold = $('details', 'fold gh-older'), older = $('ol', 'gh-timeline'); older.append(...rest.slice(0, 100).map(row))
        fold.append($('summary', '', `Already in ${g.base}: ${rest.length}${repo.commits.length >= 500 ? '+' : ''} earlier commit${rest.length === 1 ? '' : 's'}`), older)
        kids.push(fold)
      }
      const unpushed = own.filter(c => !c.pushed).length
      const commitCard = card(`Commits on ${shown || 'no branch'}`,
        shown === g.base ? `${own.length} shown, newest first.` : `${own.length} beyond ${g.base}${unpushed ? `, ${unpushed} not pushed` : own.length ? ', all on GitHub' : ''}. Newest first.`,
        g.repo && all.find(b => b.name === shown)?.remote ? ext(`https://github.com/${g.repo}/tree/${shown}`, 'btn', icon('arrow-square-out'), $('span', '', 'Open on GitHub')) : null, pad(...kids))

      return [...warns, sync, tree, branchCard, commitCard]
    })
    return frame(crumbs, [link(`#/a/${encodeURIComponent(name)}`, 'btn', icon('arrow-right'), $('span', '', 'Open project'))],
      head(titleOf(p), p.hostDir || ''), watchingNote(), body)
  }

  k.route('github', (name, branch) => name ? detail(name, branch) : overview(), () => 'github')
  k.nav({ label: 'GitHub', items: () => [{ href: '#/github', label: 'Repositories', icon: 'github-logo', key: 'github' }] })
}
