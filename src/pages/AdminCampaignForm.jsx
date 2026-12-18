import { useEffect, useState } from 'react'
import { request, tokenStore } from '../api/client.js'
import './adminDashboard.css'
import './adminCampaignForm.css'

const EMPTY_FORM = {
  title: '',
  description: '',
  goalAmount: '',
  categoryId: '',
  startDate: '',
  endDate: '',
}

function getErrorMessage(error) {
  if (error?.status === 401) {
    return 'Your administrator session has expired. Sign in again to create a campaign.'
  }
  if (error?.status === 403) {
    return 'Administrator access is required to create a campaign.'
  }
  return error?.message || 'Something went wrong. Please try again.'
}

export default function AdminCampaignForm() {
  const [form, setForm] = useState(EMPTY_FORM)
  const [categories, setCategories] = useState([])
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [categoriesError, setCategoriesError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [authRequired, setAuthRequired] = useState(() => !tokenStore.get())

  useEffect(() => {
    let cancelled = false

    request('/api/categories')
      .then((data) => {
        if (!cancelled) setCategories(data.categories)
      })
      .catch((error) => {
        if (!cancelled) setCategoriesError(getErrorMessage(error))
      })
      .finally(() => {
        if (!cancelled) setLoadingCategories(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setSubmitError('')
  }

  async function submit(event) {
    event.preventDefault()
    setSubmitError('')

    if (!tokenStore.get()) {
      setAuthRequired(true)
      return
    }

    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setSubmitError('The end date must be on or after the start date.')
      return
    }

    setSubmitting(true)
    try {
      await request('/api/admin/campaigns', {
        method: 'POST',
        auth: true,
        body: {
          title: form.title.trim(),
          description: form.description.trim() || null,
          goalAmount: form.goalAmount === '' ? null : Number(form.goalAmount),
          categoryId: form.categoryId || null,
          startDate: form.startDate || null,
          endDate: form.endDate || null,
        },
      })
      window.location.hash = '#/admin'
    } catch (error) {
      if (error?.status === 401) setAuthRequired(true)
      setSubmitError(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="admin-page">
      <div className="admin-container">
        <header className="admin-page-header">
          <div>
            <p className="admin-eyebrow">Speak Up · Administration</p>
            <h1>Create a campaign</h1>
            <p>New campaigns you create will be owned by you and published immediately.</p>
          </div>
          <a className="admin-button admin-button-secondary" href="#/admin">
            Back to dashboard
          </a>
        </header>

        {authRequired ? (
          <section className="admin-auth-card" aria-labelledby="admin-create-signin-title">
            <div className="admin-lock-icon" aria-hidden="true">!</div>
            <h2 id="admin-create-signin-title">Administrator sign-in required</h2>
            <p>
              {submitError || 'Sign in from the dashboard before creating a campaign.'}
            </p>
            <a className="admin-button admin-button-approve" href="#/admin">
              Go to administrator dashboard
            </a>
          </section>
        ) : (
          <section className="admin-form-panel" aria-labelledby="admin-form-title">
            <div className="admin-form-intro">
              <h2 id="admin-form-title">Campaign details</h2>
              <p>
                This campaign will be created as approved and active, with your administrator
                account listed as the owner.
              </p>
            </div>

            {categoriesError ? (
              <p className="admin-alert admin-alert-error" role="alert">{categoriesError}</p>
            ) : null}
            {submitError ? (
              <p className="admin-alert admin-alert-error" role="alert">{submitError}</p>
            ) : null}

            <form className="admin-campaign-form" onSubmit={submit}>
              <div className="admin-form-field admin-form-field-wide">
                <label htmlFor="admin-campaign-title">Campaign title <span aria-hidden="true">*</span></label>
                <input
                  id="admin-campaign-title"
                  name="title"
                  type="text"
                  value={form.title}
                  onChange={updateField}
                  maxLength={200}
                  required
                  disabled={submitting}
                />
              </div>

              <div className="admin-form-field admin-form-field-wide">
                <label htmlFor="admin-campaign-description">Description</label>
                <textarea
                  id="admin-campaign-description"
                  name="description"
                  value={form.description}
                  onChange={updateField}
                  maxLength={5000}
                  rows={5}
                  disabled={submitting}
                />
                <span className="admin-field-hint">{form.description.length}/5000 characters</span>
              </div>

              <div className="admin-form-field">
                <label htmlFor="admin-campaign-category">Category</label>
                <select
                  id="admin-campaign-category"
                  name="categoryId"
                  value={form.categoryId}
                  onChange={updateField}
                  disabled={loadingCategories || Boolean(categoriesError) || submitting}
                >
                  <option value="">
                    {loadingCategories ? 'Loading categories…' : 'Choose a category'}
                  </option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </div>

              <div className="admin-form-field">
                <label htmlFor="admin-campaign-goal">Goal amount</label>
                <div className="admin-currency-input">
                  <span aria-hidden="true">$</span>
                  <input
                    id="admin-campaign-goal"
                    name="goalAmount"
                    type="number"
                    min="0.01"
                    max="999999999999"
                    step="0.01"
                    value={form.goalAmount}
                    onChange={updateField}
                    disabled={submitting}
                  />
                </div>
              </div>

              <div className="admin-form-field">
                <label htmlFor="admin-campaign-start">Start date</label>
                <input
                  id="admin-campaign-start"
                  name="startDate"
                  type="date"
                  value={form.startDate}
                  onChange={updateField}
                  disabled={submitting}
                />
              </div>

              <div className="admin-form-field">
                <label htmlFor="admin-campaign-end">End date</label>
                <input
                  id="admin-campaign-end"
                  name="endDate"
                  type="date"
                  min={form.startDate || undefined}
                  value={form.endDate}
                  onChange={updateField}
                  disabled={submitting}
                />
              </div>

              <div className="admin-form-actions admin-form-field-wide">
                <a className="admin-button admin-button-secondary" href="#/admin">
                  Cancel
                </a>
                <button
                  className="admin-button admin-button-approve"
                  type="submit"
                  disabled={submitting || loadingCategories || Boolean(categoriesError)}
                >
                  {submitting ? 'Creating…' : 'Create active campaign'}
                </button>
              </div>
            </form>
          </section>
        )}
      </div>
    </main>
  )
}
