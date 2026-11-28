import { Fragment, useEffect, useState } from 'react'
import NewContactDrawer from './NewContactDrawer'
import './App.css'

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

function localDay(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

function displayDate(value) {
  if (!value) return '—'
  const date = new Date(value + 'T12:00:00')
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date)
}

function Icon({ name }) {
  const paths = {
    people: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2"/></>,
    clock: <><circle cx="12" cy="12" r="8.3"/><path d="M12 7v5l3.5 2"/></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
    calendar: <><rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M3.5 10h17M8 3v4m8-4v4"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    chevron: <path d="m9 6 6 6-6 6"/>,
  }
  return <svg className="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase()
}

function ContactTable({ contacts, today, onEdit, onDelete, deleting }) {
  const [expanded, setExpanded] = useState(null)
  return (
    <table className="contacts-table" aria-label="Contact directory">
      <thead><tr><th scope="col">Contact</th><th scope="col" className="company-col">Company</th><th scope="col" className="reached-col">Last reached out</th><th scope="col">Follow-up</th></tr></thead>
      <tbody>{contacts.map(c => (
        <Fragment key={c.id}>
          <tr className={expanded === c.id ? 'selected-row' : ''}>
            <td><button className="person" type="button" aria-expanded={expanded === c.id} onClick={() => setExpanded(expanded === c.id ? null : c.id)}>
              <span className={'avatar tone-' + (c.id % 4)} aria-hidden="true">{initials(c.name)}</span>
              <span className="person-text"><strong>{c.name}</strong><span>{c.email}</span></span>
              <Icon name="chevron" />
            </button></td>
            <td className="company-col">{c.company}</td>
            <td className="reached-col">{displayDate(c.date_reached_out_on)}</td>
            <td>{c.date_follow_up_on ? <time className={'follow-date' + (c.date_follow_up_on <= today ? ' due' : '')} dateTime={c.date_follow_up_on}>{displayDate(c.date_follow_up_on)}</time> : '—'}</td>
          </tr>
          {expanded === c.id && <tr className="detail-row"><td colSpan="4">
            <dl className="details">
              <div><dt>Email</dt><dd><a href={'mailto:' + c.email}>{c.email}</a></dd></div>
              <div><dt>Company</dt><dd>{c.company}</dd></div>
              <div><dt>Last reached out</dt><dd>{displayDate(c.date_reached_out_on)}</dd></div>
              <div className="notes"><dt>Notes</dt><dd>{c.notes || 'No notes added.'}</dd></div>
            </dl>
            <div className="contact-actions">
              <button className="text-button" disabled={deleting} onClick={() => onEdit(c)}>Edit contact</button>
              <button className="text-button danger" disabled={deleting} onClick={() => onDelete(c)}>Delete contact</button>
            </div>
          </td></tr>}
        </Fragment>
      ))}</tbody>
    </table>
  )
}

function CardArtwork() {
  return <div className="card-art" aria-hidden="true">
    <div className="index-card back-card" /><div className="index-card middle-card" />
    <div className="index-card front-card"><i/><b/><span/><em/></div>
  </div>
}

export default function App() {
  const [contacts, setContacts] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const [revision, setRevision] = useState(0)
  const [view, setView] = useState('all')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const midnight = new Date(now)
    midnight.setHours(24, 0, 0, 0)
    const timer = setTimeout(() => setNow(new Date()), Math.max(0, midnight - Date.now()))
    return () => clearTimeout(timer)
  }, [now])

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch('/api/contacts', { signal: controller.signal })
        if (!response.ok) throw new Error('Could not load contacts')
        const rows = await response.json()
        if (!controller.signal.aborted) setContacts(rows)
      } catch {
        if (!controller.signal.aborted) setLoadError(true)
      }
    }
    load()
    return () => controller.abort()
  }, [revision])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4500)
    return () => clearTimeout(timer)
  }, [notice])

  function refresh() {
    setLoadError(false)
    setRevision(n => n + 1)
  }

  async function remove(contact) {
    if (deleting || !window.confirm(`Delete ${contact.name} permanently?`)) return
    setDeleting(true)
    try {
      const response = await fetch(`/api/contacts/${contact.id}`, { method: 'DELETE' })
      if (!response.ok && response.status !== 404) throw new Error()
      setNotice(response.ok ? `Deleted ${contact.name}.` : 'Contact was already removed.')
      refresh()
    } catch {
      setNotice('Could not confirm deletion. Refresh the directory before retrying.')
    } finally {
      setDeleting(false)
    }
  }

  function saved(contact) {
    setDrawerOpen(false)
    setView('all')
    setSearch('')
    setNotice(`Saved ${contact.name}.`)
    refresh()
  }

  const today = localDay(now)
  const due = (contacts || []).filter(c => c.date_follow_up_on && c.date_follow_up_on <= today)
  const query = search.trim().toLowerCase()
  const visible = (view === 'due' ? due : contacts || []).filter(c =>
    [c.name, c.email, c.company, c.notes].some(value => value.toLowerCase().includes(query))
  )
  const companies = new Set((contacts || []).map(c => c.company.trim().toLowerCase())).size

  return (
    <>
      <header className="mast"><div className="frame mast-inner">
        <span className="brand"><span className="brand-symbol" aria-hidden="true"><i/><i/><i/></span>Personal CRM</span>
        <span className="today"><Icon name="calendar"/>{dateFormat.format(now)}</span>
      </div></header>
      <main className="frame dashboard">
        <section className="cover" aria-labelledby="directory-title">
          <div className="cover-content"><h1 id="directory-title">Contact directory</h1>
            {contacts && <p className="totals">{contacts.length} {contacts.length === 1 ? 'contact' : 'contacts'} <span> / </span> {companies} {companies === 1 ? 'company' : 'companies'}</p>}
          </div>
          <CardArtwork />
        </section>

        <section className="directory-panel" aria-label="Browse contacts">
          <div className="toolbar">
            <div className="views" role="group" aria-label="Directory view">
              <button aria-pressed={view === 'all'} onClick={() => setView('all')}><Icon name="people"/>All contacts</button>
              <button aria-pressed={view === 'due'} onClick={() => setView('due')}><Icon name="clock"/>Due for follow-up{contacts && <span className="due-count">{due.length}</span>}</button>
            </div>
            <div className="actions">
              <label className="search"><Icon name="search"/><input type="search" aria-label="Search contacts" placeholder="Search contacts" value={search} onChange={e => setSearch(e.target.value)}/></label>
              <button className="primary" onClick={() => { setEditing(null); setDrawerOpen(true) }}><Icon name="plus"/>New contact</button>
            </div>
          </div>

          {loadError ? <div className="empty" role="alert"><h2>Directory unavailable</h2><p>Check that the Go service is running, then try again.</p><button className="text-button" onClick={refresh}>Try again</button></div>
            : contacts === null ? <div className="empty" role="status">Loading contacts…</div>
            : visible.length ? <ContactTable contacts={visible} today={today} deleting={deleting} onDelete={remove} onEdit={c => { setEditing(c); setDrawerOpen(true) }}/>
            : <div className="empty">
              <span className="empty-icon"><Icon name={query ? 'search' : view === 'due' ? 'clock' : 'people'}/></span>
              <h2>{query ? 'No matching contacts' : view === 'due' ? 'No follow-ups due' : 'No contacts yet'}</h2>
              <p>{query ? 'Try a different name, company, email, or note.' : view === 'due' ? 'Contacts appear here when their follow-up date arrives.' : 'Add your first contact to start your directory.'}</p>
              {query && <button className="text-button" onClick={() => setSearch('')}>Clear search</button>}
            </div>}
        </section>
      </main>
      <NewContactDrawer key={editing?.id ?? 'new'} existing={editing} open={drawerOpen} onClose={() => setDrawerOpen(false)} onSaved={saved}/>
      <div role="status" className={notice ? 'notice visible' : 'notice'}>{notice}</div>
    </>
  )
}
