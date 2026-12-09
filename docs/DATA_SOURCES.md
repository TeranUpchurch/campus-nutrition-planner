# Dining data sources

Where the menus and nutrition come from, what each site allows, and what is still to be agreed. Background: AGENT_NOTES issues 39 and 82; plan task Q9. **Review this before adding a school.**

## How menus are fetched

- Only the API server fetches the school sites (`server/src/services/diningService.js`). Browsers never contact them.
- Every request sends `User-Agent: CampusNutritionPlanner/1.0 (+https://campus-nutrition.netlify.app)`, so a dining office can see what is asking and where to find us.
- Pages and feeds are cached for 5 minutes, and a menu is fetched only when a student opens that school and date. There is no background crawling or pre-fetching.
- Only menus, hours and nutrition are kept. Nothing is stored after the cache expires, and no personal data is sent to the schools.
- Detail links found on a page are followed only if they stay on the same site and path (`safeDetailLink`), so a changed page cannot point the server elsewhere.

## Sources

`robots.txt` was checked on 2026-12-07 with one request per host.

| School                    | Dining hall            | What is fetched                                                                       | Format           | `robots.txt` (2026-12-07)                                                                                                                                                                           |
| ------------------------- | ---------------------- | ------------------------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| University of the Pacific | The Marketplace        | `pacific.cafebonappetit.com/cafe/the-marketplace/<date>/`                             | Bon Appétit HTML | WordPress default: only `/wp-admin/`, `/wp-json/` and similar are disallowed. Menu pages are allowed.                                                                                               |
| UT Austin                 | J2 Dining              | `hf-foodpro.austin.utexas.edu/foodpro/data_all_endpoint.php?menu=1`                   | JSON feed        | None (404), so no rules.                                                                                                                                                                            |
| UC Davis                  | Tercero Dining Commons | `housing.ucdavis.edu/dining/dining-commons/tercero/` (one page with the current week) | HTML             | Empty file, so no rules.                                                                                                                                                                            |
| UCLA                      | De Neve Dining         | `dining.ucla.edu/de-neve-dining/?date=<date>` and same-site item detail pages         | HTML             | WordPress default: only `/wp-admin/` is disallowed.                                                                                                                                                 |
| Harvard                   | Annenberg Hall         | `www.foodpro.huds.harvard.edu/foodpro/` menu and detail pages                         | FoodPro HTML     | None (404), so no rules. The link shown to students (`www.dining.harvard.edu`) answered our check with a CDN "Access Denied" (403); it may block non-browser clients, but the app never fetches it. |

`robots.txt` is not permission. It only says which paths automated clients are asked to avoid, and none of these sites asks us to avoid the menu pages.

## Still to do (owner)

| Item                                                                                                                                       | Status                         |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| Read each site's terms of use and record anything about automated access or reuse here.                                                    | Not reviewed                   |
| Ask each dining office for permission or an official feed. Find the contact on the source site; record the date asked and the answer here. | Not asked                      |
| Approve the wording below and decide where it goes (footer, Campus Dining, Log Food).                                                      | Proposed, waiting for approval |
| Keep using school **names only**: no logos, crests or school colours without permission.                                                   | In place                       |

### Proposed wording (not shipped; needs approval)

These touch legal and health messaging, so they wait for the owner (AGENT_PLAN rule):

- Footer: "Menus come from each school's public dining website. Campus Nutrition Planner is not affiliated with or endorsed by these schools."
- Next to allergens and nutrition: "Menus and nutrition can change. Check allergens with dining staff before you eat."

## If a school asks us to stop

1. Remove the school from `shared/diningSchools.js` and its parser from `server/src/services/campusMenuSources.js` in one pull request. Students who saved it are asked to choose a school again on Campus Dining (Log Food starts on the first school); food they logged is kept.
2. Release it as a hotfix (see [OPERATIONS.md](OPERATIONS.md)).
3. Record the request and the date in this file.

## Adding a school

1. Check its `robots.txt` and terms, and record them in the table above **before** writing a parser.
2. Prefer an official JSON feed to HTML.
3. Add a synthetic fixture under `server/tests/fixtures/` (no copied content) and parser tests, like `davis-week.html`.
4. Keep the 5-minute cache and the User-Agent.
