# Dining data sources

Where the menus and nutrition come from, what each site allows, and what is still to be agreed. Background: AGENT_NOTES issues 39 and 82; plan task Q9. **Review this before adding a school.**

## How menus are fetched

- Only the API server fetches the school sites (`server/src/services/diningService.js`). Browsers never contact them.
- Every request sends `User-Agent: CampusNutritionPlanner/1.0 (+https://campus-nutrition.netlify.app)`, so a dining office can see what is asking and where to find us.
- Pages and feeds are cached for 5 minutes, and a menu is fetched only when a student opens that school and date. Hosts whose `robots.txt` sets a `Crawl-delay` get that pause between requests. There is no background crawling or pre-fetching.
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

### Added 2026-12-11

`robots.txt` was checked on 2026-12-10 and 2026-12-11 with one request per host, and each source was read once to confirm it works with the server's own client (Node `fetch` and the User-Agent above).

| School                                                                                            | Dining hall                                        | What is fetched                                                                                                                                            | Format           | `robots.txt`                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MIT                                                                                               | Maseeh Hall                                        | `mit.cafebonappetit.com/cafe/the-howard-dining-hall-at-maseeh/<date>/`                                                                                     | Bon Appétit HTML | WordPress default (only `/wp-admin/`, `/wp-json/` and similar). Menu pages allowed.                                                                                                                 |
| University of Pennsylvania                                                                        | 1920 Commons                                       | `university-of-pennsylvania.cafebonappetit.com/cafe/1920-commons/<date>/`                                                                                  | Bon Appétit HTML | Same as MIT.                                                                                                                                                                                        |
| Vassar, Wesleyan, Reed, Macalester, St. Olaf, Pitzer, Scripps, Whitman, Lewis & Clark, Willamette | One main hall each (see `shared/diningSchools.js`) | `<school>.cafebonappetit.com/cafe/<hall>/<date>/`                                                                                                          | Bon Appétit HTML | Same as MIT on every host.                                                                                                                                                                          |
| Purdue University                                                                                 | Ford Dining Court                                  | `api.hfs.purdue.edu/menus/v2/locations/Ford/<date>`; a food's nutrition from `/menus/v2/items/<id>` when opened                                            | JSON API         | `User-agent: *` with an empty `Allow:`, so no rules.                                                                                                                                                |
| Princeton University                                                                              | Whitman & Butler Colleges                          | `menus.princeton.edu/dining/_Foodpro/online-menu/menuDetails.asp` for the hall and date                                                                    | FoodPro HTML     | None (404), so no rules.                                                                                                                                                                            |
| UC Berkeley                                                                                       | Crossroads                                         | `dining.berkeley.edu/wp-content/uploads/menus-exportimport/Crossroads_<yyyymmdd>.xml` (the file the menus page itself reads)                               | XML export       | Empty file, so no rules.                                                                                                                                                                            |
| UMass Amherst                                                                                     | Worcester Dining Commons                           | `www.umassdining.com/foodpro-menu-ajax?tid=1&date=<mm/dd/yyyy>` (the feed the menu page itself reads)                                                      | JSON             | Drupal default (only `/core/`, `/profiles/`, README files and similar).                                                                                                                             |
| University of Maryland                                                                            | Yahentamitsi Dining Hall                           | `nutrition.umd.edu/?locationNum=19&dtdate=<mm/dd/yyyy>`; a food's FoodPro label (`/label.aspx`) when opened                                                | FoodPro HTML     | None (404), so no rules. The page does not name its date, but answers each date separately and returns nothing for a date it cannot read.                                                           |
| UC San Diego                                                                                      | 64 Degrees                                         | `hdh-web.ucsd.edu/dining/apps/diningservices/Restaurants/Venue_V3?locId=2&locDetID=37&dayNum=<0-6>`; a food's `Nutrition/Nutritionfacts2` page when opened | HTML             | None (404), so no rules. The page lists the date of each day number, and the menu is shown only when that date is the one asked for.                                                                |
| Boston University                                                                                 | Warren Towers                                      | `www.bu.edu/dining/location/warren/?menu_day=<date>` (the day fragment the location page itself loads)                                                     | HTML             | Allows `/dining/`, with `Crawl-delay: 15`. The server leaves 15 s between requests to `www.bu.edu` (`HOST_SPACING_MS`); a request that would wait more than 8 s fails and the cached menu is shown. |

How labels are read for these (wording for the owner to check, AGENT_PLAN rule on health copy):

- Allergens become "Contains …", as for the first five schools. Princeton's "Ingredients include alcohol" is kept as written.
- Maryland's "HalalFriendly" icon becomes "Halal", like UT Austin's.
- UC Berkeley's "Vegan Option" and "Vegetarian Option" become "Vegan" and "Vegetarian", so the dietary filter finds them (UT Austin's "Halal Friendly" is already shown as "Halal").
- UMass's "Plant Based" is kept as written and is **not** treated as Vegan; the Vegan filter does not show those foods. If the owner confirms with UMass that "Plant Based" means vegan, map it in `parseUmass`.
- Nutrition is shown only where the school published it. Berkeley rows marked `approvedNutrition="No"` show the serving size only. Water, ash, carbon footprint, "calories from fat" and vitamin D in IU are left out. Calories are rounded to whole numbers and other values to one decimal place.

### Checked and not used

| Source                                                                                                                                       | Why it is not used                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Nutrislice (CU Boulder, Wisconsin, Michigan State, Georgia Tech, Tufts, UNH, UBC, Richmond and others)                                       | The menu API host `<school>.api.nutrislice.com` has `Disallow: /` for every client, and the menu pages are built from that API.                                                                              |
| Dine On Campus (Texas A&M, Florida, NYU, Northwestern, UChicago, CMU, Northeastern, LSU, Minnesota, Pitt and ~230 more)                      | `robots.txt` allows general clients, but Cloudflare answers the server's requests with 403 while it serves a browser-like client. We do not work around bot protection; ask the operator for access instead. |
| Cornell (`now.dining.cornell.edu/api/`)                                                                                                      | `Disallow: /api/`.                                                                                                                                                                                           |
| Penn State (`www.absecom.psu.edu`), Stanford (`rdeapps.stanford.edu`), CBORD-hosted NetNutrition (`netnutrition.cbord.com`, e.g. Vanderbilt) | `Disallow: /` for every client.                                                                                                                                                                              |
| UNC (`dining.unc.edu`)                                                                                                                       | `Disallow: /*?date=*`, which is how menus are chosen by day.                                                                                                                                                 |
| Michigan (`dining.umich.edu`), Columbia (`dining.columbia.edu`)                                                                              | A Cloudflare "Just a moment" browser check.                                                                                                                                                                  |
| Rutgers (`menuportal23.dining.rutgers.edu`)                                                                                                  | 403 Forbidden.                                                                                                                                                                                               |
| UC Santa Cruz (`nutrition.sa.ucsc.edu`)                                                                                                      | Its HTTPS certificate chain is incomplete; we will not turn off certificate checks.                                                                                                                          |
| Virginia Tech (`foodpro.students.vt.edu`)                                                                                                    | Did not answer (timeout).                                                                                                                                                                                    |
| UC Santa Barbara (`apps.dining.ucsb.edu`)                                                                                                    | The daily menu has no nutrition.                                                                                                                                                                             |
| NC State, Kansas, Nebraska (`netmenu2.cbord.com`)                                                                                            | `Disallow: /` for every client.                                                                                                                                                                              |
| Ohio State, Notre Dame                                                                                                                       | Nutrislice (see above).                                                                                                                                                                                      |
| Bon Appétit at Carleton, Trinity (TX), Georgetown                                                                                            | The café pages use a layout the parser does not read; left for later.                                                                                                                                        |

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

1. Remove the school from `shared/diningSchools.js` (and, if no other school uses it, its parser from `server/src/services/campusMenuSources.js` or `openMenuSources.js`) in one pull request. Students who saved it are asked to choose a school again on Campus Dining (Log Food starts on the first school); food they logged is kept.
2. Release it as a hotfix (see [OPERATIONS.md](OPERATIONS.md)).
3. Record the request and the date in this file.

## Adding a school

1. Check its `robots.txt` and terms, and record them in the table above **before** writing a parser.
2. Prefer an official JSON feed to HTML. Confirm the source answers the server's own client (Node `fetch`); never work around bot protection.
3. A Bon Appétit café needs only an entry in `shared/diningSchools.js`. Other sources set `source: { type }` and add a loader to `OPEN_SOURCES` in `server/src/services/openMenuSources.js`.
4. Add a synthetic fixture with no copied content (in `server/tests/fixtures/` or the test file) and parser tests, like `davis-week.html` or `openMenuSources.test.js`.
5. Keep the 5-minute cache and the User-Agent.
