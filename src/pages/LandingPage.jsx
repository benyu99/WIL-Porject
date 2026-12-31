import { useCampaigns } from '../hooks/useCampaigns'
import { useCategories } from '../hooks/useCategories'
import { getCampaignStatus, categoryColor } from '../utils/campaignView'
import CampaignCard from '../components/CampaignCard'

export default function LandingPage() {
  const { items, loading, error, reload } = useCampaigns({ limit: 50 })
  const { categories } = useCategories()

  const active = items.filter((c) => getCampaignStatus(c) === 'Active')
  const upcoming = items.filter((c) => getCampaignStatus(c) === 'Upcoming')
  // Show what is running now; if nothing is, show what is coming up so the page is never empty.
  const showingUpcoming = active.length === 0 && upcoming.length > 0
  const featured = (showingUpcoming ? upcoming : active).slice(0, 3)

  return (
    <main>
      <section className="hero">
        <div className="container hero-inner">
          <h1 className="hero-title">Awareness starts when someone shows up.</h1>
          <p className="hero-sub">
            Find social campaigns on mental health, the environment, road safety and more. See
            what’s on, where it is, and how to get involved.
          </p>
          <div className="hero-actions">
            <a className="btn btn-accent" href="#/campaigns">
              Browse campaigns
            </a>
            <a className="btn btn-ghost" href="#/campaigns?status=Active">
              See what’s active now
            </a>
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="container section" aria-labelledby="topics-h">
          <h2 id="topics-h" className="section-title">Pick a cause</h2>
          <ul className="topic-list">
            {categories.map((cat) => {
              const count = items.filter((c) => c.category?.slug === cat.slug).length
              return (
                <li key={cat.id}>
                  <a
                    className="topic"
                    style={{ '--cat': categoryColor(cat.slug) }}
                    href={`#/campaigns?category=${encodeURIComponent(cat.slug)}`}
                  >
                    <span className="topic-name">{cat.name}</span>
                    {!loading && !error && (
                      <span className="topic-count">
                        {count} {count === 1 ? 'campaign' : 'campaigns'}
                      </span>
                    )}
                  </a>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="container section" aria-labelledby="now-h">
        <div className="section-head">
          <h2 id="now-h" className="section-title">
            {showingUpcoming ? 'Coming up soon' : 'Happening now'}
          </h2>
          <a
            className="text-link"
            href={showingUpcoming ? '#/campaigns?status=Upcoming' : '#/campaigns?status=Active'}
          >
            {showingUpcoming ? 'View all upcoming' : 'View all active'}
          </a>
        </div>
        {loading && <p role="status">Loading campaigns…</p>}
        {!loading && error && (
          <div className="empty" role="alert">
            <h2>Campaigns couldn’t be loaded</h2>
            <p>{error.message}</p>
            <button type="button" className="btn btn-primary" onClick={reload}>
              Try again
            </button>
          </div>
        )}
        {!loading && !error && featured.length === 0 && (
          <p>No campaigns are running or scheduled yet. Check back soon, or post your own campaign.</p>
        )}
        {featured.length > 0 && (
          <div className="grid">
            {featured.map((c) => (
              <CampaignCard key={c.id} campaign={c} />
            ))}
          </div>
        )}
      </section>

      <section className="container section" aria-labelledby="how-h">
        <h2 id="how-h" className="section-title">How it works</h2>
        <ol className="steps">
          <li>
            <h3>Browse</h3>
            <p>Scroll the campaign list or filter by cause and status.</p>
          </li>
          <li>
            <h3>Check the details</h3>
            <p>Open a campaign to see its dates, goal and organiser.</p>
          </li>
          <li>
            <h3>Show up</h3>
            <p>Join in and pass it on to a friend.</p>
          </li>
        </ol>
      </section>

      <footer className="site-footer">
        <div className="container">Speak Up · A WIL project</div>
      </footer>
    </main>
  )
}
