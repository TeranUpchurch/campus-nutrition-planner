# Making the everyday flow clearer (UX plan)

> Historical: this plan shipped in December 2026 (releases #11 and #15). Kept for the
> reasoning behind the flow; the code is the source of truth.

The owner asked (2026-12-09) for the site to be more intuitive: a smoother,
more guided standard flow, buttons in an order that makes sense, tested, and
based on what is known to work. This is the working plan; each phase ships as
its own PR into `dev`.

## What a student is trying to do

The daily loop, in the order it happens:

1. **What's on at my dining hall?** (Dining)
2. **Log what I ate.** (Log)
3. **How am I doing today?** (Home)
4. Occasionally: **plan the rest of my day or week** (Plan), which needs
   targets (Profile) and, optionally, class times (Schedule).

Everything else (trends, weight, water, notes, micronutrients) is secondary:
useful, but it should not compete with the loop for attention.

## What the walkthrough found (fresh guest, 375 px and 1280 px)

Screenshots of every page as a first-time visitor, 2026-12-09.

| #   | Where      | Problem                                                                                                                                                                                                |
| --- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| U1  | Navigation | Six tabs (Home, Plan, Dining, Log, Schedule, Profile). The order doesn't follow the loop: Plan, which needs setup, comes before Dining and Log. Six is over the 3–5 that phone tab bars are meant for. |
| U2  | Home       | The same calories/protein/carbs/fat appear twice (four cards, then the "Daily nutrition" panel). The action ("Today's meals", where you add food) sits below both.                                     |
| U3  | Home       | A new visitor is asked for their profile twice: the Get started card, then "Your personal metrics: complete profile" right below.                                                                      |
| U4  | Home       | Four micronutrient groups full of zeros on a day with nothing logged.                                                                                                                                  |
| U5  | Dining     | Two school pickers on a first visit: a search box with "View dining", and a list of school cards below it.                                                                                             |
| U6  | Plan       | A new visitor sees a greyed-out "Refresh this day" button and one sentence saying what's missing. It doesn't show what's already done, or which step is optional.                                      |
| U7  | Log        | An empty "Recent foods" card ("Foods you log will appear here") sits above the food search, pushing the search below the fold on phones.                                                               |
| U8  | Header     | Five round icon buttons on phones (food search, calendar, profile, Sign in, theme). Three repeat the tab bar: search opens Dining, the person icon opens Profile, the calendar opens Schedule.         |
| U9  | Log        | Before you can search, the page asks for the date (picker and week strip) and the meal. On a phone the search starts about a screen down.                                                              |
| U10 | Plan       | The first button says "Refresh this day" even when there's no plan yet; the AI checkbox and its privacy text come before the plan itself.                                                              |

## What the guidance says

- **Tab bars:** Material Design and Apple both recommend **3–5 top-level
  destinations of equal importance**, consistent on every screen; more belong
  elsewhere (a page link or a menu).
  [Android: layouts and navigation patterns](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns)
- **Onboarding:** Nielsen Norman Group's advice is to make the interface itself
  usable before adding onboarding screens, and to keep any onboarding short and
  skippable. [NN/g: mobile app onboarding](https://www.nngroup.com/articles/mobile-app-onboarding/)
- **Empty states and progressive disclosure:** a first-run screen should give
  one clear next step, not an empty frame; show details when they become
  useful, not before. [Smashing: empty states in onboarding](https://smashingmagazine.com/2017/02/user-onboarding-empty-states-mobile-apps)
- **Food logging:** people mostly eat from a small set of repeat foods, so
  recent and favourite foods are the fastest path, and every extra tap before
  search costs adherence. Logging friction is the main reason people stop
  ([UW study of food journals, 2015](https://washington.edu/news/?p=36478)).
- **One primary action per screen**, placed where the eye lands first, with
  secondary actions visually quieter.

## Phases

### Phase 1 (done, PR #9): structure

- **U1:** tab bar in loop order, five tabs: **Home, Dining, Log, Plan,
  Profile**. Schedule leaves the bar; it stays one tap away from Plan (setup
  checklist and a link), from Profile, and from the header's calendar button.
- **U2/U3/U4, Home:** action first. Order: Get started (new visitors) → day and
  water → the four totals with "Your targets" and "Trends" links → Today's
  meals. The duplicate "Daily nutrition" panel goes; "Your personal metrics"
  only shows once the Get started card is gone; micronutrients only show on a
  day with food logged.
- **U5, Dining:** on a first visit, only the school cards; the search picker
  appears once a school is chosen (to change it).
- **U6, Plan:** a short setup checklist (school ✓, targets, classes
  optional) instead of one sentence.
- **U7, Log:** the Recent foods card only appears once there is something in it.

### Phase 2 (PR after #9): the logging path and header

- **U9, Log:** the meal is four one-tap choices instead of a dropdown (still
  chosen from the time of day), and the day is one compact row: the week strip
  stays on Home. The food search moves up by about the strip's height.
- **U8, header:** the profile button is gone (Profile is in the navigation on
  every screen size), and on phones the food search link is hidden (the Dining
  tab is right below). Calendar (Schedule), Sign in and theme stay.
- **U10, Plan:** the button says "Make my plan" until there is a plan, then
  "Refresh this day". Guests, who can't use AI, see one "Sign in for AI meal
  plans" link instead of a disabled box and its paragraph; signed-in students
  keep the box with the notice next to it, because it says what the AI
  receives (S9).

### Phase 2b: a returning student (2026-12-10)

A second walkthrough, with a school and profile already set, food logged, at
375 px. New findings:

| #   | Where    | Problem                                                                                                                                                       |
| --- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U11 | Profile  | "Save profile" is about four screens down on a phone: restrictions and the target tiles drop to one column. Changing your weight means a long scroll to save. |
| U12 | Dining   | With a school chosen, the full school picker and a prominent "Reload menu" button still sit above the menu; the first food is about 1,200 px down.            |
| U13 | Schedule | An empty week shows the "empty" message and then seven "No events scheduled" cards.                                                                           |

Fixes:

- **U11:** restrictions and targets keep two columns on phones (one column
  only under 360 px), and Save/Clear stick just above the tab bar while you
  are in the form.
- **U12:** the picker folds into "University of the Pacific · Change school"
  (focus moves into the box, and back on Cancel); "Reload menu" becomes a
  quiet text button.
- **U13:** an empty week is just the message; a free day in a week with
  events is one short row.

Checked and fine: after "Select" focus moves to the serving size, and after
"Add" back to the search, so keyboard users don't get lost.

### Phase 2c: accounts (2026-12-10)

Walkthrough of sign-up, sign-in, the signed-in header, Profile → Account and
the sign-out dialog at 375 px.

| #   | Where            | Problem                                                                                                                          |
| --- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| U14 | Header, Profile  | The Account section is at the very bottom of Profile, and nothing points to it: the avatar and name in the header are not links. |
| U15 | Account          | "Change password" is always open: three empty password fields for something rarely done.                                         |
| U16 | Account          | "Delete my synced data" (destructive) comes second, above changing your password and signing out everywhere.                     |
| U17 | Sign-up, sign-in | After signing up or in, the app opens with no confirmation that it worked.                                                       |

Fixes:

- **U14:** the header avatar and name link to `/profile#account`, which
  scrolls to the Account heading and focuses it; signed-in Profile has an
  "Account, sync and password ↓" link at the top.
- **U15:** "Change your password" opens the form (focus to the first field);
  Cancel or a successful change folds it again, focus back on the button, and
  "Password changed" stays visible.
- **U16:** order is sync, change password, sign out everywhere, then delete
  synced data.
- **U17:** a toast, "Account created. Welcome, {name}." or "Signed in. Welcome
  back, {name}.", only right after signing in on that page.

Considered, not done: dropping "Confirm password" on sign-up. Guidance favours
one password field with a Show toggle (already there), but it's a change to an
approved security flow and its tests; worth revisiting after the student round.

### Phase 2d: when the menu or the network fails (2026-12-10)

Walkthrough at 375 px with the dining menu answering 503, the API unreachable,
and the device going offline mid-use.

| #   | Where      | Problem                                                                                                                           |
| --- | ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| U18 | Every page | With the server unreachable, guests (who never signed in) were told "We could not check your account", in a red error style.      |
| U19 | Every page | Going offline showed nothing, though logging keeps working offline; students had no way to know their entries were safe.          |
| U20 | Log        | When common foods or the dining menu failed, the only options were Try again and "View campus dining", which needs the same menu. |
| U21 | Dining     | A failed menu showed "Reload menu" and the error's "Try again" side by side, doing the same thing.                                |

Fixes:

- **U18:** the notice now says "We can't reach the server right now, so
  sign-in and dining menus may not work. Anything you log is still saved in
  this browser." in a calm (accent) style; red stays for real account errors
  such as a failed sign-out.
- **U19:** an offline note ("You're offline. You can keep logging…") appears
  while the browser reports no connection and goes away on reconnect; the
  server notice is held back meanwhile so there is one message, not two.
- **U20:** both failures offer "Enter it yourself", which opens manual entry.
- **U21:** "Reload menu" is hidden while the error and its Try again show.

Checked and fine: the Plan page keeps the last plan and says the saved menu
could not be checked; dining's own error message names the problem.

Not done: a full offline mode (service worker, issue 46) stays parked.

### Phase 2e: spacing (2026-12-09)

Owner: "blocks are weirdly spaced and unintuitive". Audit at 375 and 1280 px,
plus a measurement of the gaps between every page's top-level blocks: they
ran 0, 12, 14, 16, 20, 22 and 24 px, because each block set its own margins
and the CSS used about 30 different spacing values.

Guidance used: an 8-point scale (Material Design's 8 dp baseline grid), 16 px
phone margins and 16-24 px card padding (common across design systems),
smaller gaps inside a group than between groups (proximity), and the food
diary pattern of MyFitnessPal and Cronometer: one vertical record, lists as
rows with dividers rather than many floating boxes.

**The rule now:** three spacing roles in `styles/index.css`. Use them, not
one-off pixels:

| Token         | Phone (≤700 px) | Wider | Use                                          |
| ------------- | --------------- | ----- | -------------------------------------------- |
| `--page-gap`  | 16 px           | 24 px | between a page's top-level blocks            |
| `--card-pad`  | 20 px           | 24 px | inside a card                                |
| `--stack-gap` | 12 px           | 12 px | heading to content; a block and its own note |

Pages (Dashboard, Dining, Log, Meal Plan, Profile, Trends, Weight) lay out
their top-level blocks with `gap: var(--page-gap)` in `page-theme.css`; their
children carry no vertical margins.

| #   | Where        | Problem                                                                                                                               |
| --- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| U22 | Every page   | Gaps between blocks ran 0-24 px with no pattern (Log: the meal panel touched the card below it).                                      |
| U23 | Home         | Totals note and two links stacked loosely (about 40 px apart); on laptops the Water card left half a row empty.                       |
| U24 | Home, Trends | Four vitamin/mineral groups were four tall cards (about 85 px each) for one line of text.                                             |
| U25 | Profile      | Form headings sat on the card's top edge, offset from the content; on laptops Lifestyle sat a double gap below Body metrics.          |
| U26 | Dining       | "Reload menu" text indented 12 px; 56 px before the hours card (a leftover margin); cards ending in a disclosure looked bottom-heavy. |

Fixes: the page rhythm (U22); totals, note and links as one block with the
links on the note's line, day and water filling the row (U23); one card of
rows with dividers, two columns on wide screens, flat inside Trends' card
(U24); headings inside the padding, first row sized to its card (U25); the
button flush with the text, last margins removed, less padding under a final
disclosure (U26).

Not done: converting every remaining one-off value in older component CSS to
the tokens. That's a large change with little visible gain; convert a file when
it's next edited.

### Phase 2f: visual polish (2026-12-09)

Owner: "continue making the site look better and arranging things more nicely
... up to modern top tier standards". Audit of every page at 375 and 1280 px,
light and dark, with three foods logged, compared with how leading trackers
(MacroFactor, MyFitnessPal, Cronometer, Lifesum) present a day: one summary
with calories as the headline and macros beside it, a diary of compact rows
where actions stay quiet, whole calories, and a native-style top bar on phones.

| #   | Where              | Problem                                                                                                                                     | Fix                                                                                                                       |
| --- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| U27 | Home, Trends       | Calories and macros were four equal cards (two rows on phones); no headline number. The Water card left a ragged gap beside the day picker. | One summary card: calories with a ring, macros as bars beside it (below on phones). Water matches the day card's height.  |
| U28 | Every page, phones | The three header buttons floated on their own row under the title; phones had no app mark.                                                  | Top bar: app mark on the left, buttons on the right, then the title. Wider screens drop the repeated app name (side bar). |
| U29 | Log                | Recent foods were bordered boxes with three stacked buttons; each diary entry was about 200 px with pill buttons and a source badge.        | Recent foods and diary entries are rows with dividers; actions are quiet text buttons and an icon-only star.              |
| U30 | Home, Log, Plan    | Totals showed "647.16 kcal" and "110.13 g", against the app's own rule of whole calories.                                                   | One formatter: whole calories, one decimal from 10 g, two below ("0.93 g").                                               |
| U31 | Dining, laptops    | Hours sat in the left column ahead of the menu; filters took three rows.                                                                    | Menu on the left as the main column, hours and notes on the right; search beside the dietary label.                       |

Also: target numbers on Profile get thousands separators ("1,000 mg"), and the
Home profile summary shows age, height and weight for profiles stored as text.

Not done: showing the calorie summary above Water on phones. Doing it with CSS
order would make keyboard focus jump down and back up; it needs a layout change
to the Home markup, best decided after the student round.

### Phase 3: check with students

Run the H11 round (`docs/USABILITY_TEST.md`) after Phase 2 and fix what 3 or
more of the 5 students trip on. Their results outrank this plan.

## Not planned

- Multi-screen onboarding or tours (guidance above: fix the interface
  instead).
- A new design system or visual restyle: this is about structure and order.
