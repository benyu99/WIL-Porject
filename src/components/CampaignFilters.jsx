import { STATUSES } from '../utils/campaignView'

// options: [{ value, label }]. The "All" chip has the value ''.
function ChipGroup({ label, options, value, onChange }) {
  return (
    <div className="filter-group" role="group" aria-label={label}>
      <span className="filter-label">{label}</span>
      <div className="chips">
        {[{ value: '', label: 'All' }, ...options].map((opt) => (
          <button
            key={opt.value || 'all'}
            type="button"
            className="chip"
            aria-pressed={value === opt.value}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// categories come from the API: [{ id, name, slug }]. The category filter uses the slug.
export default function CampaignFilters({ categories = [], category, status, onCategory, onStatus }) {
  const categoryOptions = categories.map((c) => ({ value: c.slug, label: c.name }))
  const statusOptions = STATUSES.map((s) => ({ value: s, label: s }))

  return (
    <div className="filters">
      <ChipGroup label="Category" options={categoryOptions} value={category} onChange={onCategory} />
      <ChipGroup label="Status" options={statusOptions} value={status} onChange={onStatus} />
    </div>
  )
}
