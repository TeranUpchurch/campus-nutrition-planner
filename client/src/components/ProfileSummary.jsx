import { Link } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import { ACTIVITY_LEVELS, GOAL_OPTIONS, SEX_OPTIONS, isProfileComplete } from '@/data/profile'
import { formatAmount } from '@/data/foodLog'
import { ROUTES } from '@/utils/navigation'

export default function ProfileSummary({ profile }) {
  const complete = isProfileComplete(profile)
  const labelFor = (options, value) =>
    options.find((option) => option.value === value)?.label || 'Not set'
  const metrics = complete
    ? [
        ['Age', `${formatAmount(Number(profile.age))} years`],
        ['Sex', labelFor(SEX_OPTIONS, profile.sex)],
        ['Height', `${formatAmount(Number(profile.heightCm))} cm`],
        ['Weight', `${formatAmount(Number(profile.weightKg))} kg`],
        ['Activity', labelFor(ACTIVITY_LEVELS, profile.activityLevel)],
        ['Weight goal', labelFor(GOAL_OPTIONS, profile.goal)],
      ]
    : []

  return (
    <section className="dashboard__profile" aria-labelledby="profile-summary-heading">
      <div className="dashboard__panel-heading">
        <h2 id="profile-summary-heading">Your personal metrics</h2>
        <Link to={ROUTES.PROFILE}>
          {complete ? 'Edit profile' : 'Complete profile'} <AppIcon name="arrow" size={15} />
        </Link>
      </div>
      <p className="dashboard__panel-note">
        {complete
          ? 'Your saved profile shapes your daily nutrition targets.'
          : 'Add your age, sex, height, and weight to personalize your daily targets. General targets apply until your profile is complete.'}
      </p>
      {complete && (
        <dl className="dashboard__profile-metrics">
          {metrics.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
