import { Link } from 'react-router-dom'
import { ROUTES } from '@/utils/navigation'
import useSyncAvailable from '@/hooks/useSyncAvailable'
import useAiAvailable from '@/hooks/useAiAvailable'
import './InfoPage.css'

/**
 * Help: how targets are worked out and where the numbers come
 * from. Long-form copy, written like a document.
 * Approved by the owner with H8 (2026-12-08); targets moved to current
 * sports-nutrition evidence at the owner's request (2026-12-11). Numbers
 * checked against shared/requirements.js on 2026-12-11. Keep the two in step.
 */
export default function Help() {
  const syncOn = useSyncAvailable()
  const aiOn = useAiAvailable()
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
            Then about 15% less for a weight-loss goal (at most 500 kcal) or about 10% more for a
            gain goal (200 to 400 kcal): slower changes keep more muscle. The target never goes
            below 1,200 kcal (female), 1,500 kcal (male) or 1,350 kcal (prefer not to say). Under
            18, weight-loss targets are not offered.
          </dd>
          <dt>Protein</dt>
          <dd>
            Set per kg of body weight from current research rather than the 0.8 g/kg minimum: 1.0
            g/kg when mostly sitting, rising to 1.6 g/kg for very active days. Strength and
            team-sport training use at least 1.6 g/kg, where muscle gains level off in studies, and
            endurance training at least 1.4. A weight-loss goal raises it (1.4, or 1.8 to 2.0 when
            training) to protect muscle; the high-protein focus uses 2.0, age 65 and over at least
            1.2, and keto at most 1.6. It is capped at 35% of your calories (40% when losing weight,
            25% for keto or the lower-carb focus).
          </dd>
          <dt>Fat and carbs</dt>
          <dd>
            For endurance and team-sport training, carbohydrate comes first, set per kg of body
            weight by how hard you train (3 to 8 g/kg, the lower end of sports-nutrition ranges),
            and fat takes the rest. Otherwise about 30% of calories come from fat (20% to 35%,
            depending on your focus; the lower-carb focus and the keto pattern are higher), and the
            rest from carbohydrates. Fat stays at 20% of calories or more.
          </dd>
          <dt>Your own targets</dt>
          <dd>
            On your profile you can set your own calories, protein, carbs or fat, for example
            numbers from a coach, doctor or dietitian. Any you leave blank stay calculated, and
            calculated macros adjust to fit the ones you set. Calories can be set up to 6,000 kcal,
            but not below the minimum above for your sex, and under 18 not below your calculated
            maintenance calories.
          </dd>
          <dt>Research behind these</dt>
          <dd>
            International Society of Sports Nutrition position stand on protein (2017); the joint
            position of the American College of Sports Medicine, the Academy of Nutrition and
            Dietetics and Dietitians of Canada (2016); Morton and others, British Journal of Sports
            Medicine (2018); the PROT-AGE study group (2013). Targets are for healthy people. With a
            medical condition such as kidney disease, during pregnancy, or with a history of
            disordered eating, check with a doctor or registered dietitian before following them.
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
          {aiOn && (
            <li>
              <strong>AI estimates and AI meal plans:</strong> Claude, by Anthropic, for signed-in
              students. Only what you type (or the menu and your goals, for plans) is sent.
              Estimates are approximate, so check each one before you add it.
            </li>
          )}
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
          {syncOn
            ? 'Your entries from the last 90 days are saved to your account, so they show up on any device where you sign in. Meal plans stay on each device.'
            : 'They do not sync between devices yet.'}{' '}
          You can download a copy from your <Link to={ROUTES.PROFILE}>profile</Link>. An account
          also stores your name, email, a secure password hash and your sign-in sessions.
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
