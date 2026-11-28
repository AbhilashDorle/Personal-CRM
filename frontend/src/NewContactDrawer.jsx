import { useEffect, useRef, useState } from 'react'
import './NewContactDrawer.css'

export default function NewContactDrawer({ open, existing, onClose, onSaved }) {
  const dialog = useRef(null)
  const form = useRef(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const sheet = dialog.current
    if (!open) return
    sheet.showModal()
    form.current.elements.namedItem('name').focus()
    return () => sheet.close()
  }, [open])

  function dismiss() {
    if (saving) return
    form.current.reset()
    setError('')
    onClose()
  }

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    const contact = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    setSaving(true)
    let saved
    try {
      const response = await fetch(existing ? `/api/contacts/${existing.id}` : '/api/contacts', {
        method: existing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contact),
      })
      if (!response.ok) {
        const detail = response.status === 400 || response.status === 413 || response.status === 404
          ? (await response.text()).trim()
          : 'The contact could not be saved. Please try again.'
        setError(detail)
        return
      }
      saved = await response.json()
    } catch {
      setError('Could not confirm the save. Check your connection and contact list before retrying.')
      return
    } finally {
      setSaving(false)
    }
    form.current.reset()
    onClose()
    onSaved(saved)
  }

  return (
    <dialog className="contact-sheet" ref={dialog} aria-labelledby="new-contact-title"
      onCancel={event => { event.preventDefault(); dismiss() }}
      onClick={event => { if (event.target === dialog.current) dismiss() }}>
      <form className="contact-sheet__form" ref={form} onSubmit={submit}>
        <div className="contact-sheet__header">
          <h2 id="new-contact-title">{existing ? 'Edit contact' : 'New contact'}</h2>
          <button type="button" className="contact-sheet__close" aria-label="Close contact form"
            onClick={dismiss} disabled={saving}><span aria-hidden="true">×</span></button>
        </div>
        <div className="contact-sheet__body">
          <fieldset disabled={saving}>
            <legend>Contact details</legend>
            <label>Full name<input name="name" defaultValue={existing?.name ?? ''} autoComplete="name" required /></label>
            <label>Email<input name="email" defaultValue={existing?.email ?? ''} type="email" autoComplete="email" required /></label>
            <label>Company<input name="company" defaultValue={existing?.company ?? ''} autoComplete="organization" required /></label>
          </fieldset>
          <fieldset disabled={saving}>
            <legend>Relationship details <small>Optional</small></legend>
            <div className="contact-sheet__dates">
              <label>Last reached out<input name="date_reached_out_on" defaultValue={existing?.date_reached_out_on ?? ''} type="date" /></label>
              <label>Follow-up date<input name="date_follow_up_on" defaultValue={existing?.date_follow_up_on ?? ''} type="date" /></label>
            </div>
            <label>Notes<textarea name="notes" defaultValue={existing?.notes ?? ''} rows="4" /></label>
          </fieldset>
        </div>
        <div className="contact-sheet__footer">
          {error && <p role="alert">{error}</p>}
          <div className="contact-sheet__actions">
            <button type="button" className="contact-sheet__secondary" onClick={dismiss} disabled={saving}>Cancel</button>
            <button type="submit" className="contact-sheet__primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save contact'}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  )
}
