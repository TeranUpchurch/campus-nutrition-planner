import { passwordStrength } from '@shared/passwordStrength'
import './PasswordMeter.css'

/**
 * Password guidance under a new-password field (plan task S8): a 4-step bar,
 * a label and tips. It is advice only; easy-to-guess passwords are refused
 * when the form is sent. `id` is the field's aria-describedby target.
 */
export default function PasswordMeter({ id, password, email, name, hideTips = false }) {
  const { score, label, tips } = passwordStrength(password, { email, name })
  return (
    <div className="password-meter" id={id}>
      {password ? (
        <>
          <div className={`password-meter__bar password-meter__bar--${score}`} aria-hidden="true">
            {[1, 2, 3, 4].map((step) => (
              <span key={step} className={score >= step ? 'is-on' : ''} />
            ))}
          </div>
          <p className="password-meter__label">Strength: {label}</p>
          {/* While the field shows an error, the tips would repeat it. */}
          {(hideTips ? [] : tips).map((tip) => (
            <p key={tip} className="password-meter__tip">
              {tip}
            </p>
          ))}
        </>
      ) : (
        <p className="password-meter__tip">
          Use at least 12 characters. A few unrelated words work well.
        </p>
      )}
    </div>
  )
}
