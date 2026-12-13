import AppIcon from '@/components/AppIcon'
import { CUP_ML, WATER_MAX_CUPS, cupsOn } from '@shared/water'
import { isLoggableDay } from '@/data/logDay'
import { useWater } from '@/hooks/useWater'
import { formatNumber } from '@shared/locale'
import './WaterTracker.css'
import { t } from '@/i18n'

/**
 * Cups of water on the day shown (plan task M8), on the Dashboard and Log Food.
 * Minus is the undo. No goal is shown: goal wording waits for the owner (Phase H).
 */
export default function WaterTracker({ date, today, id = 'water', className = '' }) {
  const { days, storageWarning, change } = useWater()
  const cups = cupsOn(days, date)
  const loggable = isLoggableDay(date, today)
  return (
    <section className={`water ${className}`} aria-labelledby={`${id}-heading`}>
      <div className="water__heading">
        <span className="water__icon">
          <AppIcon name="drop" size={18} />
        </span>
        <h2 id={`${id}-heading`}>{t('water.heading')}</h2>
      </div>
      <div className="water__controls">
        <button
          type="button"
          onClick={() => change(date, -1, today)}
          disabled={!loggable || cups === 0}
          aria-label={t('water.remove')}
        >
          <span aria-hidden="true">−</span>
        </button>
        <p className="water__count" aria-live="polite">
          <strong>{t('water.cups', { count: cups })}</strong>
          <span>{t('water.ml', { amount: formatNumber(cups * CUP_ML) })}</span>
        </p>
        <button
          type="button"
          onClick={() => change(date, 1, today)}
          disabled={!loggable || cups >= WATER_MAX_CUPS}
          aria-label={t('water.add')}
        >
          <span aria-hidden="true">+</span>
        </button>
      </div>
      {storageWarning && (
        <p className="water__warning" role="alert">
          {storageWarning}
        </p>
      )}
    </section>
  )
}
