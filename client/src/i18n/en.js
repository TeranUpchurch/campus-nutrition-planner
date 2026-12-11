/**
 * English text for the app (plan task Q16, AGENT_NOTES issue 89). Keys are
 * `area.name`. A value is either a string or, for text that depends on a number,
 * one string per plural category of the display locale (`one`, `other` in
 * English). `{name}` is replaced by the matching parameter; numbers are
 * formatted for the display locale ("1,200").
 *
 * Not every string is here yet: new and changed text should be added here, and
 * older text moved over when its screen is next edited. Health, allergen and
 * data-source wording stays in its component until the owner reviews it
 * (AGENT_PLAN Phase H), so it is never changed by accident while moving.
 */
const en = {
  // Navigation (utils/navigation.js) and page headers (components/PageHeader.jsx).
  'nav.dashboard': 'Today',
  'nav.dashboard.short': 'Today',
  'nav.mealPlan': 'Meal Plan',
  'nav.mealPlan.short': 'Plan',
  'nav.dining': 'Campus Dining',
  'nav.dining.short': 'Dining',
  'nav.log': 'Log Food',
  'nav.log.short': 'Log',
  'nav.profile': 'Profile',
  'nav.schedule': 'Schedule',
  'nav.weight': 'Weight',
  'nav.more': 'More',

  'page.dashboard.title': 'Today',
  'page.dashboard.description': "What you've eaten, what's left, and what's next.",
  'page.trends.title': 'Trends',
  'page.trends.description': 'Your daily averages over the last week or month.',
  'page.about.title': 'About',
  'page.about.description': 'What this planner is, and the sources and people it builds on.',
  'page.help.title': 'Help',
  'page.privacy.title': 'Privacy',
  'page.privacy.description': 'What the app keeps, where, for how long, and how to remove it.',
  'page.help.description': 'How your targets are calculated and where the numbers come from.',
  'page.weight.title': 'Weight log',
  'page.weight.description': 'An optional, private log of your weight and its trend.',
  'page.mealPlan.title': 'Meal Plan',
  'page.mealPlan.description':
    'See your meals for today and the week, planned around your schedule and food log.',
  'page.dining.title': 'Campus Dining',
  'page.dining.description':
    'Explore campus meals, dining hours, and the details behind your food.',
  'page.log.title': 'Log Food',
  'page.log.description': 'Add your own food or choose from your campus dining menu.',
  'page.schedule.title': 'Your Schedule',
  'page.schedule.description': 'Your classes, work shifts, and workouts, all in one place.',
  'page.profile.title': 'Your Profile',
  'page.profile.description': 'Set the personal details that shape your daily nutrition targets.',
  'page.notFound.title': 'Page not found',
  'page.notFound.description': 'Choose a page from the navigation to continue.',

  // pages/NotFound.jsx
  'notFound.heading': 'There is no page at this address',
  'notFound.lead': 'The link may be mistyped or out of date.',
  'notFound.dashboardLink': 'Go to Today',
  'notFound.rest': 'or choose a page from the navigation.',
  'notFound.places': 'Quick links',

  // components/ToastProvider.jsx
  'toast.undo': 'Undo',
  'toast.dismiss': 'Dismiss notification',

  // pages/Trends.jsx and components/CaloriesChart.jsx: the nutrition report (plan task M6).
  'trends.range': 'Time range',
  'trends.lastDays': { one: 'Last {count} day', other: 'Last {count} days' },
  'trends.loggedDays': {
    one: 'Food logged on {count} of the last {days} days',
    other: 'Food logged on {count} of the last {days} days',
  },
  'trends.emptyHeading': 'Nothing logged in this time yet',
  'trends.emptyText': 'Averages and a chart appear here once you log food on at least one day.',
  'trends.logFood': 'Log food',
  'trends.averagesHeading': 'Daily averages',
  'trends.waterActivityHeading': 'Water and activity',
  'trends.waterAverage': {
    one: '{cups} cups ({ml} ml) on the {count} day with water logged',
    other: 'An average of {cups} cups ({ml} ml) on the {count} days with water logged',
  },
  'trends.activityTotal': {
    one: '{total} on {count} day',
    other: '{total} over {count} days',
  },
  'trends.noneLogged': 'Nothing logged in these days',
  'trends.caloriesHeading': 'Calories per day',
  'trends.microsHeading': 'Average vitamins and minerals',
  'trends.target': 'Target {amount}',
  'trends.noFood': 'No food logged',
  'trends.caloriesUnknown': 'Calories not listed',
  'trends.chartSummary': {
    one: 'Bar chart of calories per day over the last {days} days. {count} day with food logged; average {average} kcal. The table below lists each day.',
    other:
      'Bar chart of calories per day over the last {days} days. {count} days with food logged; average {average} kcal. The table below lists each day.',
  },
  'trends.showTable': 'Show each day as a table',
  'trends.tableCaption': 'Totals for each of the last {days} days, newest first',
  'trends.day': 'Day',
  'trends.foods': 'Foods',
  'trends.note':
    'Averages count only days with food logged, and each nutrient only on days when a food listed it. Amounts not listed on a food are left out.',
  'dashboard.totalsLinks': 'Shortcuts',
  'dashboard.greetingMorning': 'Good morning',
  'dashboard.greetingAfternoon': 'Good afternoon',
  'dashboard.greetingEvening': 'Good evening',
  'dashboard.trendsLink': 'See your 7- and 30-day trends',

  // pages/Dashboard.jsx: logging streaks (plan task M12). Never guilt: no counts of
  // missed days and nothing when a run ends (AGENT_NOTES human factors).
  'streak.run': {
    one: 'You have logged food {count} day in a row.',
    other: 'You have logged food {count} days in a row.',
  },
  'streak.runThroughYesterday': {
    one: 'You logged food {count} day in a row, through yesterday.',
    other: 'You logged food {count} days in a row, through yesterday.',
  },
  'streak.welcome': 'Welcome back. It is good to see you here again.',

  // pages/Dashboard.jsx: the day being reviewed (plan task M3).
  'dashboard.dayRegion': 'Day shown',
  'dashboard.mealsToday': "Today's meals",
  'dashboard.mealsDay': 'Meals, {day}',
  'dashboard.mealsNoteToday': "Foods you've logged today",
  'dashboard.mealsNoteDay': 'Foods you logged on {day}',
  'dashboard.totalsNoteToday':
    "Totals include known nutrition from today's food log. Unlisted amounts are excluded.",
  'dashboard.totalsNoteDay':
    'Totals include known nutrition from the food log for {day}. Unlisted amounts are excluded.',

  // data/logDay.js and components/DayNavigator.jsx: the day being logged or reviewed.
  'logDay.label': 'Log date',
  'logDay.today': 'Today',
  'logDay.yesterday': 'Yesterday',
  'logDay.previous': 'Previous day, {day}',
  'logDay.previousNone': 'Previous day (none earlier)',
  'logDay.next': 'Next day, {day}',
  'logDay.nextNone': 'Next day (today is the latest day you can log)',
  'logDay.backToToday': 'Back to today',
  'logDay.choose': 'Choose a day from 2000 through today.',
  'logDay.week': 'This week',
  'logDay.future': 'not yet',
  'logDay.dashboardLabel': 'Day',

  // pages/Schedule.jsx: the toast after deleting an event, with Undo.
  'schedule.removed': '{title} removed from all its scheduled days.',
  'schedule.removedSaved': '{title} removed from all its scheduled days and saved.',
  'schedule.restored': '{title} is back on your schedule.',

  // hooks/useMealPlan.js: the toast after logging a planned meal, with Undo.
  'mealPlan.logged': '{meal} added to your food log.',
  'mealPlan.logUndone': '{meal} removed from your food log.',

  // data/logFoodState.js: what the toast says after each change.
  'logFood.added': '{name} added to {meal}.',
  'logFood.updated': '{name} updated to {meal}.',
  'logFood.removed': '{name} removed.',
  'logFood.restored': '{name} restored.',
  // Copying a meal or a day (plan task M2). {day} is "today", "yesterday" or "Sat, Dec 5".
  'logFood.copied': {
    one: '{count} food copied to {day}.',
    other: '{count} foods copied to {day}.',
  },
  'logFood.copyUndone': {
    one: 'Copy undone; {count} food removed.',
    other: 'Copy undone; {count} foods removed.',
  },
  'journal.copyDay': 'Copy this day to today',
  'journal.copyMeal': 'Copy to today',
  'journal.copied': 'Copied',
  'journal.copyFrom': {
    one: 'Copy {count} food from {day}',
    other: 'Copy {count} foods from {day}',
  },
  // components/logFood/DayNote.jsx (plan task M9).
  'dashboard.note': 'Your note:',
  'dashboard.editNote': 'Edit note',
  'notes.label': 'Notes for this day',
  'notes.private': '(private, saved in this browser)',
  'notes.placeholder': 'e.g. Felt hungry after lunch',
  'notes.save': 'Save note',
  'notes.saved': 'Note saved.',
  'notes.removed': 'Note removed.',
  'notes.left': { one: '{count} character left', other: '{count} characters left' },

  // components/WaterTracker.jsx (plan task M8). No goal: that wording waits for the owner.
  'water.heading': 'Water',
  'water.cups': { one: '{count} cup', other: '{count} cups' },
  'water.ml': '{amount} ml',
  'water.add': 'Add a cup of water',
  'water.remove': 'Remove a cup of water',

  // Saved meals and favorites (plan task M7).
  'saved.heading': 'Saved meals and favorites',
  'saved.hint': 'Log a whole saved meal or a starred food to {meal} in one tap.',
  'saved.hintNoMeal': 'Choose a meal above, then log a saved meal or starred food in one tap.',
  'saved.logTo': 'Log to {meal}',
  'saved.log': 'Log',
  'saved.remove': 'Remove',
  'saved.favorite': 'Favorite',
  'saved.saveMeal': 'Save meal',
  'saved.nameLabel': 'Name this {meal}',
  'saved.save': 'Save',
  'saved.cancel': 'Cancel',
  'saved.nameRequired': 'Enter a name for this meal.',
  'saved.notSaved': 'This meal could not be saved. Check browser storage and try again.',
  'saved.full': 'You have 50 saved meals and favorites. Remove one to save another.',
  'saved.logged': '{name} logged to {meal}.',
  'saved.logUndone': '{name} taken out of your log.',
  'saved.mealAdded': 'Saved "{name}" to your meals.',
  'saved.favoriteAdded': '{name} added to favorites.',
  'saved.addUndone': '{name} is no longer saved.',
  'saved.removed': '{name} removed from saved meals and favorites.',
  'saved.restored': '{name} is saved again.',

  // components/logFood/QuickAddForm.jsx (plan task M5).
  'quickAdd.heading': 'Quick add',
  'quickAdd.hint': 'Only know the calories? Log them without naming a food.',
  'quickAdd.optional': 'optional',
  'quickAdd.submit': 'Quick add',
  'quickAdd.submitMeal': 'Quick add to {meal}',
  'quickAdd.name': 'Quick add',
  'quickAdd.serving': '1 quick add',
  'logDay.todayLower': 'today',
  'logDay.yesterdayLower': 'yesterday',
  'logFood.editUndone': 'Change to {name} undone.',
  'logFood.noMeal': 'your log',

  // Counts.
  'count.menuItems': { one: '{count} menu item', other: '{count} menu items' },
  'count.stationItems': { one: '{count} item', other: '{count} items' },
  'count.matches': { one: '{count} match', other: '{count} matches' },
  'count.foodsAvailable': { one: '{count} food available', other: '{count} foods available' },
  'count.showAllFoods': { one: 'Show the {count} food', other: 'Show all {count} foods' },
  'count.foods': { one: '{count} food', other: '{count} foods' },
  'count.foodsLogged': { one: '{count} food logged', other: '{count} foods logged' },
  'count.events': { one: '{count} event', other: '{count} events' },
  'count.servings': { one: '{count} serving', other: '{count} servings' },

  // pages/Profile.jsx
  'profile.fixFields': {
    one: 'Fix {count} field, then save again.',
    other: 'Fix {count} fields, then save again.',
  },

  // pages/Weight.jsx and components/WeightChart.jsx (plan task M10). Neutral:
  // no goal weight and no praise or warning for up or down.
  'profile.weightLog': 'Keep a weight log (optional)',
  'weight.logHeading': 'Log a weight',
  'weight.date': 'Day',
  'weight.weight': 'Weight',
  'weight.unit': 'Weight unit',
  'weight.save': 'Save weight',
  'weight.dateError': 'Choose today or an earlier day.',
  'weight.saved': 'Saved {weight} {unit} for {day}.',
  'weight.removed': 'Removed the weight for {day}.',
  'weight.undo': 'Undo',
  'weight.remove': 'Remove',
  'weight.actions': 'Actions',
  'weight.profileUses': 'Your profile uses {weight} {unit} for your daily targets.',
  'weight.profileEmpty': 'Your profile has no weight yet, so general targets apply.',
  'weight.useInProfile': 'Use {weight} {unit} in my profile',
  'weight.profileUpdated': 'Profile updated. Your daily targets now use {weight} {unit}.',
  'weight.trendHeading': 'Your weight over time',
  'weight.range': 'Days shown',
  'weight.lastDays': { one: 'Last {count} day', other: 'Last {count} days' },
  'weight.empty': 'No weights logged in the last {days} days.',
  'weight.currentTrend': 'Trend: {weight} {unit}',
  'weight.chartSummary': {
    one: 'Weight over the last {days} days: {count} weight logged; the trend is {weight} {unit}.',
    other:
      'Weight over the last {days} days: {count} weights logged; the trend is {weight} {unit}.',
  },
  'weight.legendLogged': 'Logged weight',
  'weight.legendTrend': 'Trend',
  'weight.tipLogged': 'Logged: {weight} {unit}',
  'weight.tipTrend': 'Trend: {weight} {unit}',
  'weight.showTable': {
    one: 'Show {count} logged weight',
    other: 'Show all {count} logged weights',
  },
  'weight.tableCaption': 'Logged weights, newest first',
  'weight.day': 'Day',
  'weight.note':
    'Weight changes from day to day with water and food, so the trend line smooths it out. Your weights stay in this browser and only change your targets if you choose to update your profile.',
  'weight.backToProfile': 'Back to your profile',
  'support.line': 'If food, weight or exercise worries you, campus health services can help.',

  // components/logFood/ExerciseLog.jsx (plan task M11). Calories burned are
  // information only and never added to the day's target.
  'exercise.heading': 'Activity',
  'exercise.open': 'Add activity',
  'exercise.activity': 'Activity',
  'exercise.other': 'Other…',
  'exercise.name': 'Activity name',
  'exercise.minutes': 'Minutes',
  'exercise.calories': 'Calories burned (optional)',
  'exercise.hintEstimate': 'Leave blank for an estimate from your weight.',
  'exercise.hintNoWeight': 'Add your weight to your profile or weight log for an estimate.',
  'exercise.hintOther': 'Leave blank if you are not sure.',
  'exercise.add': 'Add activity',
  'exercise.cancel': 'Cancel',
  'exercise.remove': 'Remove',
  'exercise.removed': 'Removed {name}.',
  'exercise.addWeight': 'Add a weight',
  'exercise.itemMinutes': { one: '· {count} min', other: '· {count} min' },
  'exercise.item': {
    one: '· {count} min · {calories} kcal',
    other: '· {count} min · {calories} kcal',
  },
  'exercise.itemAbout': {
    one: '· {count} min · about {calories} kcal',
    other: '· {count} min · about {calories} kcal',
  },
  'exercise.totalMinutes': { one: '{count} min', other: '{count} min' },
  'exercise.total': {
    one: '{count} min · {calories} kcal burned',
    other: '{count} min · {calories} kcal burned',
  },
  'exercise.totalAbout': {
    one: '{count} min · about {calories} kcal burned',
    other: '{count} min · about {calories} kcal burned',
  },
  'exercise.note':
    'Calories burned are shown for information and are not added to your daily target.',
  'dashboard.activity': 'Activity on this day: {total}.',

  // components/logFood/BarcodeLookup.jsx (plan task M13).
  'barcode.heading': 'Packaged food? Use its barcode',
  'barcode.label': 'Barcode number',
  'barcode.lookUp': 'Look up',
  'barcode.scan': 'Scan with camera',
  'barcode.stop': 'Stop camera',
  'barcode.video': 'Camera view. Hold the barcode inside the frame.',
  'barcode.invalid': 'Check the number: barcodes have 8, 12, 13 or 14 digits.',
  'barcode.loading': 'Looking up the barcode…',
  'barcode.found': 'Found {name}. Check the amounts below against the label, then add it.',
  'barcode.notFound': 'No nutrition facts found for {code}. You can enter the food below.',
  'barcode.failed': 'The barcode could not be looked up. You can enter the food below.',
  'barcode.cameraDenied': 'Camera access was not allowed. You can type the barcode number instead.',
  'barcode.cameraFailed':
    'The camera could not be started. You can type the barcode number instead.',
  'barcode.credit':
    'Product data from Open Food Facts (ODbL), added by volunteers and sometimes incomplete.',
  'barcode.creditLink': 'View the product (opens in a new tab)',

  // components/logFood/AiFoodEstimate.jsx (plan task M14). DRAFT privacy and
  // consent wording (plan task S9): waits for the owner's approval.
  'ai.heading': 'Describe it and get an AI estimate',
  'ai.notice':
    'What you type here is sent to Anthropic’s Claude AI to estimate nutrition. Do not include your name or other personal details. Estimates are approximate: check each one before you add it.',
  'ai.label': 'What did you eat?',
  'ai.placeholder': 'e.g. a turkey sandwich, an apple and a latte',
  'ai.submit': 'Estimate with AI',
  'ai.signIn': 'Sign in to use AI estimates',
  'ai.empty': 'Describe what you ate first.',
  'ai.loading': 'Asking the AI for an estimate…',
  'ai.found': {
    one: 'Here is {count} estimate. Choose it to check and add it.',
    other: 'Here are {count} estimates. Choose one to check and add it.',
  },
  'ai.none': 'No foods were found in that description. Try naming the foods.',
  'ai.failed': 'The AI estimate did not work this time. You can enter the food below.',
  'ai.about': 'about',
  'ai.check': 'Check and add',

  // components/profile/DataExport.jsx: a JSON copy of this browser's data.
  'export.heading': 'Your data',
  'export.textAccount':
    'Download a copy of everything this browser has saved for your account: food log, profile, schedule, meal plan, saved meals, notes, water, weight and activity.',
  'export.textGuest':
    'Download a copy of everything this browser has saved for you as a guest: food log, profile, schedule, meal plan, saved meals, notes, water, weight and activity.',
  'export.button': 'Download my data',
  'export.done': 'Your data was downloaded as a JSON file.',
  'export.failed': 'Your data could not be downloaded in this browser.',

  // components/profile/LifestyleFields.jsx: shown under 18 (plan task H8).
  'profile.minorGoal':
    'Under 18 your body is still growing, so targets are set to support that and weight-loss targets are not offered. A doctor, school nurse or campus health service can help with any questions about weight.',

  // components/PlannerSettings.jsx: what the AI planner receives (plan task S9).
  'planner.aiNotice':
    'With AI on, your daily targets, eating pattern and focus, meal times and the day’s menu are sent to Anthropic’s Claude AI to choose meals. Your name, email, body measurements and schedule details are not sent.',

  // components/StorageSpaceNotice.jsx (plan task D5).
  'storage.freedPlans': {
    one: 'This browser was full, so {count} meal plan from more than two weeks ago was cleared to make room.',
    other:
      'This browser was full, so {count} meal plans from more than two weeks ago were cleared to make room.',
  },

  // components/GetStarted.jsx: first-visit setup on the Dashboard (plan task H5).
  'start.heading': 'Get started',
  'start.notNow': 'Not now',
  'start.schoolHeading': '1. Where do you eat?',
  'start.schoolLabel': 'Your school',
  'start.schoolPlaceholder': 'Choose your school',
  'start.schoolSave': 'Show my dining hall',
  'start.schoolMissing': 'Choose your school from the list.',
  'start.schoolNotSaved': 'Your school could not be saved in this browser.',
  'start.schoolChosen': 'Menus and meal plans now use {school}.',
  'start.seeMenu': 'See today’s menu',
  'start.seePlan': 'See your meal plan',
  'start.personalHeading': '2. Personalize your targets (optional)',
  'start.personalNote':
    'Four quick answers turn the general targets into yours. You can add activity, eating pattern and more on your profile later.',
  'start.age': 'Age (years)',
  'start.sex': 'Sex (for nutrient targets)',
  'start.preview': 'Your targets: about {calories} kcal and {protein} g protein a day.',
  'start.previewEmpty': 'Your targets appear here as you answer.',
  'start.personalSave': 'Save my targets',
  'start.moreOptions': 'All profile options',
  'start.saved': 'Saved. Your daily targets are now personalized.',

  // components/profile/AccountSettings.jsx (plan task S7).
  'auth.welcomeNew': 'Account created. Welcome, {name}.',
  'auth.welcomeBack': 'Signed in. Welcome back, {name}.',
  'account.heading': 'Account',
  'account.signedInAs': 'Signed in as {email}.',
  'account.changeHeading': 'Change password',
  'account.current': 'Current password',
  'account.new': 'New password',
  'account.confirm': 'Confirm new password',
  'account.changeNote': 'Changing your password signs you out on your other devices.',
  'account.change': 'Change password',
  'deleteAccount.heading': 'Delete my account',
  'deleteAccount.note':
    'Deletes your account, the entries saved to it and every sign-in, then removes this account’s entries from this browser. Download a copy first if you want to keep them. This cannot be undone.',
  'deleteAccount.open': 'Delete my account…',
  'deleteAccount.password': 'Enter your password to confirm',
  'deleteAccount.missing': 'Enter your password to delete your account.',
  'deleteAccount.confirm': 'Delete my account',
  'deleteAccount.busy': 'Deleting…',
  'deleteAccount.failed': 'Your account could not be deleted. Please try again.',
  'deleteAccount.done': 'Your account was deleted.',
  'account.changeOpen': 'Change your password',
  'account.changing': 'Changing…',
  'account.changed': 'Password changed. You were signed out on your other devices.',
  'account.currentMissing': 'Enter your current password.',
  'account.newShort': 'Use at least 12 characters for your new password.',
  'account.mismatch': 'Your new passwords do not match.',
  'account.everywhereHeading': 'Sign out everywhere',
  'account.everywhereNote':
    'Signs you out on every phone, computer and browser, including this one. Use it if you signed in on a shared or lost device. Entries saved in each browser stay there.',
  'account.everywhere': 'Sign out everywhere',
  'account.everywhereConfirm': 'Sign out on all your devices now?',
  'account.everywhereYes': 'Yes, sign out everywhere',
  'account.cancel': 'Cancel',
  'account.signOutFailed': 'Could not sign out. Please try again.',

  // components/profile/SyncStatus.jsx (plan task D3). Draft copy.
  'sync.heading': 'Sync between devices',
  'sync.note':
    'Your entries from the last 90 days are saved to your account, so they show up on any device where you sign in. Meal plans stay on each device.',
  'sync.synced': 'Synced {when}.',
  'sync.justNow': 'just now',
  'sync.syncing': 'Syncing…',
  'sync.notYet': 'Not synced yet.',
  'sync.problemOffline':
    'Waiting for a connection. Your entries are saved on this device and will sync when you are back online.',
  'sync.problemStorage':
    'Sync paused: this browser’s storage is full. Download a copy of your data from your profile, then remove entries you no longer need.',
  'sync.problemBusy': 'Sync is taking a short break. It will try again on its own.',
  'sync.problemError':
    'Could not sync just now. Your entries are saved on this device, and sync will try again soon.',
  'sync.now': 'Sync now',
  'sync.deleteHeading': 'Delete my synced data',
  'sync.deleteNote':
    'Deletes the copy of your entries saved to your account and removes them from this browser. Download a copy first if you want to keep them. Your other devices keep what they have and only send new changes.',
  'sync.delete': 'Delete my synced data',
  'sync.deleteConfirm':
    'Delete your synced entries and this browser’s copy? This cannot be undone.',
  'sync.deleteYes': 'Yes, delete',
  'sync.deleteCancel': 'Cancel',
  'sync.deleted': 'Your synced data was deleted.',
  'sync.deleteFailed': 'Could not delete your synced data. Please try again.',

  // components/GuestImportCard.jsx (plan task D4; wording from docs/SYNC_DESIGN.md).
  'guestImport.heading': 'Entries from before you signed in',
  'guestImport.text': {
    one: 'This browser has {count} entry from before you signed in. Add it to your account?',
    other: 'This browser has {count} entries from before you signed in. Add them to your account?',
  },
  'guestImport.add': 'Add them',
  'guestImport.later': 'Not now',
  'guestImport.never': 'Don’t ask again',

  // components/SignOutDialog.jsx (plan task S17).
  'signOut.heading': 'Sign out?',
  'signOut.remove': 'Also remove my entries from this browser',
  'signOut.keepNote':
    'Your food log, profile, schedule and other entries stay in this browser for when you sign in again. On a shared or public computer, tick the box.',
  'signOut.removeNote':
    'Your food log, profile, schedule, meal plans, notes, water, weight and activity will be deleted from this browser. This cannot be undone.',
  // With device sync on (owner-approved wording, 2026-12-09).
  'signOut.removeNoteSynced':
    'Your entries will be removed from this browser. Your account keeps the last 90 days, so they come back when you sign in.',
  'signOut.download': 'Download a copy first',
  'signOut.confirm': 'Sign out',
  'signOut.confirmRemove': 'Sign out and remove',
  'signOut.busy': 'Signing out…',
  'signOut.cancel': 'Cancel',
}

export default en
