import { useEffect, useState } from 'react'
import { createCampaign, listCategories } from '../api/campaigns.js'
import { useAuth } from '../hooks/useAuth.js'
import './CampaignForm.css'

const EMPTY = {
  title: '',
  categoryId: '',
  description: '',
  goalAmount: '',
  startDate: '',
  endDate: '',
}

// Mirrors the server rules in campaign.validator.js so users get instant feedback.
function validate(v) {
  const errors = {}
  if (!v.title.trim()) errors.title = 'Title is required.'
  else if (v.title.trim().length > 200) errors.title = 'Title must be at most 200 characters.'
  if (v.description.length > 5000) errors.description = 'Description must be at most 5000 characters.'
  if (v.goalAmount !== '' && !(Number(v.goalAmount) > 0)) {
    errors.goalAmount = 'Goal amount must be greater than 0.'
  }
  if (v.startDate && v.endDate && v.endDate < v.startDate) {
    errors.endDate = 'End date must be on or after the start date.'
  }
  return errors
}

// Only send fields the user filled in. The API sets status and approval itself.
function toPayload(v) {
  const payload = { title: v.title.trim() }
  if (v.description.trim()) payload.description = v.description.trim()
  if (v.categoryId !== '') payload.categoryId = Number(v.categoryId)
  if (v.goalAmount !== '') payload.goalAmount = Number(v.goalAmount)
  if (v.startDate) payload.startDate = v.startDate
  if (v.endDate) payload.endDate = v.endDate
  return payload
}

export default function CampaignForm() {
  const { user } = useAuth()
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [created, setCreated] = useState(null)
  const [categories, setCategories] = useState([])
  const [categoriesFailed, setCategoriesFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    listCategories()
      .then((list) => {
        if (!cancelled) setCategories(list)
      })
      .catch(() => {
        if (!cancelled) setCategoriesFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  function handleChange(event) {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

    const found = validate(values)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSubmitting(true)
    try {
      const campaign = await createCampaign(toPayload(values))
      setCreated(campaign)
      setValues(EMPTY)
    } catch (err) {
      if (Array.isArray(err?.details) && err.details.length > 0) {
        const fieldErrors = {}
        err.details.forEach((d) => {
          fieldErrors[d.path] = d.message
        })
        setErrors(fieldErrors)
      } else {
        setFormError(err instanceof Error ? err.message : String(err))
      }
    } finally {
      setSubmitting(false)
    }
  }

  // Administrators review campaigns; the API rejects them posting any.
  if (user?.role === 'ADMIN') {
    return (
      <main className="container page cf-page">
        <h1 className="page-title">Post a campaign</h1>
        <p className="page-intro">
          Administrator accounts review campaigns but can’t post them. Log in with a community
          member or small business account to post one.
        </p>
      </main>
    )
  }

  if (created) {
    return (
      <main className="container page cf-page">
        <div className="cf-success" role="status">
          <h1 className="page-title">Campaign submitted</h1>
          <p>
            <strong>{created.title}</strong> has been saved with the status{' '}
            <strong>{(created.approvalStatus || 'PENDING').toLowerCase()}</strong>. An administrator
            will review it before it appears on the campaign list.
          </p>
          <div className="cf-actions">
            <button type="button" className="btn btn-primary" onClick={() => setCreated(null)}>
              Post another campaign
            </button>
            <a className="btn btn-ghost-dark" href="#/campaigns">Back to campaigns</a>
          </div>
        </div>
      </main>
    )
  }

  const field = (name) => ({
    id: `cf-${name}`,
    name,
    value: values[name],
    onChange: handleChange,
    'aria-invalid': errors[name] ? 'true' : undefined,
    'aria-describedby': errors[name] ? `cf-${name}-error` : undefined,
  })
  const error = (name) =>
    errors[name] ? (
      <p className="cf-error" id={`cf-${name}-error`} role="alert">{errors[name]}</p>
    ) : null

  return (
    <main className="container page cf-page">
      <h1 className="page-title">Post a campaign</h1>
      <p className="page-intro">
        Tell the community about your awareness campaign. New campaigns are reviewed by an
        administrator before they appear publicly.
      </p>

      <form className="cf-form" onSubmit={handleSubmit} noValidate>
        <div className="cf-row">
          <label htmlFor="cf-title">Title <span aria-hidden="true">*</span></label>
          <input type="text" maxLength={200} required {...field('title')} />
          {error('title')}
        </div>

        <div className="cf-row">
          <label htmlFor="cf-categoryId">Category</label>
          <select {...field('categoryId')}>
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {categoriesFailed && (
            <p className="cf-hint">Categories couldn’t be loaded. You can still post without one.</p>
          )}
          {error('categoryId')}
        </div>

        <div className="cf-row">
          <label htmlFor="cf-description">Description</label>
          <textarea rows={6} maxLength={5000} {...field('description')} />
          <p className="cf-hint">{values.description.length} / 5000</p>
          {error('description')}
        </div>

        <div className="cf-row">
          <label htmlFor="cf-goalAmount">Goal amount (optional)</label>
          <input type="number" min="0" step="any" inputMode="decimal" {...field('goalAmount')} />
          {error('goalAmount')}
        </div>

        <div className="cf-grid">
          <div className="cf-row">
            <label htmlFor="cf-startDate">Start date</label>
            <input type="date" {...field('startDate')} />
            {error('startDate')}
          </div>
          <div className="cf-row">
            <label htmlFor="cf-endDate">End date</label>
            <input type="date" {...field('endDate')} />
            {error('endDate')}
          </div>
        </div>

        {formError && <p className="cf-banner" role="alert">{formError}</p>}

        <div className="cf-actions">
          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit for approval'}
          </button>
          <a className="btn btn-ghost-dark" href="#/campaigns">Cancel</a>
        </div>
      </form>
    </main>
  )
}
