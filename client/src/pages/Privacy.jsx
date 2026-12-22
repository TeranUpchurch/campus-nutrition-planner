import { Link } from 'react-router-dom'
import useSyncAvailable from '@/hooks/useSyncAvailable'
import { ROUTES } from '@/utils/navigation'
import './InfoPage.css'

// The date this text took effect. Change it whenever the policy changes, and
// note the change in the app (see "Changes" below). Sources for each statement
// are in docs/PRIVACY_NOTES.md.
const PRIVACY_EFFECTIVE = 'December 17, 2026'

/**
 * Privacy, from the owner-approved docs/PRIVACY_NOTES.md.
 * The sync section appears only while the server has sync switched on.
 */
export default function Privacy() {
  const syncAvailable = useSyncAvailable()
  return (
    <main className="info-page">
      <p>
        Campus Nutrition Planner helps you plan meals from your campus dining menu, log what you
        eat, and see your daily nutrition. This page explains what information the app uses, where
        it is kept, and how to remove it.
      </p>
      <p>
        This is a student project with no support inbox. Everything on this page you can do yourself
        in the app, including deleting your account.
      </p>

      <section aria-labelledby="privacy-guest">
        <h2 id="privacy-guest">You can use it without an account</h2>
        <p>
          Without signing in, everything you enter is kept <strong>in this browser only</strong>:
          your profile, food log, schedule, meal plans, saved foods, water, notes, weight and
          activity. To make a meal plan, your profile, schedule and that day&rsquo;s food log are
          sent to our server, which works out the plan from the menu and does not keep them.
        </p>
      </section>

      <section aria-labelledby="privacy-account">
        <h2 id="privacy-account">If you create an account</h2>
        <p>We keep:</p>
        <ul>
          <li>
            <strong>Your name, email address and a scrambled form of your password</strong> (a
            one-way hash; we cannot read your password).
          </li>
          <li>
            <strong>Sign-in sessions:</strong> a random code in a cookie so you stay signed in. A
            session ends after 7 days, when you sign out, or when you use &ldquo;Sign out
            everywhere&rdquo;. You can be signed in on up to 10 devices at once.
          </li>
        </ul>
      </section>

      {syncAvailable && (
        <section aria-labelledby="privacy-sync">
          <h2 id="privacy-sync">Syncing between your devices</h2>
          <p>
            When you are signed in, the entries you make are saved to your account so they show up
            on your other devices: your profile, food log, exercise, saved foods, schedule, water,
            notes, weight and weight unit. <strong>Meal plans are not synced</strong> and stay on
            each device.
          </p>
          <ul>
            <li>
              Dated entries (food, exercise, water, notes, weight) are kept on our server for{' '}
              <strong>90 days</strong>, then removed from the server. They stay in your browser.
            </li>
            <li>
              You can see when your entries last synced, and you can{' '}
              <strong>delete the server copy</strong> at any time in Profile → Account →
              &ldquo;Delete my synced data&rdquo;.
            </li>
            <li>
              When you delete an entry, the deletion is kept for 90 days so your other devices also
              remove it, then it is erased.
            </li>
          </ul>
        </section>
      )}

      <section aria-labelledby="privacy-ai">
        <h2 id="privacy-ai">AI features (Claude, by Anthropic)</h2>
        <p>
          Some features send information to Anthropic&rsquo;s Claude AI, which returns an answer.
          They only run when you use them:
        </p>
        <ul>
          <li>
            <strong>AI food estimates:</strong> the text you type (for example &ldquo;a turkey
            sandwich and an apple&rdquo;) is sent to estimate its nutrition. Don&rsquo;t include
            your name or other personal details. A notice says this before you use it.
          </li>
          <li>
            <strong>AI meal plans</strong> (when turned on): your daily nutrition targets, eating
            pattern, health focus, meal times and today&rsquo;s menu items are sent so Claude can
            choose among the menu options. Your name, email, age and weight are not sent.
          </li>
        </ul>
        <p>
          Anthropic handles this under its{' '}
          <a href="https://www.anthropic.com/legal/commercial-terms">Commercial Terms</a> and{' '}
          <a href="https://www.anthropic.com/legal/privacy">Privacy Policy</a>. It does not use what
          the app sends to train its models, and it deletes it within <strong>30 days</strong>{' '}
          (longer only if its safety systems flag a request as breaking its usage policy, up to 2
          years).
        </p>
      </section>

      <section aria-labelledby="privacy-services">
        <h2 id="privacy-services">Other services the app uses</h2>
        <ul>
          <li>
            <strong>Hosting:</strong> the website is served by Netlify, the server runs on Render,
            and account data is stored in MongoDB Atlas. The server and the database both run in
            Oregon, US.
          </li>
          <li>
            <strong>Dining menus</strong> come from each school&rsquo;s public dining website. Our
            server fetches them; your information is not sent.
          </li>
          <li>
            <strong>Barcode lookups</strong> send only the barcode number to Open Food Facts, from
            our server.
          </li>
          <li>
            <strong>No ads, no analytics or tracking scripts, and no third-party fonts.</strong> The
            typeface is served from our own site.
          </li>
        </ul>
      </section>

      <section aria-labelledby="privacy-logs">
        <h2 id="privacy-logs">Server logs</h2>
        <p>
          Our server writes a short log line for each request: the time, the page path (without what
          you searched for), the response code and how long it took. Logs contain{' '}
          <strong>no names, emails, IP addresses, search text or cookies</strong>. Rate limits use a
          scrambled form of your connection address that cannot be turned back into it and is not
          kept between restarts. Our host keeps these logs for <strong>7 days</strong>, then deletes
          them.
        </p>
      </section>

      <section aria-labelledby="privacy-choices">
        <h2 id="privacy-choices">Your choices</h2>
        <ul>
          <li>
            <strong>Download your data:</strong> <Link to={ROUTES.PROFILE}>Profile</Link> →
            &ldquo;Download my data&rdquo; gives you a copy of everything this browser holds
            {syncAvailable && ' (and the synced copy)'}.
          </li>
          <li>
            <strong>Remove it from a browser:</strong> when you sign out, tick &ldquo;Also remove my
            entries from this browser&rdquo;. Useful on shared computers.
          </li>
          {syncAvailable && (
            <li>
              <strong>Delete the synced copy:</strong> Profile → Account → &ldquo;Delete my synced
              data&rdquo;.
            </li>
          )}
          <li>
            <strong>Delete your account:</strong> Profile → Account → &ldquo;Delete my
            account&rdquo; (asks for your password) deletes your account, the entries saved to it
            and every sign-in straight away, and removes that account&rsquo;s entries from the
            browser you use. Other browsers keep their own copy until you remove it there.
          </li>
        </ul>
      </section>

      <section aria-labelledby="privacy-minors">
        <h2 id="privacy-minors">Students under 18</h2>
        <p>
          The app is meant for university students <strong>18 and over</strong>. If you are under
          18, please don&rsquo;t create an account; without one, nothing you enter is kept on our
          server. The app also never offers a &ldquo;Lose weight&rdquo; goal to anyone whose profile
          age is under 18.
        </p>
      </section>

      <section aria-labelledby="privacy-health">
        <h2 id="privacy-health">Health information</h2>
        <p>
          Nutrition targets are general estimates from public guidelines (US Dietary Reference
          Intakes), not medical advice; <Link to={ROUTES.HELP}>Help</Link> explains how they are
          worked out. If food, weight or exercise worries you, your campus health or counseling
          service can help.
        </p>
      </section>

      <section aria-labelledby="privacy-changes">
        <h2 id="privacy-changes">Changes</h2>
        <p>
          <strong>Effective:</strong> {PRIVACY_EFFECTIVE}. If this page changes, the date above
          changes with it, and any change to what we collect or share is also noted in the app.
        </p>
      </section>
    </main>
  )
}
