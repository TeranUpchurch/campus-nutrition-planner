import { Link } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import { chosenDiningSchool } from '@/data/dining'
import { isProfileComplete } from '@shared/profile'
import { ROUTES } from '@/utils/navigation'
import './PlanSetup.css'

/**
 * What a plan needs, as a short checklist with what is already done
 * (docs/UX_PLAN.md, U6). Shown until the plan can be made and a school is
 * chosen; before that, plans fall back to the first school in the list.
 */
export default function PlanSetup({ planner, ready, id }) {
  const school = chosenDiningSchool()
  const targetsDone = isProfileComplete(planner.profile)
  const classes = planner.events?.length ?? 0
  if (ready && school) return null
  const steps = [
    {
      key: 'school',
      done: Boolean(school),
      title: 'Your dining hall',
      text: school ? school.name : 'Not chosen yet',
      to: ROUTES.DINING,
      action: school ? 'Change' : 'Choose',
    },
    {
      key: 'targets',
      done: targetsDone,
      title: 'Your targets',
      text: targetsDone ? 'Set' : 'Add your age, sex, height and weight',
      to: ROUTES.PROFILE,
      action: targetsDone ? 'Edit' : 'Add',
    },
    {
      key: 'classes',
      done: classes > 0,
      title: 'Your classes (optional)',
      text: classes > 0 ? `${classes} saved` : 'So meals fit around them',
      to: ROUTES.SCHEDULE,
      action: classes > 0 ? 'Edit' : 'Add',
    },
  ]
  const needed = [!school && 'choose your dining hall', !targetsDone && 'add your targets'].filter(
    Boolean,
  )
  return (
    <section className="plan-setup" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`}>Before your plan</h3>
      {/* The plan button points here (aria-describedby), so it says what is missing. */}
      <p id={id} className="plan-setup__summary">
        {needed.length
          ? `To make a plan, ${needed.join(' and ')}.`
          : 'Ready when you are. Classes are optional.'}
      </p>
      <ol>
        {steps.map((step) => (
          <li key={step.key} className={step.done ? 'plan-setup__done' : undefined}>
            <span className="plan-setup__mark" aria-hidden="true">
              {step.done ? <AppIcon name="check" size={16} /> : null}
            </span>
            <span className="plan-setup__text">
              <strong>{step.title}</strong>
              <span>
                {step.done ? <span className="plan-setup__hidden">Done: </span> : null}
                {step.text}
              </span>
            </span>
            <Link to={step.to} aria-label={`${step.action}: ${step.title}`}>
              {step.action}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
