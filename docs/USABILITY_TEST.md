# Student usability round (plan task H11)

A kit for testing the app with **5 students on their own phones**, about 20
minutes each. Five people find most of the big problems; more sessions mostly
find the same ones again. The agent's own walkthrough (AGENT_NOTES, H11) is not
a substitute: it can't tell what confuses a real first-time user.

An automated version of tasks 1 to 7 runs with every pull request
(`e2e/usability.spec.js`): a first-time student on a phone, a tap budget per
task. It keeps the paths short; only real students show what confuses people.

## Before the sessions

- **Who:** students aged **18 or over** who haven't used the app. If you want
  under-18s, get a parent's consent and your school's rules first.
- **Consent:** read the consent line below and get a yes before starting. Don't
  record faces, names or screens with personal details. Notes only, or audio
  if they agree.
- **Accounts:** have them use **guest mode or a throwaway test account**, never
  their real email on the live site, and no real health information they
  wouldn't want written down. They can make up their age, weight and meals.
- **Setup:** the live site on their phone, a timer, this page, and the findings
  template below (one copy per student).

> **Consent line:** "We're testing the app, not you; there are no wrong answers.
> Please think out loud as you go. You can stop at any time. I'll take notes
> without your name. Is that OK?"

## Running a session

- Ask them to **say what they're thinking** as they go. If they go quiet:
  "What are you looking for?"
- **Don't help or explain.** If they're stuck for 2 minutes, note it, then say
  "Let's move on."
- Note what they **do**, not what they say they'd do. Quotes are gold.
- Never comment on what they eat or weigh. Keep it about the app.

## Tasks (read each one aloud)

1. **First look** (1 min): "Open the site. What do you think this app does?"
2. **Your dining hall:** "Find what's being served at your dining hall today."
3. **Log a meal:** "Log what you had for lunch today."
4. **Fix a mistake:** "You logged the wrong portion. Change it."
5. **Your targets:** "Set it up so the daily targets fit you." (Made-up numbers are fine.)
6. **A meal plan:** "Get a suggested plan for the rest of today."
7. **Your schedule:** "Add a class you have tomorrow at 10."
8. **Free look** (2 min): "Look around anything you're curious about."

For each task, mark: **done easily / done with trouble / not done**, and time
it roughly.

## Wrap-up questions

- "What was the most confusing part?"
- "What would make you use this every day, or stop you?"
- "Was anything in it uncomfortable, or felt judging about food or weight?"
  (This matters: the app must never feel punitive.)
- "On a phone, was anything hard to tap or read?"

## Findings template (one per student)

```
Student: S1 (no name)   Phone: iPhone / Android, browser   Date:
First impression (task 1), in their words:

Task | Result (easy / trouble / not done) | Time | What happened, quotes
1    |                                    |      |
2    |                                    |      |
3    |                                    |      |
4    |                                    |      |
5    |                                    |      |
6    |                                    |      |
7    |                                    |      |
8    |                                    |      |

Most confusing:
Would make them use it / stop them:
Anything uncomfortable or judging:
Tap / read problems:
```

## After the round

Paste the five filled-in templates into AGENT_NOTES (H11), or give them to
the agent. It will group problems by how many students hit them, rank them
(seen by 3+ students first), and turn them into plan tasks.
