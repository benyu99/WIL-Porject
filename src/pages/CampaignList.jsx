import { useMemo, useState } from 'react'
import { useCampaigns } from '../hooks/useCampaigns'
import { useCategories } from '../hooks/useCategories'
import { getCampaignStatus } from '../utils/campaignView'
import CampaignCard from '../components/CampaignCard'
import CampaignFilters from '../components/CampaignFilters'

// The API allows up to 50 campaigns per request.
const PAGE_SIZE = 50

export default function CampaignList({ initialCategory = '', initialStatus = '' }) {
  const [category, setCategory] = useState(initialCategory)
  const [status, setStatus] = useState(initialStatus)

  const { items, total, loading, error, reload } = useCampaigns({ limit: PAGE_SIZE })
  const { categories } = useCategories()

  const visible = useMemo(
    () =>
      items.filter(
        (c) =>
          (!category || c.category?.slug === category) &&
          (!status || getCampaignStatus(c) === status),
      ),
    [items, category, status],
  )

  const clear = () => {
    setCategory('')
    setStatus('')
  }

  const hasFilters = Boolean(category || status)

  let content
  if (loading) {
    content = (
      <p className="result-count" role="status">
        Loading campaigns…
      </p>
    )
  } else if (error) {
    content = (
      <div className="empty" role="alert">
        <h2>Campaigns couldn’t be loaded</h2>
        <p>{error.message}</p>
        <button type="button" className="btn btn-primary" onClick={reload}>
          Try again
        </button>
      </div>
    )
  } else if (items.length === 0) {
    content = (
      <div className="empty">
        <h2>No campaigns yet</h2>
        <p>Approved campaigns will appear here. You can post one from “Post a campaign”.</p>
      </div>
    )
  } else {
    content = (
      <>
        <p className="result-count" aria-live="polite">
          {visible.length} {visible.length === 1 ? 'campaign' : 'campaigns'}
          {total > items.length ? ` (showing the newest ${items.length} of ${total})` : ''}
        </p>

        {visible.length > 0 ? (
          <div className="grid">
            {visible.map((c) => (
              <CampaignCard key={c.id} campaign={c} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <h2>No campaigns match these filters</h2>
            <p>Try a different category or status, or clear the filters to see everything.</p>
            {hasFilters && (
              <button type="button" className="btn btn-primary" onClick={clear}>
                Clear filters
              </button>
            )}
          </div>
        )}
      </>
    )
  }

  return (
    <main className="container page">
      <h1 className="page-title">Campaigns</h1>
      <p className="page-intro">
        Browse awareness campaigns running near you and online. Filter by topic or by what’s
        happening now.
      </p>

      <CampaignFilters
        categories={categories}
        category={category}
        status={status}
        onCategory={setCategory}
        onStatus={setStatus}
      />

      {content}
    </main>
  )
}
