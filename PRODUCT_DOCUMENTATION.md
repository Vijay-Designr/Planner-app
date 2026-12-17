# Luma Planner — Complete Product Documentation

> **Document Scope & Source of Truth**
> This document describes **Luma Planner** strictly as implemented in the existing codebase (`src/App.jsx`, `src/context/StoreContext.jsx`, `src/components/*`, `src/pages/*`, `src/utils/*`, `src/index.css`, and `index.html`). All behaviors, data relationships, routes, statuses, and gaps below are verified directly from source code rather than labels or prior status notes.

---

## 1. Product Overview

**Luma Planner** (`v0.0.0` in `package.json`, displayed as `v2.0` in `SettingsAbout`) is a **client-only, local-first personal productivity and life operating system** built as a React 19 + React Router v7 + Vite single-page application.

### Core Value Proposition
It unifies **16 workspace views** (an analytics `Overview` dashboard plus **15 functional modules** organized into four life domains) and **11 Settings pages** around a single shared browser store (`localStorage` key `luma-planner-v1`). Instead of treating tasks, calendar events, work capacity, focus sessions, habits, health routines, groceries, finances, goals, and notes as isolated apps, the workspace connects them through:
- **Deterministic cross-module intelligence** (`analytics.js`, `assistantEngine.js`, `dates.js`) that surfaces daily readiness, schedule conflicts, free focus windows, meal-to-grocery pantry gaps, goal progress rollups, and smart reminders.
- **Zero-backend local persistence** with automatic sample seeding on first visit, 25-step in-memory **Undo / Redo**, JSON/CSV/Markdown export, and JSON backup import.
- **Two switchable workspace shells** (horizontal **Top bar** or collapsible **Sidebar**) paired with **dual-level content-scoped page transitions** and Light / Dark / System themes.

### Architectural Boundaries
- **No backend server, authentication, or cloud sync:** Every read and write executes locally in browser memory and persists synchronously to `localStorage`.
- **No external LLM / AI API:** The "Assistant" is powered by a deterministic, rule-based JavaScript engine (`generateAssistantResponse` in `src/utils/assistantEngine.js`) using regex and keyword matching against the live local store, outputting interactive confirmation proposals (`applyProposal`).

---

## 2. Complete Information Architecture

```
Luma Planner (/)
│
├── Root & Legacy / Public Routes
│   ├── / ................................. RootRedirect → store.navigationPreferences.startPage (default: /app/today)
│   ├── /login ............................ Redirect → /app/today
│   ├── /buy .............................. Redirect → /app/today
│   ├── /admin/users ...................... AdminPage ("No access" static screen)
│   ├── /help/login, /privacy, /terms,
│   │   /cookies, /refunds, /ai-and-data,
│   │   /accessibility, /contact .......... SimplePublic (shared static local-first legal/info shell)
│   └── * (unknown non-app route) ......... Redirect → /
│
└── Unified Workspace Shell (/app/* and /settings/*)
    ├── Global Chrome (Persistent across all workspace views)
    │   ├── Top Header Utility Bar (Undo, Redo, Search, Quick Add, Smart Notifications, Profile Menu)
    │   ├── Primary Navigation (Top Bar mode: header tabs + conditional Sub-nav | Sidebar mode: collapsible drawer)
    │   ├── Floating Global Quick Assistant Drawer (bottom-right "Ask" button / Ctrl+K)
    │   └── Toast Notification Region
    │
    ├── 1. Overview (Standalone primary section)
    │   └── /app/dashboard ................ Overview Master Analytics Dashboard
    │       ├── Header controls (Timeframe: Day | Week | Month | Year; Customize layout panel)
    │       ├── Band 1: Executive pulse (Hero readiness ring, 4 KPIs, 7-day bar chart)
    │       ├── Band 2: Productivity (4 KPIs + 4 charts)
    │       ├── Band 3: Health & habits (4 KPIs + 4 charts)
    │       ├── Band 4: Home & money (4 KPIs + 4 charts)
    │       ├── Band 5: Goals & personal growth (3 KPIs + 2 charts)
    │       ├── Band 6: Notes & workspace (3 KPIs + 2 charts)
    │       └── Supporting information (Upcoming tasks, Recent activity, Important reminders) + Report Modal
    │
    ├── 2. Day (Primary group — default landing group)
    │   ├── /app/today .................... Today (Daily Command Center + 7-day strip + Life Pulse + End-of-day review modal)
    │   ├── /app/tasks .................... Tasks (Filters, Bulk Select, NLP quick input, Grouping, Task Inspector + Subtasks)
    │   ├── /app/calendar ................. Calendar (Month / Week / Agenda views, Drag & Drop, Open slots, Conflicts, Event Modal)
    │   ├── /app/work ..................... Work (Day list + Capacity meter, 4-column Kanban Board, Weekly Objectives)
    │   └── /app/timer .................... Timer (Work/rest, Countdown, Stopwatch, Task linking, Distraction counter, Presets)
    │
    ├── 3. Health (Primary group)
    │   ├── /app/habits ................... Habits (Week/Month toggle, Habit heatmaps, Gentle skip, Mood log, Daily Counters)
    │   ├── /app/care ..................... Care (Weekday strip, Templates, Morning/Evening/Hair checklists, Product Shelf)
    │   ├── /app/supplements .............. Supplements (Morning/Afternoon/Evening slots, Run-out forecast, Refill modal, +Buy)
    │   └── /app/fitness .................. Fitness (Log/Plan toggle, Templates, Planned queue, Modality breakdown, PR History)
    │
    ├── 4. Home & money (Primary group)
    │   ├── /app/groceries ................ Groceries & meals (Groceries list, Meals this week, Pantry, Preferred shopping days)
    │   ├── /app/money .................... Money (Month filter, 4 KPIs, Expenses, Monthly budgets, Bills, Income & Savings targets)
    │   └── /app/goals .................... Goals (Active/Done filter, Progress rollups, Goal workspace: Milestones, Habit links, Journal)
    │
    ├── 5. Notes (Primary group)
    │   ├── /app/notebook ................. Notebook (Folders/Tags/Favorites/Day Notes filter, Text/Markdown + HTML5 Sketch Canvas, [[Wikilinks]], Backlinks)
    │   ├── /app/vision ................... Vision board (Multi-board selector, Theme switcher, Freeform drag canvas, Selected Card Inspector, JSON export)
    │   └── /app/assistant ................ Assistant (Conversation history, Memory toggle/input, Prompt chips, Interactive Action Proposal cards)
    │
    └── 6. Settings (Accessed via Profile popover, Sidebar footer, or Notifications footer)
        ├── /settings/profile ............. Profile (Name, Pronouns, Timezone, First day, Time format, Work capacity, Focus goal, Bio)
        ├── /settings/preferences ......... Preferences & currency (15-currency searchable picker, Week start, Time format, Units)
        ├── /settings/account ............. Local account (Local-first status & storage check UI)
        ├── /settings/security ............ Security (Static local-data & privacy explanation)
        ├── /settings/sections ............ Sections & navigation (Top vs Sidebar, Sidebar collapse, Start page, Show/Hide 15 sections)
        ├── /settings/notifications ....... Notifications (Channels, Quiet hours, 5 Alert category toggles)
        ├── /settings/memory .............. Assistant memory (Memory toggle/list/clear + Formality/Length/Format selectors)
        ├── /settings/look ................ Appearance (Light/Dark/System theme, Text size, Reduce motion, Translucent header, Nav layout)
        ├── /settings/data ................ Data & backup (Export JSON/CSV/MD, Import JSON, Restore sample, Clear all, Trash count/empty)
        ├── /settings/shared .............. Shared spaces (Static local-first explanation)
        ├── /settings/about ............... About & feedback (Build version, Check build status UI, Local feedback box)
        ├── /settings/purchase ............ Redirect → /settings/profile
        └── /settings or unknown .......... Renders SettingsProfile
```

---

## 3. Navigation and Screen Hierarchy

### Top-Level Workspace Organization
Luma Planner maps every workspace URL into **6 primary sections** (`getPrimarySection()` in `src/utils/pageTransition.js`):

| Primary Section | Key | Default Entry Route | Child Routes | Visibility in Sub-Nav (Top Mode) |
| :--- | :--- | :--- | :--- | :--- |
| **Overview** | `overview` | `/app/dashboard` | `/app/dashboard` | No sub-nav bar (`hasSubNav = false`) |
| **Day** | `day` | `/app/today` | `/app/today`, `/app/tasks`, `/app/calendar`, `/app/work`, `/app/timer` | Sub-nav shows non-hidden Day items |
| **Health** | `health` | `/app/habits` | `/app/habits`, `/app/care`, `/app/supplements`, `/app/fitness` | Sub-nav shows non-hidden Health items |
| **Home & money** | `home-money` | `/app/groceries` | `/app/groceries`, `/app/money`, `/app/goals` | Sub-nav shows non-hidden Home & money items |
| **Notes** | `notes` | `/app/notebook` | `/app/notebook`, `/app/vision`, `/app/assistant` | Sub-nav shows non-hidden Notes items |
| **Settings** | `settings` | `/settings/profile` | `/settings/*` (11 pages) | No global sub-nav; renders left `.settings-nav` sidebar |

> **Hidden Sections Rule:** Via `/settings/sections`, users can hide any of the 15 sub-pages (`hiddenSections`). This filters items out of `.sub-nav` and `.app-sidebar`. **Overview** and **Settings** cannot be hidden, and direct URL navigation to a hidden route still works.

### Dual Workspace Layouts (`navigationPreferences.layout`)
Users switch instantaneously between two layouts in **Settings → Sections & navigation** (`/settings/sections`) or **Settings → Appearance** (`/settings/look`):

1. **Top Navigation (`layout: 'top'`, default)**
   - **Sticky Top Header (`.app-header`, 64px):** Brand mark (links to `/app/today`), primary section tabs (`Overview`, `Day`, `Health`, `Home & money`, `Notes`) with sliding background indicator (`.section-nav-indicator`), and right-side Utility Bar.
   - **Sticky Sub-Navigation (`.sub-nav`, 49px):** Appears directly below the header when inside `Day`, `Health`, `Home & money`, or `Notes`, displaying child tabs with an animated sliding pill (`.sub-nav-indicator`). Hidden on `Overview` and `Settings`.
   - **Mobile (`≤ 620px`):** Primary tabs collapse behind a hamburger menu button that opens a 2-column `.mobile-drawer` of primary groups (hidden on Settings).

2. **Sidebar Navigation (`layout: 'sidebar'`)**
   - **Left Persistent Sidebar (`.app-sidebar`):** Houses the Brand logo, collapse toggle (`ChevronsLeft`/`ChevronsRight`), scrollable list containing `Overview` + all 4 section group headers and non-hidden child links with a vertical sliding indicator (`.sidebar-active-indicator`), and a pinned footer link to **Settings** (`/settings/sections`).
   - **Desktop Collapse:** Compresses sidebar width to icon-only mode (`sidebarCollapsed: true`).
   - **Mobile (`≤ 960px`):** Sidebar transforms into an off-canvas drawer toggled by the header menu button with a dimmed backdrop.
   - **Main Workspace Header:** Displays current primary group context label (`Overview`, `Day`, `Health`, `Home & money`, `Notes`, or `Settings`) alongside the global utility actions.

### Dual-Level Page Transition Architecture (`PageTransition.jsx`)
Navigation animations operate independently of the sliding nav indicators (which track `actualLocation` immediately) and are bounded strictly inside `.page-transition-stage` (so headers, sub-navs, and sidebars remain stationary):

- **Level 1 (`main` — Cross-Section & Settings Entry/Exit):** Triggered when `getPrimarySection(currentPathname) !== getPrimarySection(nextPathname)`.
  - Plays a **1,260ms** three-layer blue rectangular curtain sweep (`rect-lead`, `rect-main` with centered **Luma Planner** mark + wordmark, `rect-trail`) moving **Bottom → Centre → Right** with subtle motion blur.
  - Route content swaps invisibly at **`530ms`** (`mainSwapMs`) and resets scroll to top.
- **Level 2 (`sub` — Intra-Section & Intra-Settings):** Triggered when navigating between tabs within the same section (e.g., `Today → Tasks`) or between Settings pages.
  - Current content exits (`130ms`, subtle upward fade), route swaps, and new page heading + body reveal (`200ms–220ms`, subtle upward slide-in) with no overlay.
- **Reduced Motion Bypass:** When `store.appearance.reduceMotion` or OS `prefers-reduced-motion: reduce` is enabled, both transitions become `'none'` and swap immediately.

---

## 4. Complete Feature Inventory

### A. Global Shell & Utilities (`src/components/Shell.jsx`, `src/context/StoreContext.jsx`)

| Feature | Trigger / Location | Actions & Controls | Inputs / Outputs | States & Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Undo / Redo** | Header buttons + `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` | Reverts or reapplies whole-store mutations | Up to **25** past and **25** future snapshots in memory | Disabled buttons when empty; `undo-redo-btn` hidden on mobile `≤ 620px` (keyboard still works); toasts feedback |
| **Global Search** | Header Search icon + `Ctrl/Cmd+F` | Searches across 10 entity types; filter chips; click row to navigate | Query text + type chip (`All`, `Task`, `Event`, `Habit`, `Goal`, `Note`, `Grocery`, `Expense`) | Searches titles, notes bodies, metadata; caps rendered list at **24 items**; Work, Supplement, Vision appear under `All` only (no dedicated filter chip) |
| **Quick Add Modal** | Header `+` icon + `Alt+N` | Rapidly creates 1 of 8 types without leaving current screen | Type selector (`Task`, `Reminder`, `Event`, `Expense`, `Note`, `Grocery`, `Habit`, `Goal`) with hotkey letters (`T,R,E,$,N,G,H,O`), Title, live NLP badge preview (Task/Reminder), Amount (Expense) | Validates non-empty title & positive expense amount; `Work` tasks auto-duplicate to `store.work` |
| **Smart Notifications Popover** | Header Bell icon (badge dot when >0 alerts) | Lists actionable alerts grouped by module; click item to jump to module; link to `/settings/notifications` | Aggregates overdue tasks, calendar conflicts, uncompleted today habits, low-stock supplements, unpaid bills, over-budget categories | Driven by `getSmartNotifications()`; **does not enforce `app` toggle or `quiet` hours** (see Section 11) |
| **Profile Quick Menu** | Header Avatar initial button | Shows user name + "Local-first · Saved in browser" + 6 quick links into `/settings/*` | Click-outside or `Escape` dismisses | Links to Profile, Preferences, Sections, Appearance, Data, About |
| **Global Quick Assistant Drawer** | Bottom-right floating `Ask` button + `Ctrl/Cmd+K` | Mini conversational widget over any page; 3 starter chips; inline Proposal Card (`Dismiss` / `Confirm & apply`); `Full view` link to `/app/assistant` | Text prompt -> deterministic `reply` + optional `proposal` | Transient component state (`result` not saved to `store.conversations`) |
| **Toast Notifications** | Bottom-left floating stack | Auto-dismisses after `4.2s` or manual `×` close | Up to 4 simultaneous status messages | Triggered across CRUD, backup, undo/redo, and proposal actions |

---

### B. Workspace Modules (`/app/*`)

#### 1. Overview (`/app/dashboard` — `DashboardPage.jsx`)
- **Purpose:** Executive analytics hub aggregating real-time metrics across all planner modules.
- **Controls & Features:**
  - **Timeframe Switcher:** `Day`, `Week`, `Month`, `Year` (`dashboardPreferences.timeframe`).
  - **Customize Panel:** Reorder the 6 dashboard groups (`ArrowUp`/`ArrowDown`), hide/show individual groups, `Reset default`, and empty-state recovery button when all 6 are hidden.
  - **Section 1 — Executive Pulse (`daily`):** `CircularProgress` composite `dailyScore` ring (tasks done % + habits done % + focus goal %), today's energy & open focus minutes, 4 summary cells, 7-day grouped `VerticalBarChart` (`done`, `open`, `habits`), `Summary report` modal, `Open Today`.
  - **Section 2 — Productivity (`productivity`):** 4 KPIs (Completion rate, Focus logged, Work capacity load, Overdue tasks) + 4 SVG charts (`DonutChart` Task Status Breakdown, `LineAreaChart` Focus Time Trend, `HorizontalBarChart` Tasks by Category, `HistogramChart` Estimated Effort Histogram).
  - **Section 3 — Health & Habits (`health`):** 4 KPIs (Habit consistency, Workout volume, Mood average, Care & supplements) + 4 widgets (`HeatmapGridChart` 28-day habit heatmap, `LineAreaChart` Mood & Energy 1–5 trend, `HorizontalBarChart` Habit Consistency Scores, `DonutChart` Workout Modality Pie).
  - **Section 4 — Home & Money (`homeMoney`):** 4 KPIs (Income, Spending, Net cashflow, Meals & groceries) + 4 widgets (`DonutChart` Spending by Category, `VerticalBarChart` 4-Month Income vs Spending, `HorizontalBarChart` Monthly Budget Utilization, Savings `CircularProgress` rings + Pantry count).
  - **Section 5 — Goals (`goals`):** 3 KPIs + `HorizontalBarChart` (Goal Progress Tracker) + `DonutChart` (Goals by Category Pie).
  - **Section 6 — Notes (`notes`):** 3 KPIs + `DonutChart` (Notes by Folder) + `VerticalBarChart` (Workspace Composition).
  - **Supporting Information Band:** 3 inset cards — Upcoming tasks (max 5), Recent activity (max 5 clickable items across Tasks/Timer/Fitness), Important reminders (max 5 clickable alerts).
  - **Expanded Report Modal:** Per-section text metric summary modal with module deep-link.

#### 2. Today (`/app/today` — `DayGroup.jsx`)
- **Features:**
  - Time-of-day personalized greeting (`Good morning/afternoon/evening, <name>`) + formatted date subtitle.
  - **Energy Readiness Selector:** `Low energy`, `Steady energy`, `Peak energy` persisted per `selectedDayKey` in `store.dailyCheckIn`. Dynamically changes `computeDailyBriefing` guidance text and `recommendedTasks` prioritization.
  - **Daily Briefing Card:** Completion ratio + CSS circular `.progress-ring`, energy-tailored focus guidance, editable **Today's main intention** input, overdue task carry-over banner (`Move to today`), and up to 2 cross-module alert banners (`Open` buttons).
  - **7-Day Interactive Week Strip:** Switches `selectedDayKey` across the current week (respecting `profile.weekStart` Mon vs Sun).
  - **Schedule Card (`TransitionPanel`):** Conflict warning banner if overlapping events exist, chronological event list formatted in `12h`/`24h`, empty state, and one-click `Block focus time` CTA on the largest open gap (`08:00–20:00`).
  - **Tasks Sidebar:** Up to 6 tasks for `selectedDayKey` with completion toggle, click-to-Tasks, and per-task Clock button that sets `activeTimerTaskId` and navigates to `/app/timer`.
  - **Life Pulse Sidebar:** Habits checked today, current month spending (in active currency), active goals count, and progress bar for the top active goal.
  - **End-of-Day Review Modal:** Shows tasks & habits summary, editable reflection textarea, and `Save to Notebook` (creates a Journal Day Note with markdown summary).

#### 3. Tasks (`/app/tasks` — `DayGroup.jsx`)
- **Features:**
  - **View Tabs:** `Today`, `Upcoming`, `Waiting`, `Deferred`, `All`, `Done`.
  - **KPI Strip:** Showing count + total estimated minutes, Overdue count, Overall completed ratio.
  - **Overdue Banner:** One-click `Reschedule to today` moves non-deferred overdue tasks to `todayKey`.
  - **Natural-Language Capture:** Input parsed live via `parseNaturalTaskInput` showing preview badges for date, time, priority (`!high/!med/!low`, `urgent/asap`), category (`#work`, `#health`, `#home`, `#personal`, `#finance`, `#study`), duration (`45m`, `1.5h`), and focus level (`#deep`, `#quick`, or auto from duration). Creating a `Work` task also inserts into `store.work`.
  - **Category Filter & Grouping:** Filter by `All | Personal | Work | Health | Home`; group by `None | Priority | Category | Date`.
  - **Bulk Select Mode:** Multi-select checkboxes + batch action bar (`Complete`, `Tomorrow`, `Delete`).
  - **Task Inspector (Right Panel):** Edit Title, Date, Time, Priority (`High|Medium|Low|None`), Category, Lifecycle state (`Active|Waiting on|Deferred`), Focus level (`Deep|Light|Quick`), Estimate (min), Repeat (`None|Daily|Weekdays|Weekly|Monthly`), Goal link dropdown, Subtasks checklist + add subtask, `Focus now` button (launches Timer), `Done editing`.
  - **Delete:** Single delete removes from `store.tasks` and appends `{ type: 'task', item, deletedAt }` to `store.trash`. *(Asymmetry: does not remove twin item in `store.work`; batch delete skips `store.trash`.)*

#### 4. Calendar (`/app/calendar` — `DayGroup.jsx`)
- **Features:**
  - **Views:** `Month` (35-day Monday-first grid), `Week` (7 stacked day cards respecting `profile.weekStart`), `Agenda` (chronological event list).
  - **Filters & Overlay:** Category filter (`All | Personal | Work | Health | Focus`) and `Show dated tasks` toggle displaying open tasks alongside events.
  - **Navigation Toolbar:** Previous/Next month arrows, Month/Year heading, `Today` reset button.
  - **Direct Manipulation:** Double-click any Month cell or click cell `+` button to create an event; **HTML5 Drag & Drop** event chips across Month day cells to reschedule dates (`moveToDate`).
  - **Open Slots & Conflicts Sidebars:** Calculates 30+ minute open windows (`08:00–20:00`) for `todayKey` with one-click `Book` (opens pre-filled Event Modal) and lists overlapping event pairs including transition buffer minutes.
  - **Event Modal:** Create, edit, or delete event (Title, Date, Start time, Duration min, Transition buffer min, Category).

#### 5. Work (`/app/work` — `DayGroup.jsx`)
- **Features:**
  - **View Modes:** `Day` (task list + Project distribution sidebar), `Board` (4-column Kanban: `To do`, `In progress`, `Waiting`, `Done`), `Objectives` (weekly objective list with 0–100% range sliders).
  - **KPI Strip:** Planned open workload hours vs `profile.dailyWorkCapacityHours` (`ProgressBar` warning >80%, danger >100%), In progress/Waiting counts, Completed count.
  - **CRUD & Sync:** Adding a work item (`Core|Client|Planning|Ops`) writes to both `store.work` and `store.tasks`. Changing status on Kanban or toggling completion syncs `done` to `store.tasks`. Clicking `Focus` hands off to Timer (`/app/timer`). Deleting removes from both `store.work` and `store.tasks`.

#### 6. Timer (`/app/timer` — `DayGroup.jsx`)
- **Features:**
  - **Modes:** `Work / rest` (countdown), `Countdown` (countdown), `Stopwatch` (count-up). *(Note: `Work / rest` and `Countdown` share identical single-timer logic with no automatic rest timer phase.)*
  - **Task Linking:** Dropdown of incomplete `store.tasks` (pre-populated when navigated from Today, Tasks, or Work).
  - **Controls:** Large circular `.timer-dial`, `Start`/`Pause`, `Reset`, `+ Distraction` counter, `Log session` manual save.
  - **Preserved Sessions & Goal:** Auto-logs when countdown reaches `0` (or on `Log session`) into `store.timerSessions`, updating the `Daily focus goal` progress bar (`profile.dailyFocusGoalMinutes`) and `Recent sessions` list.
  - **Presets:** `25 / 5`, `50 / 10`, `15 / 3`, `90 / 20` buttons set `presetMinutes` and reset seconds.

#### 7. Habits (`/app/habits` — `HealthGroup.jsx`)
- **Features:**
  - **Matrix Timeframe:** `Week` (7-day cells) or `Month` (28-day cells) interactive heatmap per habit.
  - **Creation Form:** Title, stacking `cue`, `category` (`Wellness|Health|Focus|Learning`), selectable `plannedWeekdays` chips.
  - **Compassionate Streaks & Analytics:** Calculates active streak (allowing today unchecked or recovery skips without breaking streak), consistency % (`completed / planned`), and live **Habit–Mood Correlation** (`avgWith` vs `avgWithout` when mood logs contain both).
  - **Actions:** Today checkoff, click any past cell in heatmap to backfill/toggle, `Gentle skip` recovery day toggle (clears done & marks skipped), animated Delete.
  - **Today's Mood & Energy:** 5-point selector (`Heavy`, `Low`, `Okay`, `Good`, `Great`) saved per date in `store.moodLogs`.
  - **Daily Counters Sidebar:** Increment/decrement (`+/- step`) progress counters (`Steps`, `Water (glasses)`, plus user-created custom counters with title & goal).

#### 8. Care (`/app/care` — `HealthGroup.jsx`)
- **Features:**
  - **Sub-tabs:** `Routine` and `Products`.
  - **Weekday Strip:** Select `Mon–Sun` (defaults to `'Thu'` on mount).
  - **Routine Templates & Checklists:** One-click `Minimal Skin` or `Hair Wash Day` templates; add/check/delete steps inside `Morning`, `Evening`, and `Hair` columns. *(Storage quirk: keys by `${todayKey}::${selectedWeekday}`, falling back to `store.care[todayKey]` only when `'Thu'` is selected.)*
  - **Product Shelf (`Products` tab):** Add product (`name`, `category`: `Cleansers|Serum|Moisturiser|SPF|Hair`, `expiresAt` date); highlights expiration warnings within 30 days (`Exp Nd`); toggle `In stock` / `Need to buy`; one-click `+ Groceries` button adds restock item to `store.groceries`.

#### 9. Supplements (`/app/supplements` — `HealthGroup.jsx`)
- **Features:**
  - **Time-Slot Organization:** Cards grouped by `Morning`, `Afternoon`, `Evening`.
  - **Dosing & Stock Forecasting (`forecastSupplement`):** Checking an item taken decrements `stock` by numeric `dose` (min `0.5`) and prepends `todayKey` to `log` (unchecking reverses both). Displays days remaining and predicted run-out date based on `Every day` / `Every other day` / `Weekly`.
  - **Refill & Grocery Restock:** Shows `Out` or `Running low` badge when `daysRemaining <= warningDays`; `Refill` opens Modal to add stock units; `+ Buy` pushes a refill entry to `store.groceries`.
  - **Add Form:** Name, Dose, Time of day, Frequency, Current stock, Low alert (days).

#### 10. Fitness (`/app/fitness` — `HealthGroup.jsx`)
- **Features:**
  - **Mode Toggle:** `Log` (completed workout with `recovery` feel & `prs` field) vs `Plan` (queued workout with `status: 'planned'`).
  - **Quick Templates:** `Upper Body Strength` (45m), `Zone 2 Run` (35m), `Mobility Flow` (20m).
  - **Three Columns:** Workout form, `Planned workouts` queue (with `Complete` button converting to `done`) + `Modality breakdown` bars, and `Completed history & PRs` (with animated delete).

#### 11. Groceries & Meals (`/app/groceries` — `HomeMoneyGroup.jsx`)
- **Features:**
  - **3 Tabs:** `Groceries`, `Meals this week`, `Pantry`.
  - **Groceries Tab:** Add item with quantity, category (`Produce|Dairy & Cold|Bakery|Pantry|Care & Health|Household`), estimated cost (in active currency); check off or delete items; `Clear & log to Money` banner creates an expense in `store.expenses` (if checked items' estimated total > 0) and removes checked grocery items.
  - **Meals This Week Tab:** Plan dish with weekday, meal slot (`Breakfast|Lunch|Dinner|Snack`), servings, multi-line ingredients; `Sync missing ingredients to Groceries` parses ingredient names (stripping `— qty`) and adds any item not already in `Pantry (In stock)` or `Groceries`.
  - **Pantry Tab:** Add staple + quantity; change inline stock status (`In stock | Low | Out`).
  - **Sidebar:** Live counts (`Items remaining`, `Estimated basket`, `Planned meals`) and selectable `Preferred shopping days` (`Mon–Sun`).

#### 12. Money (`/app/money` — `HomeMoneyGroup.jsx`)
- **Features:**
  - **Month Filter (`<input type="month">`) & 4 KPIs:** Period Income, Period Spending, Signed Net Cashflow + Savings Rate %, Unpaid Bills count & total. Formatted using active `profile.currency` across all 15 supported currencies.
  - **Log Expense Card:** Add expense (amount, description, category across 8 categories, person tag `You|Shared|Partner`), view filtered monthly transactions, animated delete.
  - **Monthly Budgets Card:** Set/overwrite monthly cap per expense category; color-coded `ProgressBar` (`ok` green, `near` ≥80% amber, `over` >100% red).
  - **Bills & Subscriptions Card:** Add bill (name, amount, defaults to `'Every month'` and `todayKey`), toggle paid status (`AnimatedCheck`).
  - **Income & Savings Goals Card:** Add income entry; create savings target (title, target amount); increment saved balance via `+<symbol>100` quick deposit buttons.

#### 13. Goals (`/app/goals` — `HomeMoneyGroup.jsx`)
- **Features:**
  - **Filter Tabs:** `Active` vs `Done`.
  - **Goal Creation & Cards:** Create goal with title, category (`Personal|Career|Health|Finance|Creative`), target due date; cards show progress bar computed via `computeGoalProgress()` (averages completion % across milestones, linked tasks, and 14-day linked habit consistency, or falls back to `manualProgress`), check-complete, select, delete.
  - **Goal Workspace (Right Panel):** Manage milestones (add/check + `+ Task` button promotes an incomplete step directly into today's `store.tasks` with `goalId`), toggle linked `store.habits`, and append timestamped Goal Journal notes.

#### 14. Notebook (`/app/notebook` — `NotesGroup.jsx`)
- **Features:**
  - **Left Explorer:** Search title/body/tags, filter chips (`All`, `Journal`, `Projects`, `Ideas`, `Favorites`, `Day Notes`), pinned notes float to top.
  - **Editor Toolbar:** Mode toggle (`Text` vs `Drawing`), insert Checklist (`- [ ] `), insert `[[Page Title]]` stub, insert Template (`Daily Reflection`, `Weekly Review`, `Project Brief`), Pin toggle, Favorite toggle, Delete note.
  - **Text Mode:** Title, Folder, comma-separated Tags, Markdown-style textarea, `Attach as Day note` checkbox, last-saved timestamp.
  - **Drawing Mode:** Interactive HTML5 `<canvas>` (`760×280`) with 4 pen colors (`#121417`, `#2f5bff`, `#16794c`, `#c62828`), `Clear sketch`, and automatic PNG `dataURL` persistence (`drawingData`) upon stroke completion.
  - **Knowledge Graph Panel:** Automatically parses `[[Wikilinks]]` via `extractWikilinks()` (clicking jumps to matching note or starts a pre-linked draft for missing targets) and displays clickable `Backlinks` via `findNoteBacklinks()`.

#### 15. Vision Board (`/app/vision` — `NotesGroup.jsx`)
- **Features:**
  - **Multi-Board Controls:** Switch between boards (`store.visionBoards`), create new boards, change board background theme (`Soft grid`, `Paper`, `Night`, `Blank`), `Export JSON` downloads active board + cards.
  - **Spatial Canvas:** Add cards (`+ Note`, `+ Text`, `+ Sticker`, `+ Photo`), inline-edit card text, pointer-drag cards freely across X/Y percentage coordinates (`2%–78%`), remove cards (`×`). *(Note: `+ Photo` creates a text card labeled `Photo` with no image upload/URL support.)*
  - **Selected Card Inspector:** Customize Tone (`Surface`, `Raised`, `Cobalt`, `Dark`), Width (`150–360px`), Tilt rotation (`-6°` to `+9°` in `3°` steps), and Link to an active Goal.

#### 16. Assistant (`/app/assistant` — `NotesGroup.jsx`)
- **Features:**
  - **Multi-Conversation Sidebar:** Create `New session`, switch among saved `store.conversations`.
  - **Memory Controls:** Toggle `memoryEnabled` and save personal preference strings to `store.memory`.
  - **Deterministic Chat & Action Proposals:** 6 starter prompt chips + freeform input processed by `generateAssistantResponse()`. Displays user/assistant chat bubbles and interactive **Review proposed changes** cards (`proposal`) with per-item checkboxes (`selected`), `Dismiss`, and `Confirm & apply` (`applyProposal`).

---

### C. Settings Pages (`/settings/*` — `SettingsPages.jsx`)

| Route | Screen Title | Controls & Persistence | Actual Effect / Implementation Notes |
| :--- | :--- | :--- | :--- |
| `/settings/profile` | **Profile** | Name, Pronouns, Timezone, First day (`Mon/Sun`), Time format (`12h/24h`), Daily work capacity (hrs), Daily focus goal (min), Bio (`about`) | Updates `store.profile` on `Save profile` / `Update bio` click (Note: Week start & Time format are duplicated in `Preferences`) |
| `/settings/preferences` | **Preferences & currency** | Searchable 15-currency selector (`USD, INR, EUR, GBP, JPY, AED, CAD, AUD, SGD, CHF, NZD, KRW, SEK, BRL, MXN`), First day, Time format, Units (`Metric/Imperial`) | Updates `store.profile` immediately on change; `formatCurrency()` updates all monetary UI live without converting stored numbers |
| `/settings/account` | **Local account** | Info card + `Verify local storage` button | Button only toggles local component state `checked = true` without running a `localStorage` test |
| `/settings/security` | **Security** | Two informational cards on local storage & privacy | Read-only informational page |
| `/settings/sections` | **Sections & navigation** | `Top navigation` vs `Sidebar navigation` cards, Collapse sidebar toggle, `Start page` dropdown (Overview + 15 sections), 15 `Visible sections` checkboxes | Persists `store.navigationPreferences`; affects `/` redirect, layout shell, and sub-nav/sidebar visibility |
| `/settings/notifications` | **Notifications** | Channels (`app`, `push`, `email`), `Quiet hours` + From/Until times, 5 category toggles (`reminders`, `missed`, `habitStreaks`, `bills`, `supplements`) | Persists `store.notificationPreferences`; **only the 5 category toggles affect `getSmartNotifications`**. Channels & quiet hours are not enforced |
| `/settings/memory` | **Assistant memory & style** | Toggle memory, delete individual memory items, `Clear memory`, `Formality`, `Reply length`, `Format` (`Lists|Prose|Mixed`) | Memory delete/clear & `stylePreferences.format === 'Prose'` work; `formality` & `length` are saved but unused by `assistantEngine.js` |
| `/settings/look` | **Appearance** | Theme (`Light|Dark|System`), Text size (`Normal 15px|Large 16px`), `Reduce motion`, `Translucent sticky header`, `Navigation layout` (`Top bar|Sidebar` + collapse toggle) | Fully reactive via `data-theme`, `data-text-size`, `data-motion`, `data-glass` attributes & `navigationPreferences` |
| `/settings/data` | **Data & backup** | Export full JSON / Tasks CSV / Notebook MD; Import `.json` backup; `Restore sample data`; 2-step `Start fresh (clear all)`; Trash count + `Empty trash` | Fully functional backup/restore via `hydrateStore`; Trash has no view/restore UI |
| `/settings/shared` | **Shared spaces** | Informational card explaining local-first privacy & manual JSON export | Read-only; no real multi-user sharing |
| `/settings/about` | **About & feedback** | Version badge (`v2.0`), `Check build status` button, `Feedback notes` textarea + `Save note` | **UI-only:** sets local React state flags (`upToDate`, `saved`) and discards submitted text |
| `/settings/purchase` | — | Route redirect | Redirects (`replace`) to `/settings/profile` |

---

### D. Public / Legacy Routes (`src/App.jsx`, `src/pages/SettingsPages.jsx`)
- `/login`, `/buy`: Immediate `<Navigate to="/app/today" replace />`.
- `/help/login`, `/privacy`, `/terms`, `/cookies`, `/refunds`, `/ai-and-data`, `/accessibility`, `/contact`: Render `SimplePublic` — identical generic local-first placeholder text with a `Back to Luma` link.
- `/admin/users`: Renders `AdminPage` — static `"No access"` screen with `Back to planner` button.

---

## 5. Purpose of Every Feature

1. **Overview Dashboard (`/app/dashboard`):** Gives the user a single bird's-eye analytical layer across all 6 life pillars, letting them spot imbalances (e.g., high work capacity load alongside dropping habit consistency or budget overruns) and jump straight into any actionable screen.
2. **Today (`/app/today`):** Reduces daily overwhelm by combining energy self-assessment with calendar availability and due/overdue commitments so the user decides *what actually fits today* before starting work.
3. **Tasks (`/app/tasks`):** Captures tasks rapidly via natural language without complex forms while supporting serious planning depth (subtasks, lifecycle waiting/deferred states, estimates, goal alignment, and bulk triage).
4. **Calendar (`/app/calendar`):** Anchors time-bound commitments visually and bridges unscheduled time with focus work via automated conflict detection and open-window discovery.
5. **Work (`/app/work`):** Protects sustainable workload by measuring estimated work minutes against daily capacity (`dailyWorkCapacityHours`), offering Kanban workflow visibility and objective progress tracking.
6. **Timer (`/app/timer`):** Converts planned tasks into measured deep-focus blocks while tracking interruptions (`distractions`) against a daily focus goal.
7. **Habits (`/app/habits`):** Encourages long-term consistency without punitive streak resets via `Gentle skip` recovery days, daily counters, and empirical mood-to-habit correlation feedback.
8. **Care (`/app/care`):** Separates day-of-week skin/hair routines from general tasks and prevents waste or unexpected run-outs via expiration tracking and grocery restock links.
9. **Supplements (`/app/supplements`):** Organizes daily supplement intake by time of day and automatically forecasts when supply will run out so restocks happen proactively.
10. **Fitness (`/app/fitness`):** Keeps future training intentions (`planned`) distinct from historical volume, recovery notes, and personal records (`done`).
11. **Groceries & Meals (`/app/groceries`):** Eliminates duplicate grocery buying by diffing planned meal ingredients against current Pantry stock and closes the loop by turning checked baskets into Money expenses.
12. **Money (`/app/money`):** Provides clear monthly cashflow visibility, category budget guardrails, bill reminders, and savings targets tailored to the user's preferred currency formatting.
13. **Goals (`/app/goals`):** Connects abstract ambitions to concrete daily actions (promoting milestone steps into tasks and linking recurring habits into an automatic completion score).
14. **Notebook (`/app/notebook`):** Serves as a personal knowledge base supporting structured markdown, templates, visual sketching, day notes, and networked `[[wikilink]]` thought graphs.
15. **Vision Board (`/app/vision`):** Offers a calm, spatial, non-linear canvas to keep guiding themes and visual intentions connected to measurable goals.
16. **Assistant & Quick Assistant (`/app/assistant`, Floating Drawer):** Acts as a unified query and command layer across all 15 modules while guaranteeing user control via explicit preview-and-confirm action proposals.
17. **Global Shell & Settings:** Keeps user velocity high (`Ctrl+F`, `Alt+N`, `Ctrl+K`, `Ctrl+Z`) while giving total ownership over layout, theme, currency, section visibility, and portable local backups.

---

## 6. Detailed User Flows

### Flow 1: App Entry & Initial Load
```
Browser loads "/"
   │
   ├─► StoreProvider checks localStorage["luma-planner-v1"]
   │      ├── Missing / parse error ──► createSeedData() populates realistic sample data
   │      └── Found ──► hydrateStore(saved) merges defaults for missing nested preference keys
   │
   └─► RootRedirect reads store.navigationPreferences.startPage (default: "/app/today")
          └─► Redirects to workspace route inside AppShell (Top Bar or Sidebar)
```
1. **Start point:** User opens `/` (or `/login`, `/buy`, or unknown root URL).
2. **User action:** Initial page load.
3. **Screen/component:** `StoreProvider` (`StoreContext.jsx`) → `RootRedirect` (`App.jsx`) → `AppShell` (`Shell.jsx`).
4. **Inputs/selections:** Existing `localStorage['luma-planner-v1']` (if present); `navigationPreferences.startPage`; `appearance` preferences.
5. **Post-action result:** DOM attributes (`data-theme`, `data-text-size`, `data-motion`, `data-glass`) are applied to `<html>` / `.app-shell`; seed or hydrated data populates all 16 workspace views.
6. **Destination:** Starts on `/app/today` (or user-configured start page) with smart alert dot on Bell if alerts exist.
7. **Affected data:** `localStorage['luma-planner-v1']` is written immediately on mount if newly seeded.

---

### Flow 2: Workspace Navigation & Dual-Level Page Transitions
1. **Start point:** Any workspace view (`/app/*` or `/settings/*`).
2. **User action:** Clicks a primary nav tab (e.g., `Health`), a sub-nav tab (e.g., `Calendar`), a sidebar link, or Settings entry in Profile/Sidebar.
3. **Screen/component:** `AppShell` (`Shell.jsx`) + `PageTransitionProvider` / `PageTransitionStage` (`PageTransition.jsx`) + `useSlidingIndicator` (`UI.jsx`).
4. **Inputs/selections:** Source pathname vs destination pathname; `store.appearance.reduceMotion`.
5. **Post-action result:**
   - **Nav indicators move immediately** using `actualLocation` (no delay).
   - **If `getPrimarySection(from) !== getPrimarySection(to)` (Level 1 `main`):** Content area (`PageTransitionStage`) runs a `1260ms` 3-layer blue rectangle sweep (`Bottom → Centre → Right`) with centered Luma Planner logo; underlying `displayLocation` swaps at `530ms` and scrolls window to `(0, 0)`. Header and sidebar remain stationary.
   - **If same section (Level 2 `sub`):** Current view fades/slides up (`130ms`), route swaps, new heading and body slide in (`200–220ms`).
6. **Destination:** Destination route rendered cleanly inside `.app-main` or `.settings-content`.
7. **Affected data:** None (UI/routing state only; mobile nav drawer closes automatically).

---

### Flow 3: Natural-Language Task Creation, Work Sync, Inspection & Timer Handoff
```
User types: "Finalize deck tomorrow at 3pm !high #work 45m"
   │
   ├─► parseNaturalTaskInput() extracts: date, time(15:00), priority(High), category(Work), 45m, Deep
   │
   ├─► Add Task (Tasks page or Quick Add Alt+N or Assistant Proposal)
   │      ├── Prepends to store.tasks
   │      └── Because category === "Work" ──► Also prepends copy (same ID) to store.work
   │
   ├─► Inspect / Edit on /app/tasks ──► Updates both store.tasks and matching store.work record
   │
   └─► Click Clock icon ("Focus now") ──► Sets activeTimerTaskId ──► Navigates to /app/timer
```
1. **Start point:** `/app/tasks` input bar, global `Quick Add` modal (`Alt+N`), or Assistant prompt (`Add task ...`).
2. **User action:** Enters natural-language string, optionally reviews live preview badges, submits, then clicks task to edit subtasks/goal or clicks Clock icon.
3. **Screen/component:** `Tasks` / `TimerPage` (`DayGroup.jsx`) or `QuickAddDialog` (`Shell.jsx`).
4. **Inputs/selections:** Freeform text, inspector fields (Status, Priority, Repeat, Goal link, Subtasks), bulk checkboxes, or timer mode/presets.
5. **Post-action result:**
   - Task is added to `store.tasks` (and `store.work` if `category === 'Work'`).
   - Selecting `Focus now` sets `activeTimerTaskId` and opens `/app/timer` pre-bound to that task.
   - Completing or logging the timer creates an entry in `store.timerSessions` with `taskId`, advancing the daily focus goal progress bar. *(Note: `task.actualMinutes` is not auto-incremented by Timer.)*
6. **Destination:** `/app/tasks` (or `/app/timer` on focus handoff).
7. **Affected data:** `store.tasks`, `store.work`, `store.timerSessions`, `store.trash` (on single-task delete in Tasks), Overview Productivity charts, Today completion ring.

---

### Flow 4: Calendar Scheduling, Drag-and-Drop & Free-Slot Time-Blocking
1. **Start point:** `/app/calendar` (or Today Schedule card's `Block focus time` CTA).
2. **User action:** Clicks `+ New event`, double-clicks a Month cell, drags an event chip onto another day cell, or clicks `Book` on an Open Slot.
3. **Screen/component:** `CalendarPage` or `Today` (`DayGroup.jsx`) + `detectConflicts`/`findFreeSlots` (`dates.js`).
4. **Inputs/selections:** Title, Date, Start time, Duration (min), Buffer (min), Category (`Personal|Work|Health|Focus`).
5. **Post-action result:** Event is created/updated/moved in `store.events`; conflict detector recalculates overlaps (including `bufferMinutes`); free slots (`08:00–20:00`, `≥30m`) recompute immediately.
6. **Destination:** Updated Calendar Month/Week/Agenda view (or Today schedule list).
7. **Affected data:** `store.events`, Smart Notifications (conflict alert), Today briefing & Overview readiness score.

---

### Flow 5: Habits, Recovery Skips, Mood Correlation & Daily Counters
1. **Start point:** `/app/habits`.
2. **User action:** Creates a habit with cue & weekdays, clicks today's check or any heatmap cell, clicks `Gentle skip`, selects today's mood chip, or taps `+/-` on a daily counter.
3. **Screen/component:** `Habits` (`HealthGroup.jsx`).
4. **Inputs/selections:** Habit title, cue, category, weekdays; mood (`Heavy..Great`); counter title/goal/increments.
5. **Post-action result:** Toggles `habit.done[dateKey]` or `habit.skipped[dateKey]` (mutually exclusive for that date); streak & consistency % recalculate immediately; mood check-in upserts today's entry in `store.moodLogs` and triggers live Mood Correlation calculation (`avgWith` vs `avgWithout`).
6. **Destination:** `/app/habits` with updated heatmap, badges, and progress bars.
7. **Affected data:** `store.habits`, `store.moodLogs`, `store.counters`, Linked Goal progress (`Goals`), Smart Notifications (`habitStreaks`), Overview Health charts.

---

### Flow 6: Care Routines, Product Expiration & Supplement Forecasting -> Groceries
1. **Start point:** `/app/care` or `/app/supplements`.
2. **User action:**
   - **Care:** Selects weekday, applies template or adds Morning/Evening/Hair step; switches to `Products` tab, marks product `Need to buy`, clicks `+ Groceries`.
   - **Supplements:** Checks supplement taken (`stock` decreases by `dose`), notices `Running low`/`Out` warning, clicks `Refill` (adds stock) or `+ Buy`.
3. **Screen/component:** `Care` and `Supplements` (`HealthGroup.jsx`).
4. **Inputs/selections:** Weekday, step title, product name/category/expiration; supplement dose/frequency/stock/warning days; refill quantity.
5. **Post-action result:** Care routines update under `store.care[todayKey::weekday]`; Supplements update `stock` & `log` and re-forecast run-out date; restock CTAs append items directly to `store.groceries`.
6. **Destination:** Updated Care/Supplements views; restock items appear in `/app/groceries`.
7. **Affected data:** `store.care`, `store.careProducts`, `store.supplements`, `store.groceries`, Smart Notifications & Overview Health KPIs.

---

### Flow 7: Meal Planning -> Pantry Diff -> Grocery Checkout -> Money Expense
```
[Meals this week] Add dishes + multi-line ingredients
   │
   └─► Click "Sync missing ingredients to Groceries"
          ├── Checks store.pantry (In stock) + existing store.groceries (list)
          └── Appends only missing ingredients to Groceries list
                 │
                 ▼
[Groceries tab] Check off purchased items
   │
   └─► Click "Clear & log to Money"
          ├── If summed estimatedCost > 0 ──► Adds expense ("Groceries", category: "Groceries") to store.expenses
          └── Deletes checked items from store.groceries
```
1. **Start point:** `/app/groceries` (`Meals this week` tab).
2. **User action:** Plans meal with ingredients → clicks `Sync missing ingredients to Groceries` → switches to `Groceries` tab, checks items off → clicks `Clear & log to Money`.
3. **Screen/component:** `Groceries` (`HomeMoneyGroup.jsx`).
4. **Inputs/selections:** Meal day/slot/servings/ingredients; Pantry statuses (`In stock|Low|Out`); Grocery quantities/estimated costs/checked state.
5. **Post-action result:** Missing ingredients populate shopping list; checkout logs one consolidated `Groceries` expense in `store.expenses` (when `estimatedCost` sum > 0) and removes checked items from `store.groceries`.
6. **Destination:** Cleared shopping list in `/app/groceries`; new transaction visible in `/app/money` and Overview Home & Money charts.
7. **Affected data:** `store.groceries`, `store.pantry`, `store.expenses`, Money budget utilization bars.

---

### Flow 8: Financial Tracking, Budgets, Bills & Currency Switching
1. **Start point:** `/app/money` (and `/settings/preferences`).
2. **User action:** Selects month filter, logs income/expenses, sets category budget caps, toggles bills paid, adds `+<currency>100` to savings goals, or changes display currency in `/settings/preferences`.
3. **Screen/component:** `Money` (`HomeMoneyGroup.jsx`), `SettingsPreferences` (`SettingsPages.jsx`).
4. **Inputs/selections:** Month (`YYYY-MM`), Expense amount/category/person, Budget cap, Income source, Bill paid checkbox, Currency code.
5. **Post-action result:** Monthly cashflow KPIs, savings rate, and color-coded budget bars update immediately; switching `profile.currency` dynamically reformats symbols, grouping, and decimals across all modules without altering stored numeric values.
6. **Destination:** `/app/money` (and all currency-bearing views across the app).
7. **Affected data:** `store.expenses`, `store.incomes`, `store.budgets`, `store.bills`, `store.savingsGoals`, `store.profile.currency`, Overview Home & Money section.

---

### Flow 9: Goal Setting, Milestone Promotion & Cross-Entity Progress Rollup
1. **Start point:** `/app/goals`.
2. **User action:** Creates goal → adds milestones → clicks `+ Task` on a milestone, toggles linked habits, or logs a Goal Journal entry.
3. **Screen/component:** `Goals` (`HomeMoneyGroup.jsx`).
4. **Inputs/selections:** Goal title, category, due date; milestone titles; habit link checkboxes; journal text.
5. **Post-action result:** `+ Task` creates a task for today in `store.tasks` with `goalId` attached; `computeGoalProgress()` automatically averages milestone %, linked task completion %, and 14-day linked habit consistency % whenever tasks, habits, or milestones change.
6. **Destination:** `/app/goals` (promoted tasks also appear in `/app/today` and `/app/tasks`).
7. **Affected data:** `store.goals`, `store.tasks`, `store.habits`, Today Life Pulse, Overview Goals charts.

---

### Flow 10: Notebook Wikilinks, Sketching & Vision Board Canvas
1. **Start point:** `/app/notebook` or `/app/vision`.
2. **User action:**
   - **Notebook:** Creates/selects page, switches between `Text` (inserting templates/`[[Wikilinks]]`) and `Drawing` (sketching on `<canvas>`), clicks `[[Link]]` or Backlink chip, clicks `Save page`/`Save changes`.
   - **Vision Board:** Creates/switches boards, changes canvas theme, adds `Note`/`Text`/`Sticker`/`Photo` cards, drags cards across canvas, edits tone/width/tilt/goal link in Selected Card Inspector, or clicks `Export JSON`.
3. **Screen/component:** `Notebook` and `Vision` (`NotesGroup.jsx`).
4. **Inputs/selections:** Note title/folder/tags/body/dayNote/pin/favorite/pen color; Vision board name/theme, card text/X/Y/width/rotation/color/`goalId`.
5. **Post-action result:** Clicking an existing `[[Wikilink]]` opens that note; clicking an uncreated `[[Wikilink]]` opens a pre-titled linked draft; canvas strokes serialize to PNG `dataURL`; Vision Board cards persist live positions/styling and export cleanly as `.json`.
6. **Destination:** Updated `/app/notebook` or `/app/vision`.
7. **Affected data:** `store.notes`, `store.visionBoards`, `store.activeBoardId`, `store.boardItems`, Global Search, Overview Notes section.

---

### Flow 11: Assistant Proposals, Memory, Undo & Data Backup
1. **Start point:** `/app/assistant` or bottom-right `Ask` drawer (`Ctrl+K`), followed by `/settings/data` or Header Undo.
2. **User action:** Sends query/command (e.g., `"What matters today?"`, `"Plan groceries from meals"`, `"Add task Review Q4 tomorrow !high"`) → reviews Proposal Card → unchecks unwanted items → clicks `Confirm & apply` → optionally clicks `Undo` (`Ctrl+Z`).
3. **Screen/component:** `Assistant` (`NotesGroup.jsx`), `GlobalAssistantDrawer` (`Shell.jsx`), `StoreProvider` (`StoreContext.jsx`), `SettingsData` (`SettingsPages.jsx`).
4. **Inputs/selections:** Chat prompt, proposal item checkboxes, memory toggle/text, JSON backup file.
5. **Post-action result:** `generateAssistantResponse` reads live planner state without mutating anything; clicking `Confirm & apply` calls `applyProposal`, atomically committing selected items into `tasks`/`work`/`events`/`habits`/`groceries`/`expenses`/`goals`/`notes` as one undoable snapshot; clicking `Undo` cleanly rolls back all applied items.
6. **Destination:** Chat log shows `"Applied"` state + toast feedback.
7. **Affected data:** `store.conversations`, `store.memory`, `store.memoryEnabled`, plus any target entity lists created/rescheduled by the proposal; persisted in `localStorage['luma-planner-v1']`.

---

## 7. Cross-Module Relationships

### Dependency Matrix

| Source Module | Target Module(s) | Exact Relationship / Data Flow | Sync Direction |
| :--- | :--- | :--- | :--- |
| **Today** | `Tasks`, `Calendar`, `Habits`, `Money`, `Goals`, `Timer`, `Notebook` | Reads tasks/events/habits/expenses/goals for `computeDailyBriefing`; `Move to today` updates overdue `tasks`; `Block focus time` creates `events`; Clock icon sets `activeTimerTaskId` -> `/app/timer`; `End-of-day review` saves `notes` (Day Note). | Read + Write |
| **Tasks** | `Work`, `Timer`, `Goals`, `Calendar`, `Trash` | Creating/editing `category: 'Work'` mirrors to `store.work`; `goalId` links to Goals progress; Clock launches `/app/timer`; dated open tasks render on Calendar when `Show dated tasks` is checked; single delete pushes to `store.trash`. *(Asymmetric: single delete in Tasks leaves `store.work` intact.)* | Two-way partial |
| **Work** | `Tasks`, `Timer` | `Work.add()` writes duplicate-ID item to both `store.work` & `store.tasks`; `updateWorkStatus` syncs `done` to `store.tasks` (not `status`); `removeWork` deletes from both; `Focus` launches Timer. | Two-way partial |
| **Timer** | `Tasks`, `Profile`, `Overview` | Reads incomplete `store.tasks` via `activeTimerTaskId`; writes completed sessions to `store.timerSessions` and compares daily total against `profile.dailyFocusGoalMinutes`. *(Does not update `task.actualMinutes`.)* | Read tasks, Write `timerSessions` |
| **Habits** | `Goals`, `Overview`, `Notifications` | Linked habits feed 14-day consistency into `computeGoalProgress`; uncompleted planned today habits trigger smart notifications; mood logs correlate with habit checkoffs. | Read by downstream |
| **Care** | `Groceries`, `Overview`, `Today` | `Products` marked `Need to buy` -> `+ Groceries` appends to `store.groceries`; expiring products (`≤30d`) appear in Today briefing; today routine completion shows in Overview Health. | Write to `groceries` |
| **Supplements** | `Groceries`, `Overview`, `Notifications`, `Today` | Low/empty forecast triggers `+ Buy` -> `store.groceries`, Smart Notifications, Today alerts, and Overview KPI. | Write to `groceries` |
| **Groceries & Meals** | `Money`, `Overview` | Meal sync diffs `groceries` (`meal` vs `list`) against `pantry` (`In stock`); checkout (`Clear & log to Money`) creates `Groceries` expense in `store.expenses`. | Write to `expenses` |
| **Money** | `Preferences`, `Today`, `Overview`, `Notifications` | Formats values via `profile.currency`; feeds Today Life Pulse, Overview Cashflow/Budgets/Savings, and Smart Notifications (unpaid bills & over-budget). | Read by downstream |
| **Goals** | `Tasks`, `Habits`, `Vision Board`, `Overview`, `Today` | Aggregates milestones + linked `tasks` + linked `habits`; `+ Task` creates task in `store.tasks` with `goalId`; Vision Board cards optionally link `goalId`. | Two-way (`tasks`/`habits`) |
| **Notebook** | `Today`, `Overview`, `Search` | Day notes (`dayNoteDate`) can originate from `Today` reflections or `Quick Add`; internal `[[Wikilinks]]` power backlinks & Overview link counts. | Read/Write |
| **Assistant** | All 15 modules | Reads entire store for grounded answers; `applyProposal` writes Tasks (+Work), RescheduleTask, Events, Habits, Groceries, Expenses, Goals, Notes. | Read all, Atomic Write |
| **Settings** | Entire App | `appearance` themes/motion/glass CSS; `navigationPreferences` shell layout/sections/start page; `profile` formats (currency/weekStart/timeFormat/capacities); `data` backup/reset. | Global config |

### Key Architectural Quirks in Cross-Module Sync
1. **Tasks ↔ Work Split-Collection Mirroring:** Work items with `category === 'Work'` are stored as **two separate objects with the same `id`** in `store.tasks` and `store.work`.
   - `Tasks` single-delete (`remove`) removes from `store.tasks` and moves to `store.trash`, **leaving an orphaned item in `store.work`**.
   - `Work` status changes sync `done` back to `store.tasks`, **not** lifecycle `status` (because Tasks uses `'Active' | 'Waiting on' | 'Deferred'` while Work uses `'To do' | 'In progress' | 'Waiting' | 'Done'`).
2. **Trash System Coverage:** Only single-item deletion in `Tasks` (`Tasks.remove`) pushes items into `store.trash`. Batch-deleting tasks, deleting notes, workouts, expenses, events, habits, goals, care steps, or vision cards deletes immediately without trashing.

---

## 8. Global Components and Shared Systems

### 1. State Management, History & Persistence (`src/context/StoreContext.jsx`)
- **`STORAGE_KEY = 'luma-planner-v1'`**: Initialized synchronously via `hydrateStore(JSON.parse(saved))` or `createSeedData()`. Every `store` update immediately serializes to `localStorage`.
- **Undo / Redo Engine:** Maintains `past` and `future` arrays (capped at **25 states each**). Exposes `commit(updater, recordHistory = true)`, `update(key, value, recordHistory = true)`, `undo()`, and `redo()`, plus global `Ctrl/Cmd+Z` and `Ctrl/Cmd+Shift+Z` shortcuts (ignored inside inputs/textareas/selects).
- **Atomic Proposal Applier (`applyProposal`):** Commits all selected proposal items from Assistant / Quick Assistant in one single `commit()` call so they undo/redo together.
- **Toast Queue (`notify`, `dismissToast`):** Stores up to 4 active toast messages with a `4200ms` auto-timeout.
- **Cross-Screen Timer Handoff:** Stores ephemeral `activeTimerTaskId` state so `Today`, `Tasks`, and `Work` can launch `/app/timer` focused on a specific task.

### 2. Design System & Shared UI Primitives (`src/components/UI.jsx`, `src/index.css`)
- **CSS Token & Surface System (`src/index.css`):**
  - Themes toggled via `document.documentElement.dataset.theme` (`'light' | 'dark'`, resolved from `'system'` via `matchMedia`), `data-text-size` (`'normal' | 'large'`), `data-motion` (`'normal' | 'reduced'`), and `.app-shell[data-glass]` (`'true' | 'false'`).
  - Surface hierarchy classes via `SurfaceCard`: `.card` (standard), `.card.featured` (elevated hero cards), `.card.elevated`, `.card.inset`, `.card.raised`, `.card.nested`, `.card.compact`, `.card.interactive`.
- **Interactive Primitives (`UI.jsx`):**
  - `Brand`, `Page` (title/subtitle/actions header wrapper), `EmptyState`, `ProgressBar`.
  - `useSlidingIndicator(containerRef, watchKey, selector)`: Measures `.offsetLeft/.offsetTop/.offsetWidth/.offsetHeight` on `useLayoutEffect`, `ResizeObserver`, `document.fonts.ready`, and `window.resize` to animate active pills smoothly in `.section-nav`, `.sub-nav`, `.app-sidebar`, and `SegmentedTabs`.
  - `SegmentedTabs`: Accessible tablist / toggle group with sliding indicator pill.
  - `AnimatedCheck`, `useAnimatedDelete(190ms)`, `CollapsibleItem`, `TaskLine` (animated checkmark + 185ms collapse animation on delete, skipped when reduced motion is active).
  - `Modal` (ESC-to-close + backdrop click-to-close), `TransitionPanel` (CSS key-triggered swap animation), `ToastRegion`.

### 3. SVG Charting Library (`src/components/DashboardCharts.jsx`)
Zero external charting packages; all charts are custom accessible SVG/HTML components reacting to theme CSS variables with hover/focus tooltips:
- `CircularProgress` (progress rings)
- `DonutChart` (supports both donut & solid pie modes + interactive slice/legend highlighting)
- `VerticalBarChart` (multi-series grouped vertical bars + `HistogramChart` wrapper)
- `HorizontalBarChart` (labeled proportion bars)
- `LineAreaChart` (SVG polyline + translucent area fill + interactive nodes)
- `HeatmapGridChart` (14-column × 2-row 28-day grid)
- `ChartEmpty` (fallback card)

### 4. Navigation & Transition System (`src/components/PageTransition.jsx`, `src/utils/pageTransition.js`)
- Separates `actualLocation` (used immediately by nav indicators and Settings sidebar active highlight) from `displayLocation` (held during animation and swapped at `530ms` for Level 1 or `130ms` for Level 2).
- Coalesces rapid navigation clicks before swap, escalates an active Level 2 transition to Level 1 if a primary section link is clicked mid-flight, and queues at most one follow-up transition during exit reveal.

### 5. Pure Logic & Intelligence Engines (`src/utils/*`)
- **`nlp.js` (`parseNaturalTaskInput`):** Extracts `!high/!med/!low`, `urgent/asap/critical`, `#work/#personal/#health/#home/#finance/#study/#deep/#quick/#customtag`, durations (`45m`, `1.5h`), relative dates (`today`, `tomorrow`, `next week`, weekday names), and times (`3pm`, `14:30`).
- **`dates.js`:** Local `YYYY-MM-DD` key math (`toDateKey`, `addDays`, `daysBetween`), configurable week arrays (`getWeekDays` Mon vs Sun), `12h`/`24h` time formatter, `detectConflicts` (accounting for `bufferMinutes`), and `findFreeSlots` (`08:00–20:00`, min gap `30m`).
- **`currency.js`:** 15 currency definitions with `Intl.NumberFormat` formatting, fallback symbol rendering, signed formatting, and live search filtering.
- **`analytics.js`:** `calculateHabitMetrics` (90-day lookback gentle streak), `calculateHabitMoodCorrelation`, `forecastSupplement`, `computeGoalProgress`, `computeFinanceSummary`, `extractWikilinks`, `findNoteBacklinks`, `computeDailyBriefing`, `getSmartNotifications`, `computeDashboardOverview`.
- **`assistantEngine.js`:** Deterministic 9-branch router supporting task/habit/expense creation commands, meal-to-grocery pantry diffing, calendar free-slot time-blocking, budget/cashflow summary, active goals + milestone promotion, health/supplement alerts, weekly review note generation, capability help, and energy-aware daily briefing fallback.
- **`seedData.js`:** Relative-date seed generator (`createSeedData`), blank slate builder (`createEmptyData`), and safe hydration merger (`hydrateStore`).

---

## 9. Data Models and Important Entities

All persisted state lives in a single JSON object under **`localStorage['luma-planner-v1']`**:

| Store Key | Type | Item Shape / Fields | Used By | Unused / Partial Fields |
| :--- | :--- | :--- | :--- | :--- |
| `profile` | Object | `name`, `pronouns`, `timezone`, `language`, `weekStart`, `timeFormat`, `units`, `currency`, `assistantOn`, `about`, `dailyWorkCapacityHours`, `dailyFocusGoalMinutes` | Today, Calendar, Work, Timer, Money, Groceries, Dashboard, Settings | `language`, `assistantOn` (no UI or runtime checks) |
| `appearance` | Object | `theme` (`'light'\|'dark'\|'system'`), `accent` (`'cobalt'`), `textSize` (`'normal'\|'large'`), `reduceMotion` (`bool`), `glass` (`bool`) | StoreProvider, PageTransition, Shell, SettingsLook | `accent` (hardcoded `'cobalt'`, no picker UI) |
| `dailyCheckIn` | Map `<dateKey, Obj>` | `{ energy: 'Low'\|'Steady'\|'Peak', intention, reflection }` | Today, Dashboard, Assistant | — |
| `tasks` | Array | `{ id, title, date, time, category, priority, done, status ('Active'\|'Waiting on'\|'Deferred'), repeat, estimatedMinutes, actualMinutes, focusLevel, goalId, tags[], subtasks[{id,title,done}], blockedBy[], type? }` | Today, Tasks, Calendar, Timer, Goals, Dashboard, Search, Assistant | `blockedBy` (no UI); `repeat` (no auto-recurrence); `actualMinutes` (never updated by Timer); `tags` (only parsed on NLP create, not editable) |
| `events` | Array | `{ id, title, time, durationMinutes, bufferMinutes, date, category, repeat, notes }` | Today, Calendar, Dashboard, Search, Assistant | `repeat` (no UI or recurrence); `notes` (not rendered/editable in Event Modal) |
| `work` | Array | `{ id, title, time, priority, done, status ('To do'\|'In progress'\|'Waiting'\|'Done'), project, estimatedMinutes, date, category, repeat, subtasks }` | Work, Tasks (partial sync), Dashboard, Search | `subtasks`, `repeat` (unused in Work UI) |
| `workObjectives` | Array | `{ id, title, progress (0–100), project }` | Work | — |
| `timerSessions` | Array | `{ id, label, duration, durationMinutes, taskId, distractions, date }` | Timer, Today, Dashboard, Assistant | — |
| `habits` | Array | `{ id, title, category, difficulty, cue, plannedWeekdays[], done: {<dateKey>: bool}, skipped: {<dateKey>: bool}, goalId }` | Habits, Today, Goals, Dashboard, Search, Assistant | `difficulty` (no UI in Habits); `habit.goalId` (Goals links via `goal.linkedHabitIds` instead) |
| `habitChecks` | Object | `{}` | Seed only | Completely unused legacy placeholder |
| `moodLogs` | Array | `{ id, date, mood ('Heavy'\|'Low'\|'Okay'\|'Good'\|'Great'), energy?, note? }` | Habits, Dashboard | `energy` & `note` exist in seed data; UI logs only `mood` |
| `counters` | Array | `{ id, title, value, goal, step }` | Habits | No reset-by-day, edit, or delete UI |
| `care` | Map `<key, Obj>` | Key: `` `${todayKey}::${weekday}` `` (or legacy `todayKey`); Value: `{ Morning: [{id,title,done}], Evening: [...], Hair: [...] }` | Care, Dashboard | Coupled to `todayKey` so routines disappear on new calendar day |
| `careProducts` | Array | `{ id, name, category, needToBuy, expiresAt }` | Care, Today, Assistant | No delete/edit button in Care |
| `supplements` | Array | `{ id, title, dose, frequency, timeOfDay, stock, warningDays, done, log[] }` | Supplements, Today, Dashboard, Search, Assistant | No delete/edit UI; `done` boolean never resets daily |
| `workouts` | Array | `{ id, title, type, status ('planned'\|'done'), minutes, recovery, note, date, prs }` | Fitness, Dashboard, Assistant | Planned items cannot be deleted until completed |
| `groceries` | Array | List item: `{ id, title, done, date, kind:'list', quantity, category, estimatedCost, list }` <br>Meal item: `{ id, title, done, date, kind:'meal', mealDay, mealSlot, ingredients[], servings }` | Groceries, Care, Supplements, Dashboard, Search, Assistant | `list` metadata not displayed/filtered in Groceries UI |
| `pantry` | Array | `{ id, name, status ('In stock'\|'Low'\|'Out'), quantity }` | Groceries, Dashboard, Assistant | No delete/edit button in Pantry |
| `shoppingDays` | Array | `['Sat', ...]` (`Mon–Sun`) | Groceries | Advisory only; not checked by notifications |
| `expenses` | Array | `{ id, amount, title, category, date, person }` | Money, Groceries, Dashboard, Search, Assistant | — |
| `incomes` | Array | `{ id, amount, source, date, person }` | Money, Dashboard, Assistant | No delete/edit UI for logged incomes; `person` hardcoded `'You'` |
| `bills` | Array | `{ id, title, amount, frequency, firstPayment, paid }` | Money, Today, Dashboard, Notifications, Assistant | `frequency`, `firstPayment` unused in recurrence/UI; no delete UI |
| `budgets` | Map `<cat, num>` | `{ [category]: monthlyCap }` | Money, Today, Dashboard, Notifications, Assistant | No delete UI (overwrite only) |
| `savingsGoals` | Array | `{ id, title, saved, target }` | Money, Dashboard | Only `+100` increment button; no custom deposit/edit/delete |
| `goals` | Array | `{ id, title, category, priority, done, dueDate, color, manualProgress, progressMode, linkedTaskIds[], linkedHabitIds[], steps[{id,title,done}], journal[{id,date,text}], note }` | Goals, Today, Vision, Dashboard, Search, Assistant | `priority`, `color`, `manualProgress`, `progressMode`, `note` have no edit UI in Goals |
| `notes` | Array | `{ id, title, folder, tags[], pinned, favorite, mode ('Text'\|'Drawing'), body, drawingData?, dayNoteDate, updatedAt }` | Notebook, Today, Dashboard, Search, Assistant | — |
| `visionBoards` | Array | `{ id, name, theme }` | Vision, Dashboard | No board rename or delete UI |
| `activeBoardId` | String | Selected board ID | Vision | — |
| `boardItems` | Array | `{ id, boardId, kind ('Note'\|'Text'\|'Sticker'\|'Photo'), text, x, y, width, rotation, color, goalId }` | Vision, Search, Dashboard | `Photo` kind renders identical text card (no image URL/upload) |
| `conversations` | Array | `{ id, title, messages: [{role, text}] }` | Assistant | No conversation rename or delete UI |
| `memory` | Array | `{ id, title, enabled }` | Assistant, SettingsMemory | `enabled` per-item flag unused (only global `memoryEnabled` checked; memory content isn't injected into engine reasoning, only counted) |
| `memoryEnabled` | Boolean | `false` default | Assistant, SettingsMemory | — |
| `assistantInstructions` | String | `""` | Seed only | Completely unused; no UI |
| `account` | Object | `{ signedIn: false, email: '', backupEmail: '' }` | Seed only | Completely unused legacy placeholder |
| `trash` | Array | `[{ type: 'task', item, deletedAt }]` | Tasks, SettingsData | Only Tasks single-delete writes here; SettingsData only shows count & `Empty trash` (no restore UI) |
| `notificationPreferences` | Object | `{ app, push, email, quiet, quietFrom, quietUntil, morningSummary, reminders, missed, habitStreaks, bills, supplements }` | SettingsNotifications, Smart Notifications | `app`, `push`, `email`, `quiet`, `quietFrom`, `quietUntil`, `morningSummary` are never enforced |
| `navigationPreferences` | Object | `{ startPage, layout, sidebarCollapsed, hiddenSections[], sectionOrder[] }` | App, Shell, SettingsLook, SettingsSections | `sectionOrder` has no UI and does not reorder nav |
| `dashboardPreferences` | Object | `{ timeframe, sectionOrder[], hiddenSections[] }` | DashboardPage | — |
| `stylePreferences` | Object | `{ formality, length, emoji, format }` | SettingsMemory, AssistantEngine | Only `format === 'Prose'` affects Assistant; `formality`, `length` unused; `emoji` has no UI |

---

## 10. Current Implementation Status

| Module / Area | Status | Route / File | Summary of Reality |
| :--- | :--- | :--- | :--- |
| **Overview Dashboard** | **Fully Functional** | `/app/dashboard` (`DashboardPage.jsx`, `DashboardCharts.jsx`, `analytics.js`) | All 6 sections, 4 timeframe filters, layout customization, SVG charts, supporting band, and expanded modal work end-to-end against live store. |
| **Today** | **Fully Functional** | `/app/today` (`DayGroup.jsx`) | Energy selector, dynamic briefing, intention persistence, week strip, conflict/slot booking, task check/timer launch, life pulse, reflection -> Notebook save all functional. |
| **Tasks** | **Mostly Functional** | `/app/tasks` (`DayGroup.jsx`, `nlp.js`) | Live NLP, filters, grouping, bulk actions, subtasks, goal linking, and inspector edits work. Minor gaps: Work-delete orphan, non-recurring `repeat`, uneditable `tags`/`blockedBy`. |
| **Calendar** | **Mostly Functional** | `/app/calendar` (`DayGroup.jsx`, `dates.js`) | Month/Week/Agenda, drag-and-drop reschedule, open slots, conflict detection, event CRUD work. Event `notes` & `repeat` omitted in modal; month grid hardcoded Monday-first even if `weekStart: 'Sun'`. |
| **Work** | **Mostly Functional** | `/app/work` (`DayGroup.jsx`) | Capacity bar, Day list, 4-column Kanban, Objectives sliders, Timer launch, and clean delete work. Kanban uses dropdown status changes (not drag-and-drop). |
| **Timer** | **Partially Functional** | `/app/timer` (`DayGroup.jsx`) | Stopwatch, Countdown, task linking, distraction log, presets, and session logging work. `Work / rest` lacks automatic rest phase; completed time does not update `task.actualMinutes`. |
| **Habits** | **Mostly Functional** | `/app/habits` (`HealthGroup.jsx`, `analytics.js`) | Week/Month heatmaps, gentle skips, streaks, mood logging, mood correlations, and counters work. Habits cannot be edited after creation; counters lack daily reset & delete. |
| **Care** | **Partially Functional** | `/app/care` (`HealthGroup.jsx`) | Templates, checklists, expiration warnings, and `+ Groceries` work. Major usability quirk: `selectedWeekday` initializes to `'Thu'` and keys routines by `${todayKey}::${weekday}`, resetting visibility each new day; no delete on CareProducts. |
| **Supplements** | **Mostly Functional** | `/app/supplements` (`HealthGroup.jsx`) | Time slots, dose decrement, run-out forecast, refill modal, and `+ Buy` work. Lacks delete/edit UI and automatic daily reset of `done` checkbox. |
| **Fitness** | **Mostly Functional** | `/app/fitness` (`HealthGroup.jsx`) | Plan vs Log modes, templates, modality chart, PR history, and completing planned workouts work. Planned items lack a delete button before completion. |
| **Groceries & Meals** | **Mostly Functional** | `/app/groceries` (`HomeMoneyGroup.jsx`) | Shopping list, meal planning, pantry-aware ingredient sync, shopping days, and checkout-to-Money expense logging work. Lacks Pantry/Meal edit and Pantry delete. |
| **Money** | **Mostly Functional** | `/app/money` (`HomeMoneyGroup.jsx`, `currency.js`) | Month filter, 15 currencies, expense CRUD, budget bars, bill toggle, income & `+100` savings deposits work. Lacks delete/edit for bills, budgets, incomes, and savings targets. |
| **Goals** | **Mostly Functional** | `/app/goals` (`HomeMoneyGroup.jsx`) | Multi-source auto progress, milestone `+ Task` promotion, habit linking, and goal journal work. Lacks edit UI for goal metadata/priority/manual progress toggle. |
| **Notebook** | **Fully Functional** | `/app/notebook` (`NotesGroup.jsx`) | Search, filters, folders, tags, templates, pin/star, Day notes, real `<canvas>` drawing + PNG persistence, and bidirectional `[[Wikilinks]]`/backlinks all work. |
| **Vision Board** | **Partially Functional** | `/app/vision` (`NotesGroup.jsx`) | Multi-board, themes, pointer dragging, card inspector, goal links, and JSON export work. `+ Photo` is text-only (no image support); boards cannot be renamed or deleted. |
| **Assistant & Quick Ask** | **Functional (Deterministic)** | `/app/assistant` (`NotesGroup.jsx`, `Shell.jsx`, `assistantEngine.js`) | Conversational queries & proposals work locally via regex/keyword logic. No LLM API; conversations cannot be deleted/renamed; style & memory options are mostly cosmetic. |
| **Global Shell & Transitions** | **Fully Functional** | `Shell.jsx`, `PageTransition.jsx`, `StoreContext.jsx` | Top/Sidebar switching, sliding indicators, Level 1/2 transitions, Undo/Redo, Search, Quick Add, Smart Notifications, Toasts all functional. |
| **Settings (11 Pages)** | **Mixed** | `/settings/*` (`SettingsPages.jsx`) | `Profile`, `Preferences & currency`, `Sections`, `Look`, and `Data` (export/import/reset) are functional; `Account` ("Verify"), `Notifications` (channels/quiet), `Memory` (formality/length), and `About` ("Check build" / "Feedback") are **UI-only/partial**; `Security` & `Shared` are static info; `/settings/purchase` redirects. |
| **Public / Auth / Admin** | **Stubbed / Redirected** | `/login`, `/buy`, `/admin/users`, `/privacy`, etc. (`App.jsx`, `SettingsPages.jsx`) | `/login` & `/buy` redirect immediately to `/app/today`; `/admin/users` is static `"No access"`; 8 legal/help routes share one generic `SimplePublic` text screen. |

---

## 11. Incomplete, Missing and Unverified Functionality

### 1. UI-Only & Non-Enforced Controls
- **Settings → About & feedback (`/settings/about`):** `Check build status` sets `upToDate = true` in React state only; `Feedback notes` submission clears the textarea and shows `"Feedback saved locally"` without saving text anywhere (`localStorage` or store).
- **Settings → Local account (`/settings/account`):** `Verify local storage` flips React state `checked = true` without actually testing `localStorage` read/write quota.
- **Settings → Notifications (`/settings/notifications`):** `app` (in-app toggle), `push`, `email`, `quiet`, `quietFrom`, `quietUntil`, and `morningSummary` are stored in `notificationPreferences` but **ignored** by `getSmartNotifications()` (only `missed`, `reminders`, `habitStreaks`, `supplements`, and `bills` are checked; browser `Notification` API is not wired).
- **Settings → Assistant memory & style (`/settings/memory`):** `Formality` and `Reply length` save to `stylePreferences` with zero effect on `assistantEngine.js`. Personal `memory` items are counted in reply text (`"Remembering N personal preference(s)"`) rather than altering recommendations or NLP.

### 2. Incomplete CRUD & Missing Management Flows
- **Trash Recovery Missing:** `Tasks.remove()` sends deleted tasks to `store.trash`, and `SettingsData` displays the count and an `Empty trash` button, but there is **no UI anywhere to inspect or restore deleted items**.
- **Missing Delete / Edit Actions Across Modules:**
  - `Work`: Cannot edit existing work items or delete `workObjectives`.
  - `Habits`: Cannot edit an existing habit (title/cue/weekdays); cannot edit or delete `counters`.
  - `Care`: Cannot delete `careProducts`.
  - `Supplements`: Cannot edit or delete supplements.
  - `Fitness`: Cannot delete `planned` workouts (only `done` workouts have a delete button).
  - `Groceries & Meals`: Cannot edit meals or delete/edit `pantry` items.
  - `Money`: Cannot edit/delete `bills`, `budgets`, `incomes`, or `savingsGoals` (and savings can only be funded in fixed `+100` increments).
  - `Vision Board`: Cannot rename or delete boards; `+ Photo` button creates a plain text card with no image picker or URL input.
  - `Assistant`: Cannot rename or delete conversation threads.

### 3. Broken, Asymmetric, or Non-Automated Logic
- **Tasks ↔ Work Deletion Orphan:** Deleting a `Work`-category task inside `/app/tasks` deletes it from `store.tasks` only, leaving its duplicate record alive inside `store.work` (and still counted in Work capacity load and Overview `workCapacityPct`). Batch-deleting tasks inside `/app/tasks` skips `store.trash` and also leaves `store.work` orphaned.
- **Work ↔ Tasks Status Drift:** `Work.updateWorkStatus` syncs `done` (`true/false`) back to `store.tasks`, not `status`, and `Tasks` uses `'Active' | 'Waiting on' | 'Deferred'` whereas `Work` uses `'To do' | 'In progress' | 'Waiting' | 'Done'`.
- **Non-Recurring Rules:** `tasks[].repeat` (`Daily|Weekdays|Weekly|Monthly`), `events[].repeat`, and `bills[].frequency` (`Every month`) do not auto-generate future instances or reset completion state when dates advance.
- **Care Weekday / Date Keying Bug:** `Care` initializes `selectedWeekday` to `'Thu'` regardless of actual weekday and stores routines under `` `${todayKey}::${selectedWeekday}` ``, causing weekday routines entered on one calendar day to vanish the next day.
- **Timer Modes & Task Actuals:** `Work / rest` does not automatically transition into a rest timer after work completes (it behaves identically to `Countdown`), and logged focus sessions do not increment `task.actualMinutes`.
- **Habits Counters & Supplements Daily Reset:** `counters[].value` (e.g., Steps, Water) and `supplements[].done` are single static values with no date map or automatic midnight reset.
- **Hardcoded Calendar Month Grid Start:** In `/app/calendar`, the 35-day `Month` grid hardcodes Monday-first header labels (`Mon–Sun`) and offset math, ignoring `store.profile.weekStart === 'Sun'` (unlike `Week` view and `Today` week strip).
- **Dashboard `Month` vs `Day`/`Week`/`Year` Window:** In `computeDashboardOverview`, tasks/sessions/workouts/expenses without a `date` field are included when `timeframe` is `'month'` or `'year'`, and if no tasks fall inside `day`/`week`/`month`/`year`, `tasksForStats` silently falls back to *all* tasks instead of showing `0`.

### 4. Unused Data Model & Legacy Placeholders
- Unused store keys/fields with no active UI: `habitChecks`, `assistantInstructions`, `account`, `profile.language`, `profile.assistantOn`, `appearance.accent`, `navigationPreferences.sectionOrder`, `stylePreferences.emoji`, `tasks[].blockedBy`, `events[].notes`, `habits[].difficulty`, `habits[].goalId`, `goals[].priority`, `goals[].color`, `goals[].manualProgress`, `goals[].progressMode`, `goals[].note`.
- Legacy placeholder pages/redirects: `/login`, `/buy`, `/settings/purchase`, `/admin/users`, and `/help/login` + 7 static legal routes via `SimplePublic`.

### 5. Unverified Runtime / Edge Behaviors
Because this task is strictly read-only codebase inspection (no live browser run or test execution was performed):
- Actual visual rendering, mobile touch drag behavior for Vision Board (`onPointerMove`) and Calendar HTML5 drag-and-drop (`draggable`) on touch screens, `<canvas>` drawing DPR scaling on Retina displays, and `localStorage` quota failure handling under large PNG `drawingData` payloads are **unverified at runtime**.

---

## 12. Overall Product Summary

### What Works Well
- **Cohesive, Connected Information Architecture:** Grouping 15 focused tools under 4 clear domains (`Day`, `Health`, `Home & money`, `Notes`) plus a dedicated `Overview` dashboard gives Luma Planner a logical mental model without scattering features across disconnected silos.
- **Meaningful Cross-Module Links:** The strongest product differentiators already live in code — `Groceries` meal-to-pantry diffing and checkout-to-Money logging, `Today` energy-aware capacity briefing and free-slot booking, `Goals` auto-progress across milestones/tasks/habits, `Work` capacity load synced with `Tasks` & `Timer`, and `Assistant` atomic multi-module action proposals with full 25-step `Undo`/`Redo`.
- **Polished Navigation & Motion Craft:** Switching cleanly between Top Bar and Sidebar modes, sliding active indicators, and content-scoped Level 1 / Level 2 transitions provide high perceived quality without disrupting persistent chrome.

### Key UX & Product-Design Gaps to Prioritize Next
1. **Resolve Data Lifecycle & Sync Edge Cases:** Unify `tasks` and `work` deletion/status sync so Work items don't orphan; expose a Trash view/restore screen; make `Care` routines truly reusable by weekday rather than tied to `todayKey`; and add daily resets/date logs for `Counters` and `Supplements`.
2. **Complete Secondary CRUD & Photo/Vision Support:** Add missing edit/delete controls in `Habits`, `Care`, `Supplements`, `Fitness` (planned), `Pantry`, `Money` (bills, budgets, incomes, custom savings deposits), `Goals`, and `Assistant` conversations, and add real image support for Vision Board's `+ Photo` cards.
3. **Eliminate Settings Honesty Gaps:** Either enforce `notificationPreferences` (quiet hours, in-app toggle), `stylePreferences` (formality/length), and `Feedback` persistence, or simplify/remove UI controls that currently only toggle local placeholder state.
4. **Automate Recurrence & Rest Cycles:** Activate recurring rules for `Tasks`, `Events`, and `Bills`, and add an actual rest phase to the `Work / rest` Timer mode.
