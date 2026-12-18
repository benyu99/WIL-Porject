import { useEffect, useState } from 'react'
import { request, tokenStore } from '../api/client.js'
import './adminDashboard.css'

const PAGE_SIZE = 10

const FILTERS = [
  { id: 'all', label: 'All campaigns', query: {} },
  { id: 'pending', label: 'Pending review', query: { approvalStatus: 'PENDING' } },
  { id: 'active', label: 'Active campaigns', query: { approvalStatus: 'APPROVED', status: 'active' } },
  { id: 'approved', label: 'Approved', query: { approvalStatus: 'APPROVED' } },
  { id: 'rejected', label: 'Rejected', query: { approvalStatus: 'REJECTED' } },
]

const EMPTY_STATS = { total: 0, pending: 0, active: 0, rejected: 0 }

function formatDate(value) {
  if (!value) return 'Not set'
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? 'Not set'
    : new Intl.DateTimeFormat('en-AU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(date)
}

function getErrorMessage(error) {
  if (error?.status === 401) {
    return 'Sign in with an administrator account to view and manage campaigns.'
  }
  if (error?.status === 403) {
    return 'This account does not have administrator access. Sign in with an administrator account.'
  }
  return error?.message || 'Something went wrong. Please try again.'
}

function CampaignRow({
  campaign,
  busy,
  onApprove,
  onBeginReject,
  onReject,
  onCancelReject,
  rejecting,
  rejectReason,
  onReasonChange,
}) {
  return (
    <article className="admin-campaign">
      <div className="admin-campaign-heading">
        <div>
          <p className="admin-campaign-category">{campaign.category?.name || 'Uncategorized'}</p>
          <h2>{campaign.title}</h2>
        </div>
        <span className={`admin-badge admin-badge-${campaign.approvalStatus?.toLowerCase() || 'unknown'}`}>
          {(campaign.approvalStatus || 'Unknown').toLowerCase()}
        </span>
      </div>

      <p className="admin-campaign-description">
        {campaign.description || 'No description provided.'}
      </p>

      <dl className="admin-campaign-meta">
        <div>
          <dt>Organiser</dt>
          <dd>{campaign.owner?.name || 'Unknown'}</dd>
        </div>
        <div>
          <dt>Campaign status</dt>
          <dd>{campaign.status || 'Unknown'}</dd>
        </div>
        <div>
          <dt>Dates</dt>
          <dd>{formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}</dd>
        </div>
        <div>
          <dt>Goal</dt>
          <dd>{campaign.goalAmount == null ? 'Not set' : `$${Number(campaign.goalAmount).toLocaleString('en-AU')}`}</dd>
        </div>
      </dl>

      {campaign.rejectionReason ? (
        <p className="admin-rejection-reason">
          <strong>Rejection reason:</strong> {campaign.rejectionReason}
        </p>
      ) : null}

      {campaign.approvalStatus === 'PENDING' ? (
        <div className="admin-actions">
          {rejecting ? (
            <form
              className="admin-reject-form"
              onSubmit={(event) => {
                event.preventDefault()
                onReject(campaign.id)
              }}
            >
              <label htmlFor={`reject-reason-${campaign.id}`}>Reason for rejection</label>
              <textarea
                id={`reject-reason-${campaign.id}`}
                value={rejectReason}
                onChange={(event) => onReasonChange(event.target.value)}
                maxLength={500}
                required
                rows={3}
                disabled={busy}
              />
              <div className="admin-action-buttons">
                <button className="admin-button admin-button-danger" type="submit" disabled={busy || !rejectReason.trim()}>
                  {busy ? 'Saving…' : 'Confirm rejection'}
                </button>
                <button className="admin-button admin-button-secondary" type="button" onClick={onCancelReject} disabled={busy}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="admin-action-buttons">
              <button className="admin-button admin-button-approve" type="button" onClick={() => onApprove(campaign.id)} disabled={busy}>
                {busy ? 'Saving…' : 'Approve campaign'}
              </button>
              <button className="admin-button admin-button-secondary" type="button" onClick={onBeginReject} disabled={busy}>
                Reject
              </button>
            </div>
          )}
        </div>
      ) : null}
    </article>
  )
}

function AdminSignIn({ onSignIn, busy, error }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  function submit(event) {
    event.preventDefault()
    onSignIn({ email, password })
  }

  return (
    <section className="admin-auth-card" aria-labelledby="admin-signin-title">
      <div className="admin-lock-icon" aria-hidden="true">!</div>
      <h2 id="admin-signin-title">Administrator access required</h2>
      <p>{error}</p>
      <form className="admin-signin-form" onSubmit={submit}>
        <label htmlFor="admin-email">Email</label>
        <input
          id="admin-email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          disabled={busy}
        />
        <label htmlFor="admin-password">Password</label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
          disabled={busy}
        />
        <button className="admin-button admin-button-approve" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in as administrator'}
        </button>
      </form>
    </section>
  )
}

export default function AdminDashboard() {
  const [filterId, setFilterId] = useState('all')
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState(null)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [stats, setStats] = useState(EMPTY_STATS)
  const [error, setError] = useState(null)
  const [signInError, setSignInError] = useState('')
  const [signingIn, setSigningIn] = useState(false)
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [busyCampaignId, setBusyCampaignId] = useState(null)
  const [rejectingId, setRejectingId] = useState(null)
  const [rejectReason, setRejectReason] = useState('')

  const selectedFilter = FILTERS.find((filter) => filter.id === filterId) || FILTERS[0]
  const requestKey = JSON.stringify([filterId, page, reloadKey])
  const loading = loadedKey !== requestKey

  useEffect(() => {
    let cancelled = false

    const statQueries = [
      ['total', {}],
      ['pending', { approvalStatus: 'PENDING' }],
      ['active', { approvalStatus: 'APPROVED', status: 'active' }],
      ['rejected', { approvalStatus: 'REJECTED' }],
    ].map(([key, query]) =>
      request('/api/admin/campaigns', {
        query: { ...query, page: 1, limit: 1 },
        auth: true,
      }).then((result) => [key, result.total]),
    )

    Promise.all([
      request('/api/admin/campaigns', {
        query: { ...selectedFilter.query, page, limit: PAGE_SIZE },
        auth: true,
      }),
      ...statQueries,
    ])
      .then(([result, ...statEntries]) => {
        if (cancelled) return
        setItems(result.items)
        setTotal(result.total)
        setStats(Object.fromEntries(statEntries))
        setError(null)
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError)
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey)
      })

    return () => {
      cancelled = true
    }
  }, [page, reloadKey, requestKey, selectedFilter.query, filterId])

  async function signIn(credentials) {
    setSigningIn(true)
    setSignInError('')
    try {
      const result = await request('/api/auth/login', {
        method: 'POST',
        body: credentials,
      })
      if (result.user?.role !== 'ADMIN') {
        setSignInError('This account is not an administrator. Please use an administrator account.')
        return
      }
      tokenStore.set(result.token)
      setError(null)
      setSignInError('')
      setReloadKey((key) => key + 1)
    } catch (signInRequestError) {
      setSignInError(getErrorMessage(signInRequestError))
    } finally {
      setSigningIn(false)
    }
  }

  async function reviewCampaign(campaignId, decision, reason) {
    setBusyCampaignId(campaignId)
    setActionError('')
    setSuccessMessage('')
    try {
      await request(`/api/admin/campaigns/${encodeURIComponent(campaignId)}/approval`, {
        method: 'PATCH',
        body: decision === 'REJECTED' ? { decision, reason } : { decision },
        auth: true,
      })
      setSuccessMessage(decision === 'APPROVED' ? 'Campaign approved.' : 'Campaign rejected.')
      setRejectingId(null)
      setRejectReason('')
      setReloadKey((key) => key + 1)
    } catch (reviewError) {
      setActionError(getErrorMessage(reviewError))
    } finally {
      setBusyCampaignId(null)
    }
  }

  function changeFilter(nextFilter) {
    setFilterId(nextFilter)
    setPage(1)
    setError(null)
    setSuccessMessage('')
    setActionError('')
  }

  function refresh() {
    setError(null)
    setReloadKey((key) => key + 1)
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const needsAdminAccess = error?.status === 401 || error?.status === 403

  return (
    <main className="admin-page">
      <div className="admin-container">
        <header className="admin-page-header">
          <div>
            <p className="admin-eyebrow">Speak Up · Administration</p>
            <h1>Campaign dashboard</h1>
            <p>Review submissions, manage approvals, and keep track of active campaigns.</p>
          </div>
          <div className="admin-header-actions">
            <a className="admin-button admin-button-approve" href="#/admin/campaigns/new">
              Add campaign
            </a>
            <button
              className="admin-button admin-button-secondary"
              type="button"
              onClick={refresh}
              disabled={loading}
            >
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </header>

        {needsAdminAccess ? (
          <AdminSignIn onSignIn={signIn} busy={signingIn} error={signInError || getErrorMessage(error)} />
        ) : null}

        {actionError ? <p className="admin-alert admin-alert-error" role="alert">{actionError}</p> : null}
        {successMessage ? <p className="admin-alert admin-alert-success" role="status">{successMessage}</p> : null}

        {!needsAdminAccess && error ? (
          <section className="admin-error-state" role="alert">
            <h2>Campaigns could not be loaded</h2>
            <p>{getErrorMessage(error)}</p>
            <button className="admin-button admin-button-secondary" type="button" onClick={refresh}>
              Try again
            </button>
          </section>
        ) : null}

        {!error ? (
          <>
            <section className="admin-stats" aria-label="Campaign summary">
              <div className="admin-stat">
                <span>Total campaigns</span>
                <strong>{stats.total.toLocaleString('en-AU')}</strong>
              </div>
              <div className="admin-stat admin-stat-pending">
                <span>Awaiting review</span>
                <strong>{stats.pending.toLocaleString('en-AU')}</strong>
              </div>
              <div className="admin-stat admin-stat-active">
                <span>Active campaigns</span>
                <strong>{stats.active.toLocaleString('en-AU')}</strong>
              </div>
              <div className="admin-stat admin-stat-rejected">
                <span>Rejected</span>
                <strong>{stats.rejected.toLocaleString('en-AU')}</strong>
              </div>
            </section>

            <section className="admin-list-section" aria-labelledby="admin-campaigns-title">
              <div className="admin-list-heading">
                <div>
                  <h2 id="admin-campaigns-title">Campaigns</h2>
                  <p>{total.toLocaleString('en-AU')} {total === 1 ? 'result' : 'results'}</p>
                </div>
                <div className="admin-filters" role="group" aria-label="Filter campaigns">
                  {FILTERS.map((filter) => (
                    <button
                      key={filter.id}
                      className="admin-filter"
                      type="button"
                      aria-pressed={filterId === filter.id}
                      onClick={() => changeFilter(filter.id)}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <p className="admin-loading" role="status">Loading campaigns…</p>
              ) : items.length ? (
                <div className="admin-campaign-list">
                  {items.map((campaign) => (
                    <CampaignRow
                      key={campaign.id}
                      campaign={campaign}
                      busy={busyCampaignId === campaign.id}
                      onApprove={(id) => reviewCampaign(id, 'APPROVED')}
                      onBeginReject={() => {
                        setRejectingId(campaign.id)
                        setRejectReason('')
                      }}
                      onReject={(id) => reviewCampaign(id, 'REJECTED', rejectReason.trim())}
                      onCancelReject={() => {
                        setRejectingId(null)
                        setRejectReason('')
                      }}
                      rejecting={rejectingId === campaign.id}
                      rejectReason={rejectReason}
                      onReasonChange={setRejectReason}
                    />
                  ))}
                </div>
              ) : (
                <div className="admin-empty">
                  <h3>No campaigns found</h3>
                  <p>There are no campaigns in this view right now.</p>
                </div>
              )}

              {pageCount > 1 ? (
                <nav className="admin-pagination" aria-label="Campaign pages">
                  <button
                    className="admin-button admin-button-secondary"
                    type="button"
                    onClick={() => setPage((currentPage) => currentPage - 1)}
                    disabled={page <= 1 || loading}
                  >
                    Previous
                  </button>
                  <span>Page {page} of {pageCount}</span>
                  <button
                    className="admin-button admin-button-secondary"
                    type="button"
                    onClick={() => setPage((currentPage) => currentPage + 1)}
                    disabled={page >= pageCount || loading}
                  >
                    Next
                  </button>
                </nav>
              ) : null}
            </section>
          </>
        ) : null}
      </div>
    </main>
  )
}
