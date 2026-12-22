import { Link } from 'react-router-dom'
import { DINING_SCHOOLS } from '@/data/dining'
import { ROUTES } from '@/utils/navigation'
import './InfoPage.css'

/** About and credits: what the app is, and whose data, font and design it uses. */
export default function About() {
  return (
    <main className="info-page">
      <section aria-labelledby="about-what">
        <h2 id="about-what">What this is</h2>
        <p>
          Campus Nutrition Planner helps college students plan meals around their classes, see what
          their dining hall is serving, and keep a simple food log. It works without an account;
          signing in keeps your entries in step across your devices.
        </p>
        <p>
          Supported dining halls: {DINING_SCHOOLS.map((school) => school.name).join(', ')}. This is
          an independent, non-commercial student project, not affiliated with or endorsed by these
          schools or their dining services.
        </p>
        <p>
          See <Link to={ROUTES.HELP}>Help</Link> for how targets are calculated and where the
          numbers come from.
        </p>
      </section>

      <section aria-labelledby="about-credits">
        <h2 id="about-credits">Credits</h2>
        <ul>
          <li>
            Common foods: <a href="https://fdc.nal.usda.gov/">USDA FoodData Central</a> (FNDDS
            2021-2023), public domain under CC0.
          </li>
          <li>
            Barcode lookups: <a href="https://world.openfoodfacts.org/">Open Food Facts</a>, data
            under the Open Database License (ODbL).
          </li>
          <li>Dining menus and nutrition: published by each school's dining services.</li>
          <li>AI estimates and meal plans: Claude, by Anthropic.</li>
          <li>
            Typeface: <a href="https://github.com/tokotype/PlusJakartaSans">Plus Jakarta Sans</a> by
            Tokotype, under the SIL Open Font License.
          </li>
          <li>
            Visual design adapted from Paperpillar's Property Management Dashboard UI Kit (Figma
            Community), <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
          </li>
          <li>Nutrient targets: US Dietary Reference Intakes (National Academies, NIH ODS).</li>
        </ul>
      </section>
    </main>
  )
}
