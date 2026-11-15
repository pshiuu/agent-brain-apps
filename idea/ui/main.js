/* Ideas in the Studio: write one down in a line, talk about it, see what the agent has
   found, and end it — as a real project, in the archive, or deleted. The Studio loads this
   module and calls its default export with its kit (system/skills/app-format/SKILL.md).
   It reads an idea's memory through kit.read and stages `.idea-request` (open, or
   promote <playbook>), which `brain watch` hands to cli.sh (idea_watch). The end of an
   idea is the Studio's own endCard: archive, or delete with the choice of what stays.

   The parsing at the top is pure, so test/ui.test.mjs runs it in node. */

/** The name an idea gets: its first line's words, as the launcher's idea_new makes it. */
export const slugOf = text => String(text || '').split('\n')[0].toLowerCase()
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '')

/** An idea's title: the first line of its brief, `# <the idea>`. */
export const titleIn = brief => (String(brief || '').match(/^#\s+(.+)$/m) || [])[1]?.trim() || ''

export default function (k) {
  const { $, frame, head, card, pad, table, td, rowLink, empty, note, toast, link, btn, tagOf, watchingNote, human, ago, md } = k
  const ideas = () => (k.state.apps.find(a => a.name === k.app)?.projects || []).slice().sort((a, b) => String(b.created).localeCompare(String(a.created)) || a.name.localeCompare(b.name))
  const starting = () => (k.state.pending?.new || []).filter(n => n.playbook === 'idea')
  const stateOf = p => p.ending ? { key: 'queued', label: p.ending === 'archive' ? 'Being archived' : 'Being deleted', icon: 'clock' }
    : p.running ? { key: 'work', label: 'Being talked about', icon: 'circle-notch' }
    : p.request || p.launching ? { key: 'queued', label: 'Opening', icon: 'clock' }
      : { key: 'paused', label: 'Resting', icon: 'moon' }
  // Titles are in each idea's brief; read once per idea and kept until the page reloads.
  const titles = new Map()
  const fill = (el, promise) => { promise.then(x => { el.textContent = ''; el.append(...[].concat(x).filter(Boolean)) }).catch(e => { el.textContent = e.message }); return el }
  const mem = (p, paths) => k.read(p.name, paths, 'memory')
  const titleOf = p => titles.get(p.name) || human(p.name)
  const loadTitle = (p, el) => {
    if (titles.has(p.name)) return
    mem(p, ['brief.md']).then(f => { const t = titleIn(f['brief.md']?.content); if (t) { titles.set(p.name, t); el.textContent = t } }).catch(() => {})
  }
  const ask = async (p, content, said) => {
    try { await k.request(p.name, '.idea-request', { content }); toast(k.state.watching ? said : 'Saved. It happens as soon as the helper runs.'); await k.refresh(); k.render() }
    catch (e) { toast(e.message) }
  }

  function newCard () {
    const text = k.keep($('textarea')); text.rows = 3; text.placeholder = 'The idea, in a line or a few. Paste links too: the agent reads them first. A custom firmware for my synth. A tool that does X.'
    text.setAttribute('aria-label', 'The idea')
    const bar = $('div', 'bar'), talk = btn('primary', 'chat-circle-dots', 'Save and start talking'), save = btn('', 'floppy-disk', 'Just save')
    const go = open => async () => {
      const t = text.value.trim(), name = slugOf(t)
      if (!name) return toast('Write the idea down first.')
      talk.disabled = save.disabled = true
      try {
        await k.create(name, { 'text.md': t, ...(open ? { 'open.md': 'open' } : {}) })
        delete text.dataset.keep; text.value = ''
        toast(open ? 'Written down. A Terminal window opens on the Mac to talk about it.' : 'Written down.')
        await k.refresh(); k.render()
      } catch (e) { toast(e.message); talk.disabled = save.disabled = false }
    }
    talk.onclick = go(true); save.onclick = go(false)
    bar.append(talk, save)
    return card('A new idea', 'No brief and no plan needed. The agent asks, looks things up and keeps the note.', null, pad(text, bar))
  }

  function overview () {
    const list = ideas()
    const rows = list.map(p => {
      const r = $('tr'), go = `#/ideas/${encodeURIComponent(p.name)}`, a = link(go, 't', titleOf(p))
      rowLink(r, go); loadTitle(p, a)
      r.append(td('', a), td('', tagOf(stateOf(p))), td('dim hide-sm', ago(p.created)))
      return r
    })
    for (const n of starting()) {
      const r = $('tr'); r.style.cursor = 'default'
      r.append(td('', $('span', 't', human(n.slug)), n.error ? $('span', 'k', n.error) : ''), td('', tagOf({ key: 'queued', label: n.error ? 'Could not be saved' : 'Being written down', icon: n.error ? 'warning-circle' : 'clock' })), td('dim hide-sm', ''))
      rows.unshift(r)
    }
    return frame([['Ideas', '', 'lightbulb']], [],
      head('Ideas', 'Things worth thinking about before they are projects. Talk one through as often as you like; what the agent learns stays for the next one.'),
      watchingNote(), newCard(),
      rows.length ? card('Your ideas', `${list.length} in all.`, null, table([['Idea', ''], ['Status', ''], ['Written down', 'hide-sm']], rows, ''))
        : card('Your ideas', '', null, empty('lightbulb', 'Nothing written down yet', 'Start with one line above. It can be half a thought.')),
      k.archivedCard ? k.archivedCard(a => a.kind === 'idea') : null)
  }

  function ideaView (name) {
    const p = ideas().find(x => x.name === name)
    if (!p) {
      const moved = k.state.projects.find(x => x.name === name)
      return frame([['Ideas', '#/ideas', 'lightbulb'], [human(name)]], [], moved
        ? card('Now a project', '', null, empty('rocket-launch', 'This idea became a project', 'It is run by a playbook now, with what was found before in its sources.', link(`#/a/${encodeURIComponent(name)}`, 'btn primary', 'Open the project')))
        : card('Not found', '', null, empty('magnifying-glass', 'No such idea', `There is no idea called ${name}. It may have been archived or deleted.`, link('#/ideas', 'btn', 'All ideas'))))
    }
    const st = stateOf(p)
    const talk = btn('primary', 'chat-circle-dots', p.running ? 'Open in a Terminal window' : 'Talk about it')
    talk.disabled = !!(p.running || p.request || p.launching || p.ending)
    talk.onclick = () => { talk.disabled = true; ask(p, 'open\n', 'A Terminal window opens on the Mac.') }
    const h = head(titleOf(p), p.hostDir ? `Scratch folder: ${p.hostDir}` : '', tagOf(st), talk)
    loadTitle(p, h.querySelector('h1'))

    const body = $('div'); body.style.display = 'contents'
    fill(body, mem(p, ['idea.md', 'brief.md', 'sources/', 'idea-error.txt']).then(f => {
      const text = f['idea.md']?.content, out = []
      if (f['idea-error.txt']?.content) out.push(note('err', 'warning-circle', f['idea-error.txt'].content.trim()))
      out.push(card('The note', 'Kept by the agent: rewritten each session, so it is where the idea stands now.', null,
        pad(text ? md(text.replace(/^#\s+.*\n+/, '')) : $('p', 'dim', 'Nothing yet. The first session writes it.'))))
      const files = (f['sources/']?.entries || []).filter(e => !e.dir && !e.name.startsWith('.'))
      if (files.length) {
        const ul = $('ul'); ul.append(...files.map(e => $('li', '', e.name)))
        out.push(card('Sources', 'What it looked up and saved, so a claim can be checked after the site is gone.', null, pad(ul)))
      }
      return out
    }))

    // What outlives the idea: the wiki pages that cite it.
    const taught = (k.state.knowledge || []).filter(x => x.cites.includes(p.name))
    const taughtCard = taught.length ? (() => {
      const ul = $('ul'); ul.append(...taught.map(x => { const li = $('li'); li.append($('strong', '', human(x.name)), document.createTextNode(x.summary ? ` — ${x.summary}` : '')); return li }))
      return card('What it taught', 'Pages in the brain\'s knowledge that rest on this idea. The next idea or project on the same thing reads them.', null, pad(ul))
    })() : null

    // Only when it has earned one: most ideas never become a project.
    const pick = $('select', 'chip'); pick.setAttribute('aria-label', 'Playbook')
    for (const pb of k.state.playbooks) pick.append(Object.assign(document.createElement('option'), { value: pb.name, textContent: `${human(pb.name)}${pb.area ? ` · ${pb.area}` : ''}` }))
    const promote = btn('', 'rocket-launch', 'Make it a project'), bar = $('div', 'bar')
    promote.disabled = !k.state.playbooks.length || !!p.running
    promote.onclick = () => { promote.disabled = true; ask(p, `promote ${pick.value}\n`, 'It is a project in a moment.').then(() => { if (!ideas().some(x => x.name === p.name)) location.hash = `#/a/${encodeURIComponent(p.name)}` }) }
    bar.append(pick, promote)
    const promoteCard = card('Make it a project', 'When it needs a brief, reviews and a result someone signs off. It stays the same project: the note and the sources go along, a playbook runs it from here.', null,
      pad(k.state.playbooks.length ? bar : $('p', 'dim', 'No playbook is installed yet. Admin → Apps has them.')))

    return frame([['Ideas', '#/ideas', 'lightbulb'], [titleOf(p)]], [],
      h, watchingNote(), body, taughtCard, promoteCard, k.endCard ? k.endCard(p, '#/ideas', 'Deleting everything also removes its scratch folder, when this app made it.') : null)
  }

  k.route('ideas', name => name ? ideaView(name) : overview(), name => name ? `ideas:${name}` : 'ideas')
  k.nav({
    label: 'Ideas',
    items: () => [
      { href: '#/ideas', label: 'All ideas', icon: 'lightbulb', key: 'ideas', n: ideas().length },
      ...ideas().slice(0, 6).map(p => ({ href: `#/ideas/${encodeURIComponent(p.name)}`, label: titleOf(p), icon: 'lightbulb-filament', key: `ideas:${p.name}`, n: 0 }))
    ]
  })
}
