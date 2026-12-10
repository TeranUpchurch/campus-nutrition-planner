import AppIcon from '@/components/AppIcon'
import { t } from '@/i18n'

/** Star a food to keep it in Saved meals and favorites (plan task M7). */
export default function StarToggle({ entry, starred, onToggle }) {
  return (
    <button
      type="button"
      className="log-food__star"
      aria-pressed={starred}
      onClick={() => onToggle(entry)}
    >
      <AppIcon name="star" size={16} />
      {/* The same word either way: the pressed state says whether it is a favorite. */}
      <span className="log-food__star-label">{t('saved.favorite')}</span>
      <span className="log-food__sr-only"> ({entry.name})</span>
    </button>
  )
}
