import { useEffect, useState } from 'react'
import { getCampaign } from '../api/campaigns.js'
import { getCampaignStatus, formatDateRange, formatGoal } from '../utils/campaignView'

// Shows one campaign from GET /api/campaigns/:id.
// The API returns 404 for campaigns that are not approved, unless you own them or are an admin.
export default function CampaignDetail({ id }) {
  const [state, setState] = useState({ id: null, campaign: null, error: null })

  useEffect(() => {
    let cancelled = false
    getCampaign(id)
      .then((campaign) => {
        if (!cancelled) setState({ id, campaign, error: null })
      })
      .catch((error) => {
        if (!cancelled) setState({ id, campaign: null, error })
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const back = <a className="text-link" href="#/campaigns">Back to campaigns</a>

  if (state.id !== id) {
    return (
      <main className="container page">
        {back}
        <p role="status">Loading campaign…</p>
      </main>
    )
  }

  if (state.error) {
    const notFound = state.error.status === 404 || state.error.code === 'VALIDATION_ERROR'
    return (
      <main className="container page">
        {back}
        <h1 className="page-title">{notFound ? 'Campaign not found' : 'Campaign couldn’t be loaded'}</h1>
        <p className="page-intro">
          {notFound ? 'It may have been removed, or it is still waiting for approval.' : state.error.message}
        </p>
      </main>
    )
  }

  const c = state.campaign
  const status = getCampaignStatus(c)

  return (
    <main className="container page">
      <div style={{ display: 'grid', justifyItems: 'start', gap: '0.75rem', marginBottom: '0.5rem' }}>
        {back}
        <span className={`status status-${status.toLowerCase()}`}>{status}</span>
      </div>
      <h1 className="page-title">{c.title}</h1>
      {c.category?.name && <p className="page-intro">{c.category.name}</p>}
      <p className="page-intro">{c.description || 'No description yet.'}</p>

      <dl className="card-meta">
        <div>
          <dt>Dates</dt>
          <dd>{formatDateRange(c.startDate, c.endDate)}</dd>
        </div>
        {c.goalAmount !== null && c.goalAmount !== undefined && (
          <div>
            <dt>Goal</dt>
            <dd>{formatGoal(c.goalAmount)}</dd>
          </div>
        )}
        {c.owner?.name && (
          <div>
            <dt>Organiser</dt>
            <dd>{c.owner.name}</dd>
          </div>
        )}
        {c.approvalStatus && c.approvalStatus !== 'APPROVED' && (
          <div>
            <dt>Review</dt>
            <dd>
              {c.approvalStatus === 'REJECTED'
                ? `Rejected${c.rejectionReason ? `: ${c.rejectionReason}` : ''}`
                : 'Waiting for approval'}
            </dd>
          </div>
        )}
      </dl>
    </main>
  )
}
