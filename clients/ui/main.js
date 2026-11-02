/* Clients in the Studio: the list, one client's settings and projects, and a sidebar group.
   The Studio loads this module and calls its default export with its kit
   (system/skills/app-format/SKILL.md). A client's settings are the inputs any playbook asks
   once per client, read and saved through the cockpit's /api/client-inputs, which answers
   only while this app is installed. */

export default function clients (k) {
  const { $, frame, head, card, pad, table, td, rowLink, note, keep, link, btn, tagOf, toast, api, upload, inputsForm, projectTable, sorted, status, titleOf, clientName, newButton } = k
  const toSlug = s => String(s || '').trim().toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
  const S = () => k.state

  function clientsView () {
    const add = $('div', 'add'), input = $('input'), b = btn('primary', 'plus', 'Add client')
    input.type = 'text'; input.placeholder = 'Client name'; input.setAttribute('aria-label', 'Client name')
    b.onclick = () => { const s = toSlug(input.value); if (s) location.hash = `#/client/${encodeURIComponent(s)}` }
    input.onkeydown = e => { if (e.key === 'Enter') b.click() }
    add.append(input, b)
    const rows = S().clients.map((cl, i) => {
      const ps = S().projects.filter(p => p.client === cl.slug), you = ps.filter(p => status(p).key === 'you').length
      const latest = ps.slice().sort((a, b) => String(b.created).localeCompare(String(a.created)))[0]
      const r = $('tr'), go = `#/client/${encodeURIComponent(cl.slug)}`
      rowLink(r, go)
      r.append(td('idx', String(i + 1)), td('', link(go, 't', clientName(cl.slug))), td('dim num', String(ps.length)),
        td('', you ? tagOf({ key: 'you', label: `${you} waiting`, icon: 'hand-pointing' }) : $('span', 'dim', 'None')), td('dim hide-sm', latest ? titleOf(latest) : ''))
      return r
    })
    return frame([['Clients', '', 'users-three']], [add],
      head('Clients', 'What every project for a client reuses: what they handed over once, like their website, their voice and their brand documents.'),
      card('All clients', '', null, table([['#', 'idx'], ['Client', ''], ['Projects', ''], ['Waiting for you', ''], ['Latest', 'hide-sm']], rows,
        'No clients yet. Add one here, or name one when you start a project.')),
      archivedCard())
  }

  /* Archived clients: memory/archive/clients/<name>/, back with Restore or gone with Delete.
     The same client archived twice is listed twice; the newer folder name carries its date. */
  function archivedCard () {
    const arch = S().archivedClients || []
    if (!arch.length) return null
    const rows = arch.map(a => {
      const r = $('tr'), msg = $('span', 'tag'), acts = $('div', 'bar')
      const restore = btn('quiet', 'arrow-counter-clockwise', 'Restore')
      restore.onclick = () => act(restore, msg, () => api('/api/client-restore', { method: 'POST', body: { archived: a.name } }),
        () => { toast(`Restored ${clientName(a.slug)}`); location.hash = `#/client/${encodeURIComponent(a.slug)}` })
      acts.append(restore, forGood(a.slug, { archived: a.name }, msg))
      r.append(td('', clientName(a.slug)), td('', acts, msg))
      return r
    })
    return card('Archived', 'Out of the way and out of every new project. Restore one to use it again.', null,
      table([['Client', ''], ['', '']], rows, ''))
  }

  /* One client's settings: every client input any playbook asks for, merged by name, and
     saved back through each playbook that asks it. Either way they are the same profile sections. */
  function clientView (slug) {
    const known = S().clients.some(c => c.slug === slug)
    const form = keep($('div', 'form')), fieldsBox = $('div'), side = $('div')
    fieldsBox.append($('div', 'skel'), $('div', 'skel'), $('div', 'skel'))
    const save = btn('primary', 'check', 'Save'), msg = $('div', 'tag')
    const summary = card(known ? 'Save changes' : 'New client', known ? 'Changes apply to the next project and every step after it.' : 'Save to keep these for every project.', null, pad(save, msg))
    summary.classList.add('side-card'); side.append(summary)
    if (known) side.append(removeCard(slug))
    const pbs = S().playbooks.filter(p => p.inputs.some(i => i.per === 'client'))
    let f = null; const owner = {}
    Promise.all(pbs.map(p => api(`/api/client-inputs?client=${encodeURIComponent(slug)}&playbook=${encodeURIComponent(p.name)}`).then(r => [p.name, r]))).then(all => {
      const inputs = []
      for (const [pb, r] of all) for (const i of r.inputs) if (!owner[i.name]) { owner[i.name] = pb; inputs.push(i) }
      fieldsBox.textContent = ''
      if (!inputs.length) { fieldsBox.append($('p', 'sub', 'No playbook asks anything per client.')); save.hidden = true; return }
      f = inputsForm(inputs, Object.fromEntries(inputs.map(i => [i.name, i.value])))
      fieldsBox.append(f.el)
    }).catch(e => { fieldsBox.textContent = ''; fieldsBox.append(note('err', 'warning-circle', e.message)) })
    save.onclick = async () => {
      if (!f) return
      const missing = f.check().replace(/ is required$/, '')
      msg.className = 'tag'; save.disabled = true; msg.textContent = 'Saving…'
      try {
        const values = f.values()
        for (const pb of new Set(Object.values(owner))) await api('/api/client-inputs', { method: 'POST', body: { client: slug, playbook: pb, values } })
        for (const [input, picked] of Object.entries(f.files())) for (const file of picked) { msg.textContent = `Uploading ${file.name}…`; await upload(file, { client: slug, playbook: owner[input], input }) }
        delete form.dataset.keep
        toast(missing ? `Saved. Still missing: ${missing}` : 'Saved')
        await k.refresh(); k.render()
      } catch (e) { msg.className = 'tag err'; msg.textContent = e.message }
      save.disabled = false
    }
    const main = $('div'); main.append(card('Settings', 'Every project for this client reads these.', null, pad(fieldsBox)))
    const ps = sorted(S().projects.filter(p => p.client === slug))
    if (ps.length) main.append(card('Projects', `${ps.length} for ${clientName(slug)}.`, null, projectTable(ps, { client: false })))
    form.append(main, side)
    return frame([['Clients', '#/clients', 'users-three'], [clientName(slug)]], [newButton()], head(clientName(slug)), form)
  }

  /* Archive moves the client's folder to memory/archive/clients/; Delete removes it for good
     and asks for the client's name typed. The cockpit refuses both while one of the
     client's projects is unfinished, and says which. */
  function removeCard (slug) {
    const msg = $('div', 'tag'), archive = btn('', 'archive', 'Archive client')
    const gone = () => { location.hash = '#/clients' }
    archive.onclick = () => act(archive, msg, () => api('/api/client-archive', { method: 'POST', body: { client: slug } }),
      r => { toast(`Archived. Kept in ${r.path}`); gone() })
    const c = card('Archive or delete', 'Archiving keeps its profile, pages and documents in the memory archive, to restore any time. Deleting removes them for good. Finished projects keep their record either way.', null,
      pad(archive, forGood(slug, { client: slug }, msg, gone), msg))
    c.classList.add('side-card')
    return c
  }

  /* Delete for good: the first click asks for the name, which the cockpit checks again. */
  function forGood (slug, body, msg, after = () => {}) {
    const box = $('div'), del = btn('quiet', 'trash', 'Delete for good')
    del.onclick = () => {
      const row = $('div', 'add'), input = $('input'), go = btn('', 'trash', 'Delete')
      input.type = 'text'; input.placeholder = `type ${slug}`; input.setAttribute('aria-label', `type ${slug} to delete it for good`)
      go.onclick = () => act(go, msg, () => api('/api/client', { method: 'DELETE', body: { ...body, confirm: input.value.trim() } }),
        () => { toast(`Deleted ${clientName(slug)}`); after() })
      input.onkeydown = e => { if (e.key === 'Enter') go.click() }
      box.replaceChildren(row); row.append(input, go); input.focus()
    }
    box.append(del)
    return box
  }

  async function act (b, msg, call, done) {
    b.disabled = true; msg.className = 'tag'; msg.textContent = ''
    try { const r = await call(); done(r); await k.refresh(); k.render() } catch (e) { msg.className = 'tag err'; msg.textContent = e.message; b.disabled = false }
  }

  k.route('clients', () => clientsView(), () => 'clients')
  k.route('client', slug => clientView(slug))
  k.nav({
    label: 'Clients',
    items: () => [
      { href: '#/clients', label: 'All clients', icon: 'users-three', key: 'clients', n: S().clients.length },
      ...S().clients.slice(0, 8).map(c => ({ href: `#/client/${encodeURIComponent(c.slug)}`, label: clientName(c.slug), icon: 'buildings', key: `client:${c.slug}`, n: S().projects.filter(p => p.client === c.slug && status(p).key === 'you').length }))
    ]
  })
}
