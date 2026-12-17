import test from 'node:test'
import assert from 'node:assert/strict'
import { addDays, detectConflicts, findFreeSlots, toDateKey } from './dates.js'
import { parseNaturalTaskInput } from './nlp.js'
import {
  calculateHabitMetrics,
  calculateHabitMoodCorrelation,
  computeDailyBriefing,
  computeDashboardOverview,
  computeFinanceSummary,
  computeGoalProgress,
  extractWikilinks,
  findNoteBacklinks,
  forecastSupplement,
} from './analytics.js'
import { generateAssistantResponse } from './assistantEngine.js'
import { filterCurrencies, formatCurrency, getCurrencyInfo } from './currency.js'
import {
  PAGE_TRANSITION_TIMING,
  classifyNavigationTransition,
  getPrimarySection,
  isPathActive,
  shouldTriggerPageTransition,
} from './pageTransition.js'
import { createSeedData } from './seedData.js'

test('NLP task parser extracts date, time, priority, category, and duration', () => {
  const ref = new Date('2026-05-10T10:00:00')
  const parsed = parseNaturalTaskInput('Prepare design review tomorrow at 3:30pm !high #work 45m', ref)
  assert.equal(parsed.title, 'Prepare design review')
  assert.equal(parsed.date, '2026-05-11')
  assert.equal(parsed.time, '15:30')
  assert.equal(parsed.priority, 'High')
  assert.equal(parsed.category, 'Work')
  assert.equal(parsed.estimatedMinutes, 45)
  assert.equal(parsed.focusLevel, 'Deep')
})

test('Schedule conflict detection and free-slot finder work accurately', () => {
  const events = [
    { id: '1', title: 'Standup', date: '2026-05-10', time: '09:00', durationMinutes: 30, bufferMinutes: 0 },
    { id: '2', title: 'Overlap', date: '2026-05-10', time: '09:15', durationMinutes: 45, bufferMinutes: 0 },
    { id: '3', title: 'Afternoon Sync', date: '2026-05-10', time: '14:00', durationMinutes: 60, bufferMinutes: 0 },
  ]
  const conflicts = detectConflicts(events, '2026-05-10')
  assert.equal(conflicts.length, 1)
  assert.equal(conflicts[0].overlapMinutes, 15)

  const slots = findFreeSlots(events, '2026-05-10', { dayStart: '08:00', dayEnd: '17:00', minMinutes: 30 })
  assert.equal(slots[0].start, '08:00')
  assert.equal(slots[0].end, '09:00')
  assert.equal(slots[1].start, '10:00')
  assert.equal(slots[1].end, '14:00')
  assert.equal(slots[1].durationMinutes, 240)
})

test('Habit consistency respects planned weekdays and gentle recovery skips', () => {
  const ref = new Date('2026-05-10T12:00:00')
  const today = toDateKey(ref)
  const yesterday = addDays(today, -1)
  const twoDaysAgo = addDays(today, -2)

  const habit = {
    id: 'h1',
    title: 'Walk',
    plannedWeekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    done: { [today]: true, [twoDaysAgo]: true },
    skipped: { [yesterday]: true },
  }

  const metrics = calculateHabitMetrics(habit, ref, 7)
  assert.equal(metrics.streak, 2)
  assert.equal(metrics.doneToday, true)
  assert.equal(metrics.consistencyScore > 0, true)

  const corr = calculateHabitMoodCorrelation(
    { done: { [today]: true, [yesterday]: false } },
    [
      { date: today, mood: 'Great' },
      { date: yesterday, mood: 'Low' },
    ],
  )
  assert.ok(corr)
  assert.equal(corr.avgWith, 5)
  assert.equal(corr.avgWithout, 2)
  assert.equal(corr.delta, 3)
})

test('Supplement forecasting detects low stock accurately', () => {
  const ref = new Date('2026-05-10T12:00:00')
  const lowSupp = { stock: 5, dose: '1', frequency: 'Every day', warningDays: 7 }
  const forecast = forecastSupplement(lowSupp, ref)
  assert.equal(forecast.daysRemaining, 5)
  assert.equal(forecast.status, 'low')
  assert.equal(forecast.runOutDate, '2026-05-15')
})

test('Goal progress aggregates milestones and linked tasks/habits', () => {
  const goal = {
    id: 'g1',
    done: false,
    progressMode: 'auto',
    steps: [
      { id: 's1', title: 'Step 1', done: true },
      { id: 's2', title: 'Step 2', done: false },
    ],
    linkedTaskIds: ['t1', 't2'],
    linkedHabitIds: [],
  }
  const tasks = [
    { id: 't1', done: true },
    { id: 't2', done: true },
  ]
  // Milestones: 50%, Tasks: 100% -> Average: 75%
  assert.equal(computeGoalProgress(goal, tasks, []), 75)
})

test('Finance summary computes totals, cashflow, and budget statuses', () => {
  const store = {
    expenses: [
      { amount: 120, category: 'Groceries', date: '2026-05-02' },
      { amount: 90, category: 'Groceries', date: '2026-05-08' },
    ],
    incomes: [{ amount: 1000, date: '2026-05-01' }],
    bills: [{ id: 'b1', title: 'Net', amount: 50, paid: false }],
    budgets: { Groceries: 200 },
  }
  const summary = computeFinanceSummary(store, '2026-05')
  assert.equal(summary.totalSpending, 210)
  assert.equal(summary.totalIncome, 1000)
  assert.equal(summary.netCashflow, 790)
  assert.equal(summary.budgetStatuses[0].status, 'over')
  assert.equal(summary.unpaidBillsTotal, 50)
})

test('Wikilinks and backlinks extract accurately', () => {
  const n1 = { id: 'n1', title: 'Alpha Note', body: 'See [[Beta Note]] and [[Gamma]].' }
  const n2 = { id: 'n2', title: 'Beta Note', body: 'Back to [[Alpha Note]].' }
  assert.deepEqual(extractWikilinks(n1.body), ['Beta Note', 'Gamma'])
  assert.equal(findNoteBacklinks(n2, [n1, n2]).length, 1)
  assert.equal(findNoteBacklinks(n2, [n1, n2])[0].id, 'n1')
})

test('Assistant generates grounded cross-module proposals without mutating state', () => {
  const seed = createSeedData(new Date('2026-05-10T10:00:00'))
  const briefing = computeDailyBriefing(seed, '2026-05-10', 'Peak')
  assert.equal(briefing.energyLevel, 'Peak')
  assert.ok(briefing.recommendedTasks.length >= 1)

  const mealReply = generateAssistantResponse('Plan groceries from meals', seed, { dateKey: '2026-05-10' })
  assert.ok(mealReply.proposal)
  assert.equal(mealReply.proposal.status, 'needs_confirmation')
  assert.ok(mealReply.proposal.items.some(i => i.kind === 'Grocery'))

  const cmdReply = generateAssistantResponse('Add task Call dentist tomorrow !high', seed, { dateKey: '2026-05-10' })
  assert.ok(cmdReply.proposal)
  assert.equal(cmdReply.proposal.items[0].kind, 'Task')
  assert.equal(cmdReply.proposal.items[0].payload.priority, 'High')
})

test('Currency formatter formats without converting numeric values and filters cleanly', () => {
  assert.equal(getCurrencyInfo('INR').symbol, '₹')
  assert.match(formatCurrency(1250.5, 'INR'), /₹/)
  assert.match(formatCurrency(1250.5, 'INR'), /1,250\.50/)
  assert.match(formatCurrency(1500, 'JPY'), /1,500/)
  assert.equal(formatCurrency(1500, 'JPY').includes('.00'), false)
  assert.equal(formatCurrency(-42, 'USD', { signed: true }), '-$42.00')
  assert.ok(filterCurrencies('rupee').some(c => c.code === 'INR'))
  assert.ok(filterCurrencies('yen').some(c => c.code === 'JPY'))
})

test('Dashboard overview aggregates all 6 product groups across timeframes', () => {
  const ref = new Date('2026-05-10T10:00:00')
  const seed = createSeedData(ref)
  seed.profile.currency = 'INR'
  const overview = computeDashboardOverview(seed, 'month', ref)

  assert.equal(overview.currency, 'INR')
  assert.equal(overview.daily.dailyActivitySeries.length, 7)
  assert.ok(overview.productivity.totalTasks >= 3)
  assert.equal(overview.productivity.durationHistogram.length, 4)
  assert.equal(overview.health.habitHeatmap.length, 28)
  assert.equal(overview.homeMoney.totalIncome, 3400)
  assert.ok(overview.homeMoney.expenseCategoryDonut.length >= 1)
  assert.equal(overview.goals.totalGoals, 2)
  assert.equal(overview.notes.totalNotes, 2)
  assert.equal(overview.notes.totalWikilinks, 2)
})

test('Primary section mapping and active path matching classify routes accurately', () => {
  assert.equal(getPrimarySection('/app/dashboard'), 'overview')
  assert.equal(getPrimarySection('/app/today'), 'day')
  assert.equal(getPrimarySection('/app/tasks'), 'day')
  assert.equal(getPrimarySection('/app/habits'), 'health')
  assert.equal(getPrimarySection('/app/groceries'), 'home-money')
  assert.equal(getPrimarySection('/app/notebook'), 'notes')
  assert.equal(getPrimarySection('/settings/look'), 'settings')
  assert.equal(getPrimarySection('/'), 'root')

  assert.equal(isPathActive('/app/today', '/app/today'), true)
  assert.equal(isPathActive('/app/today/extra', '/app/today'), true)
  assert.equal(isPathActive('/app/tasks', '/app/today'), false)
  assert.equal(isPathActive('/settings/look', '/settings'), true)
})

test('Page transition classifies Level 1 primary routes vs Level 2 sub-routes and respects reduced motion', () => {
  // Level 1: switching primary sections triggers rectangular transition
  assert.equal(
    classifyNavigationTransition({ currentPathname: '/app/today', nextPathname: '/app/dashboard' }),
    'main',
  )
  assert.equal(
    classifyNavigationTransition({ currentPathname: '/app/habits', nextPathname: '/settings/look' }),
    'main',
  )
  assert.equal(
    classifyNavigationTransition({ currentPathname: '/settings/profile', nextPathname: '/app/notebook' }),
    'main',
  )
  assert.equal(
    shouldTriggerPageTransition({ currentPathname: '/app/today', nextPathname: '/app/groceries' }),
    true,
  )

  // Level 2: intra-section sub-nav & internal Settings routes use subtle content reveal only
  assert.equal(
    classifyNavigationTransition({ currentPathname: '/app/today', nextPathname: '/app/tasks' }),
    'sub',
  )
  assert.equal(
    classifyNavigationTransition({ currentPathname: '/app/habits', nextPathname: '/app/care' }),
    'sub',
  )
  assert.equal(
    classifyNavigationTransition({ currentPathname: '/settings/profile', nextPathname: '/settings/look' }),
    'sub',
  )
  assert.equal(
    shouldTriggerPageTransition({ currentPathname: '/app/today', nextPathname: '/app/tasks' }),
    false,
  )

  // Same route, initial load, root redirect, and reduced motion must skip transitions
  assert.equal(
    classifyNavigationTransition({ currentPathname: '/app/tasks', nextPathname: '/app/tasks' }),
    'none',
  )
  assert.equal(
    classifyNavigationTransition({ currentPathname: '/', nextPathname: '/app/today' }),
    'none',
  )
  assert.equal(
    classifyNavigationTransition({ currentPathname: '/app/today', nextPathname: '/app/dashboard', isInitial: true }),
    'none',
  )
  assert.equal(
    classifyNavigationTransition({ currentPathname: '/app/today', nextPathname: '/app/dashboard', reduceMotion: true }),
    'none',
  )

  // Timing invariants (~1.2-1.26s for Level 1, gentle crisp sub-nav timing)
  assert.ok(PAGE_TRANSITION_TIMING.mainSwapMs > 0 && PAGE_TRANSITION_TIMING.mainTotalMs > PAGE_TRANSITION_TIMING.mainSwapMs)
  assert.ok(PAGE_TRANSITION_TIMING.mainTotalMs >= 1200 && PAGE_TRANSITION_TIMING.mainTotalMs <= 1260)
  assert.ok(PAGE_TRANSITION_TIMING.mainLayerCount >= 3 && PAGE_TRANSITION_TIMING.mainStaggerMs > 0)
  assert.ok(PAGE_TRANSITION_TIMING.subExitMs > 0 && PAGE_TRANSITION_TIMING.subEnterMs > 0)
})
