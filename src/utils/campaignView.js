// Helpers that turn a campaign from the API into what the cards and pages show.
// API campaign: { id, title, description, goalAmount, status, approvalStatus,
//   startDate, endDate, category: { id, name, slug } | null, owner: { id, name }, ... }

export const STATUSES = ['Upcoming', 'Active', 'Ended']

// Colours for the categories the API returns (slugs from GET /api/categories).
const KNOWN_COLORS = {
  'arts-culture': '#7a5af8',
  community: '#0c8ce9',
  education: '#e8590c',
  'emergency-relief': '#c92a2a',
  environment: '#1f9d6b',
  health: '#d6336c',
  other: '#566075',
  technology: '#0f766e',
}
const FALLBACK_COLORS = ['#0c8ce9', '#1f9d6b', '#7a5af8', '#e8590c', '#d6336c', '#0f766e', '#b45309', '#4f46e5']

// Illustrations that exist in /public/images, matched to the closest category slug.
const IMAGE_FOR_SLUG = {
  environment: 'environment',
  health: 'public-health',
  community: 'community-safety',
}

// Known categories keep their colour; any new category gets a steady colour from its slug.
export function categoryColor(slug = '') {
  if (KNOWN_COLORS[slug]) return KNOWN_COLORS[slug]
  let hash = 0
  for (const ch of slug) hash = (hash * 31 + ch.charCodeAt(0)) % 997
  return FALLBACK_COLORS[hash % FALLBACK_COLORS.length]
}

export function categoryImage(slug) {
  const file = IMAGE_FOR_SLUG[slug]
  return file ? `${import.meta.env.BASE_URL}images/${file}.svg` : ''
}

const pad = (n) => String(n).padStart(2, '0')
const dateOnly = (value) => (value ? String(value).slice(0, 10) : '')

// Uses the local date (not UTC) so the status is right in Australian time zones.
function localISODate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Upcoming / Active / Ended, worked out from the dates.
// Campaigns without dates fall back to the status the API stores.
export function getCampaignStatus(campaign, today = new Date()) {
  if (campaign.status === 'completed') return 'Ended'
  const start = dateOnly(campaign.startDate)
  const end = dateOnly(campaign.endDate)
  if (!start && !end) return campaign.status === 'draft' ? 'Upcoming' : 'Active'
  const now = localISODate(today)
  if (start && now < start) return 'Upcoming'
  if (end && now > end) return 'Ended'
  return 'Active'
}

const formatDate = (value) =>
  new Date(`${dateOnly(value)}T00:00:00`).toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

export function formatDateRange(start, end) {
  if (start && end) return `${formatDate(start)} – ${formatDate(end)}`
  if (start) return `From ${formatDate(start)}`
  if (end) return `Until ${formatDate(end)}`
  return 'Dates to be announced'
}

export function formatGoal(amount) {
  return amount === null || amount === undefined ? '' : `$${Number(amount).toLocaleString('en-AU')}`
}
