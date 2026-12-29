import {
  getCampaignStatus,
  formatDateRange,
  formatGoal,
  categoryColor,
  categoryImage,
} from '../utils/campaignView'

export default function CampaignCard({ campaign }) {
  const status = getCampaignStatus(campaign)
  const category = campaign.category
  const image = category ? categoryImage(category.slug) : ''

  return (
    <article className="card">
      <div className="card-image" style={{ '--cat': categoryColor(category?.slug) }}>
        {image && (
          <img
            src={image}
            alt=""
            loading="lazy"
            onError={(event) => {
              event.currentTarget.style.display = 'none'
            }}
          />
        )}
        <span className="chip-category">{category?.name || 'General'}</span>
      </div>

      <div className="card-body">
        <span className={`status status-${status.toLowerCase()}`}>{status}</span>
        <h3 className="card-title">{campaign.title}</h3>
        <p className="card-desc">{campaign.description || 'No description yet.'}</p>

        <dl className="card-meta">
          <div>
            <dt>Dates</dt>
            <dd>{formatDateRange(campaign.startDate, campaign.endDate)}</dd>
          </div>
          {campaign.goalAmount !== null && campaign.goalAmount !== undefined && (
            <div>
              <dt>Goal</dt>
              <dd>{formatGoal(campaign.goalAmount)}</dd>
            </div>
          )}
          {campaign.owner?.name && (
            <div>
              <dt>Organiser</dt>
              <dd>{campaign.owner.name}</dd>
            </div>
          )}
        </dl>

        <a
          className="btn btn-primary"
          href={`#/campaigns/${campaign.id}`}
          aria-label={`View details for ${campaign.title}`}
        >
          View details
        </a>
      </div>
    </article>
  )
}
