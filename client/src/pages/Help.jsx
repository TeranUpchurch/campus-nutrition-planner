import { Link } from 'react-router-dom'
import { ROUTES } from '@/utils/navigation'
import useSyncAvailable from '@/hooks/useSyncAvailable'
import { t } from '@/i18n'
import './InfoPage.css'

/**
 * Help (plan task Q15): how targets are worked out and where the numbers come
 * from. Long-form copy lives here rather than in i18n keys, like a document.
 * Approved by the owner with H8 (2026-12-08); numbers checked against
 * shared/requirements.js on 2026-12-09. Keep the two in step.
 */
export default function Help() {
  const syncOn = useSyncAvailable()
  return (
    <main className="info-page">
      <section aria-labelledby="help-targets">
        <h2 id="help-targets">How your daily targets are calculated</h2>
        <p>
          Targets come from your <Link to={ROUTES.PROFILE}>profile</Link>. Without one, general
          adult values are used. They are estimates for planning, not medical advice.
        </p>
        <dl className="info-page__facts">
          <dt>Calories</dt>
          <dd>
            Your resting energy (the Mifflin-St Jeor equation, from age, sex, height and weight),
            times your activity level (1.2 for mostly sitting up to 1.9 for very hard training).
            Then about 500 kcal less for a weight-loss goal or 300 kcal more for a gain goal. The
            target never goes below 1,200 kcal (female), 1,500 kcal (male) or 1,350 kcal (prefer not
            to say). Under 18, weight-loss targets are not offered.
          </dd>
          <dt>Protein</dt>
          <dd>
            0.8 g per kg of body weight, more for very active days, vegetarian or vegan eating, and
            the high-protein focus (up to 1.6 g per kg). It is capped at 35% of your calories (25%
            for keto or the lower-carb focus).
          </dd>
          <dt>Fat and carbs</dt>
          <dd>
            About 30% of calories from fat (20% to 35%, depending on your focus; the lower-carb
            focus and the keto pattern are higher), and the rest from carbohydrates.
          </dd>
          <dt>Vitamins and minerals</dt>
          <dd>
            The US Dietary Reference Intakes for your age and sex. "Prefer not to say" uses the
            average of the female and male values. Vegetarian and vegan targets for iron and zinc
            (and flexitarian targets for iron) are raised because plant sources are absorbed less
            well, and the low-sodium focus sets sodium to 1,500 mg.
          </dd>
        </dl>
      </section>

      <section aria-labelledby="help-sources">
        <h2 id="help-sources">Where the nutrition numbers come from</h2>
        <ul>
          <li>
            <strong>Dining hall foods:</strong> the menus and nutrition each school publishes. When
            a school does not publish an amount, it is shown as unknown, never as zero.
          </li>
          <li>
            <strong>Common foods:</strong> USDA FoodData Central (FNDDS 2021-2023).
          </li>
          <li>
            <strong>Barcodes:</strong> Open Food Facts, a database anyone can edit. Check the
            numbers against the package.
          </li>
          <li>
            <strong>AI estimates and AI meal plans:</strong> Claude, by Anthropic, for signed-in
            students. Only what you type (or the menu and your goals, for plans) is sent. Estimates
            are approximate, so check each one before you add it.
          </li>
          <li>
            <strong>Manual entries:</strong> whatever you type in.
          </li>
        </ul>
      </section>

      <section aria-labelledby="help-data">
        <h2 id="help-data">Where your entries are kept</h2>
        <p>
          Your food log, profile, schedule, notes, water, weight and activity are saved in this
          browser, separately for each account and for guests.{' '}
          {syncOn ? t('sync.note') : 'They do not sync between devices yet.'} You can download a
          copy from your <Link to={ROUTES.PROFILE}>profile</Link>. An account also stores your name,
          email, a secure password hash and your sign-in sessions.
        </p>
      </section>

      <section aria-labelledby="help-support">
        <h2 id="help-support">Questions about food, weight or health</h2>
        <p>
          This app is a planning tool, not medical advice. If food, weight or exercise worries you,
          campus health services, a doctor or a registered dietitian can help.
        </p>
      </section>
    </main>
  )
}
