import { formatCurrency } from './currency.js'
import { addDays, daysBetween, detectConflicts, findFreeSlots, getWeekdayShort, toDateKey } from './dates.js'

export function calculateHabitMetrics(habit, referenceDate = new Date(), lookbackDays = 28) {
  const todayKey = toDateKey(referenceDate)
  const plannedWeekdays = habit.plannedWeekdays?.length
    ? habit.plannedWeekdays
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const doneMap = habit.done || {}
  const skippedMap = habit.skipped || {}

  // Gentle streak: planned days completed continuously up to today (skip/recovery days preserve streak without incrementing)
  let streak = 0
  let started = false
  for (let i = 0; i < 90; i++) {
    const key = addDays(todayKey, -i)
    const day = getWeekdayShort(key)
    if (!plannedWeekdays.includes(day)) continue
    if (doneMap[key]) {
      streak++
      started = true
    } else if (skippedMap[key]) {
      // Recovery day keeps streak intact
      continue
    } else {
      // If today isn't checked yet, allow checking yesterday before breaking
      if (i === 0 && !started) continue
      break
    }
  }

  let plannedCount = 0
  let completedCount = 0
  for (let i = 0; i < lookbackDays; i++) {
    const key = addDays(todayKey, -i)
    const day = getWeekdayShort(key)
    if (!plannedWeekdays.includes(day)) continue
    if (skippedMap[key]) continue
    plannedCount++
    if (doneMap[key]) completedCount++
  }

  const consistencyScore = plannedCount > 0 ? Math.round((completedCount / plannedCount) * 100) : 100

  return {
    streak,
    consistencyScore,
    completedCount,
    plannedCount,
    doneToday: Boolean(doneMap[todayKey]),
    skippedToday: Boolean(skippedMap[todayKey]),
  }
}

export function calculateHabitMoodCorrelation(habit, moodLogs = []) {
  if (!moodLogs.length) return null
  const moodScores = { Heavy: 1, Low: 2, Okay: 3, Good: 4, Great: 5 }
  const withHabit = []
  const withoutHabit = []
  for (const log of moodLogs) {
    const score = moodScores[log.mood]
    if (!score) continue
    if (habit.done?.[log.date]) withHabit.push(score)
    else withoutHabit.push(score)
  }
  if (!withHabit.length || !withoutHabit.length) return null
  const avgWith = withHabit.reduce((a, b) => a + b, 0) / withHabit.length
  const avgWithout = withoutHabit.reduce((a, b) => a + b, 0) / withoutHabit.length
  return {
    avgWith: Number(avgWith.toFixed(1)),
    avgWithout: Number(avgWithout.toFixed(1)),
    delta: Number((avgWith - avgWithout).toFixed(1)),
  }
}

export function forecastSupplement(supplement, referenceDate = new Date()) {
  const stock = Math.max(0, Number(supplement.stock || 0))
  const doseNum = Math.max(0.5, parseFloat(String(supplement.dose || '1')) || 1)
  const daysPerDose = supplement.frequency === 'Every other day' ? 2 : supplement.frequency === 'Weekly' ? 7 : 1
  const dailyRate = doseNum / daysPerDose
  const daysRemaining = dailyRate > 0 ? Math.floor(stock / dailyRate) : 0
  const warningDays = Number(supplement.warningDays ?? 7)
  const runOutDate = addDays(toDateKey(referenceDate), daysRemaining)
  const status = stock === 0 ? 'empty' : daysRemaining <= warningDays ? 'low' : 'ok'
  return {
    daysRemaining,
    runOutDate,
    status,
    dailyRate,
  }
}

export function computeGoalProgress(goal, tasks = [], habits = [], referenceDate = new Date()) {
  if (goal.done) return 100
  const milestones = goal.steps || []
  const linkedTasks = tasks.filter(t => t.goalId === goal.id || (goal.linkedTaskIds || []).includes(t.id))
  const linkedHabits = habits.filter(h => (goal.linkedHabitIds || []).includes(h.id))

  const components = []
  if (milestones.length) {
    const doneSteps = milestones.filter(s => s.done).length
    components.push((doneSteps / milestones.length) * 100)
  }
  if (linkedTasks.length) {
    const doneTasks = linkedTasks.filter(t => t.done).length
    components.push((doneTasks / linkedTasks.length) * 100)
  }
  if (linkedHabits.length) {
    const avgConsistency =
      linkedHabits.reduce((sum, h) => sum + calculateHabitMetrics(h, referenceDate, 14).consistencyScore, 0) /
      linkedHabits.length
    components.push(avgConsistency)
  }

  if (!components.length || goal.progressMode === 'manual') {
    return Math.min(100, Math.max(0, Number(goal.manualProgress || 0)))
  }
  return Math.round(components.reduce((a, b) => a + b, 0) / components.length)
}

export function computeFinanceSummary(store, monthKey) {
  const targetMonth = monthKey || toDateKey(new Date()).slice(0, 7)
  const expenses = (store.expenses || []).filter(e => !e.date || e.date.startsWith(targetMonth))
  const incomes = (store.incomes || []).filter(i => !i.date || i.date.startsWith(targetMonth))
  const bills = store.bills || []
  const budgets = store.budgets || {}

  const totalSpending = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0)
  const totalIncome = incomes.reduce((sum, i) => sum + Number(i.amount || 0), 0)
  const netCashflow = totalIncome - totalSpending
  const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalSpending) / totalIncome) * 100) : 0

  const byCategory = {}
  for (const e of expenses) {
    const cat = e.category || 'Other'
    byCategory[cat] = (byCategory[cat] || 0) + Number(e.amount || 0)
  }

  const budgetStatuses = Object.entries(budgets).map(([category, limit]) => {
    const spent = byCategory[category] || 0
    const cap = Number(limit || 0)
    const pct = cap > 0 ? Math.round((spent / cap) * 100) : 0
    return {
      category,
      spent,
      limit: cap,
      pct,
      status: cap > 0 && spent > cap ? 'over' : cap > 0 && pct >= 80 ? 'near' : 'ok',
    }
  })

  const unpaidBills = bills.filter(b => !b.paid)
  const unpaidBillsTotal = unpaidBills.reduce((s, b) => s + Number(b.amount || 0), 0)

  return {
    month: targetMonth,
    totalSpending,
    totalIncome,
    netCashflow,
    savingsRate,
    byCategory,
    budgetStatuses,
    unpaidBills,
    unpaidBillsTotal,
  }
}

export function extractWikilinks(text = '') {
  const matches = []
  const regex = /\[\[([^\]]+)\]\]/g
  let m
  while ((m = regex.exec(text)) !== null) {
    const target = m[1].trim()
    if (target && !matches.includes(target)) matches.push(target)
  }
  return matches
}

export function findNoteBacklinks(note, allNotes = []) {
  if (!note?.title) return []
  const target = note.title.toLowerCase()
  return allNotes.filter(other => {
    if (other.id === note.id) return false
    const links = extractWikilinks(other.body || '').map(l => l.toLowerCase())
    return links.includes(target)
  })
}

export function computeDailyBriefing(store, dateKey = toDateKey(new Date()), energyLevel = 'Steady') {
  const tasks = store.tasks || []
  const events = store.events || []
  const habits = store.habits || []
  const supplements = store.supplements || []
  const careProducts = store.careProducts || []
  const goals = store.goals || []
  const currency = store.profile?.currency || 'USD'

  const overdueTasks = tasks.filter(t => !t.done && t.date && t.date < dateKey && t.status !== 'Deferred')
  const todayTasks = tasks.filter(t => !t.done && t.date === dateKey)
  const highPriority = tasks.filter(t => !t.done && t.priority === 'High')
  const quickWins = todayTasks.filter(t => Number(t.estimatedMinutes || 30) <= 20)
  const deepTasks = todayTasks.filter(t => t.focusLevel === 'Deep' || Number(t.estimatedMinutes || 30) >= 45)

  const conflicts = detectConflicts(events, dateKey)
  const freeSlots = findFreeSlots(events, dateKey, { minMinutes: 30 })
  const largestFreeSlot = [...freeSlots].sort((a, b) => b.durationMinutes - a.durationMinutes)[0] || null

  const weekday = getWeekdayShort(dateKey)
  const dueHabits = habits.filter(h => {
    const days = h.plannedWeekdays?.length ? h.plannedWeekdays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    return days.includes(weekday) && !h.done?.[dateKey] && !h.skipped?.[dateKey]
  })

  const lowSupplements = supplements.filter(s => forecastSupplement(s, new Date(`${dateKey}T12:00:00`)).status !== 'ok')
  const expiringCare = careProducts.filter(p => p.expiresAt && daysBetween(dateKey, p.expiresAt) <= 30)
  const finance = computeFinanceSummary(store, dateKey.slice(0, 7))
  const overBudgets = finance.budgetStatuses.filter(b => b.status === 'over')

  let recommendedTasks = []
  let focusGuidance = ''
  if (energyLevel === 'Peak') {
    recommendedTasks = [...deepTasks, ...highPriority.filter(t => !deepTasks.includes(t))].slice(0, 3)
    focusGuidance = largestFreeSlot
      ? `Peak energy detected — protect your ${largestFreeSlot.durationMinutes}m open window (${largestFreeSlot.start}–${largestFreeSlot.end}) for deep work.`
      : 'Peak energy — tackle your highest-leverage work before meetings stack up.'
  } else if (energyLevel === 'Low') {
    recommendedTasks = [...quickWins, ...todayTasks.filter(t => !quickWins.includes(t))].slice(0, 3)
    focusGuidance = 'Low energy day — start with 1–2 quick wins under 20 minutes and prioritize recovery habits.'
  } else {
    recommendedTasks = [...highPriority, ...todayTasks.filter(t => !highPriority.includes(t))].slice(0, 3)
    focusGuidance = largestFreeSlot
      ? `Steady pace — you have ${freeSlots.length} open time window(s), starting at ${largestFreeSlot.start}.`
      : 'Steady pace — stay focused on your top 3 tasks for today.'
  }

  const alerts = []
  if (overdueTasks.length) {
    alerts.push({ id: 'overdue', kind: 'tasks', severity: 'warn', text: `${overdueTasks.length} overdue task(s) can be carried over or deferred.`, to: '/app/tasks' })
  }
  if (conflicts.length) {
    alerts.push({ id: 'conflicts', kind: 'calendar', severity: 'danger', text: `${conflicts.length} overlapping event conflict(s) today.`, to: '/app/calendar' })
  }
  if (lowSupplements.length) {
    alerts.push({ id: 'supplements', kind: 'supplements', severity: 'warn', text: `${lowSupplements.length} supplement(s) running low.`, to: '/app/supplements' })
  }
  if (expiringCare.length) {
    alerts.push({ id: 'care', kind: 'care', severity: 'warn', text: `${expiringCare.length} care product(s) expiring within 30 days.`, to: '/app/care' })
  }
  if (finance.unpaidBills.length) {
    alerts.push({
      id: 'bills',
      kind: 'money',
      severity: 'info',
      text: `${finance.unpaidBills.length} unpaid recurring bill(s) (${formatCurrency(finance.unpaidBillsTotal, currency)}).`,
      to: '/app/money',
    })
  }
  if (overBudgets.length) {
    alerts.push({ id: 'budget', kind: 'money', severity: 'danger', text: `Over monthly budget in ${overBudgets.map(b => b.category).join(', ')}.`, to: '/app/money' })
  }

  const activeGoals = goals.filter(g => !g.done)

  return {
    dateKey,
    energyLevel,
    overdueTasks,
    todayTasks,
    recommendedTasks,
    focusGuidance,
    conflicts,
    freeSlots,
    largestFreeSlot,
    dueHabits,
    lowSupplements,
    expiringCare,
    overBudgets,
    unpaidBills: finance.unpaidBills,
    activeGoals,
    alerts,
  }
}

export function getSmartNotifications(store, dateKey = toDateKey(new Date())) {
  const prefs = store.notificationPreferences || {}
  const briefing = computeDailyBriefing(store, dateKey)
  const currency = store.profile?.currency || 'USD'
  const items = []

  if (prefs.missed && briefing.overdueTasks.length) {
    items.push({
      id: 'notif-overdue',
      title: `${briefing.overdueTasks.length} overdue task(s)`,
      detail: briefing.overdueTasks.slice(0, 2).map(t => t.title).join(', '),
      to: '/app/tasks',
      category: 'Tasks',
    })
  }
  if (prefs.reminders && briefing.conflicts.length) {
    items.push({
      id: 'notif-conflicts',
      title: 'Schedule overlap detected',
      detail: `${briefing.conflicts[0].first.title} overlaps ${briefing.conflicts[0].second.title}`,
      to: '/app/calendar',
      category: 'Calendar',
    })
  }
  if (prefs.habitStreaks && briefing.dueHabits.length) {
    items.push({
      id: 'notif-habits',
      title: `${briefing.dueHabits.length} habit(s) remaining today`,
      detail: briefing.dueHabits.slice(0, 2).map(h => h.title).join(', '),
      to: '/app/habits',
      category: 'Habits',
    })
  }
  if (prefs.supplements && briefing.lowSupplements.length) {
    items.push({
      id: 'notif-supps',
      title: 'Supplements running low',
      detail: briefing.lowSupplements.map(s => s.title).join(', '),
      to: '/app/supplements',
      category: 'Supplements',
    })
  }
  if (prefs.bills && briefing.unpaidBills.length) {
    items.push({
      id: 'notif-bills',
      title: `${briefing.unpaidBills.length} unpaid bill(s)`,
      detail: briefing.unpaidBills.slice(0, 2).map(b => `${b.title} (${formatCurrency(b.amount, currency)})`).join(', '),
      to: '/app/money',
      category: 'Money',
    })
  }
  if (briefing.overBudgets.length) {
    items.push({
      id: 'notif-budget',
      title: 'Budget threshold exceeded',
      detail: briefing.overBudgets.map(b => b.category).join(', '),
      to: '/app/money',
      category: 'Money',
    })
  }

  return items
}

function getTimeframeStartKey(todayKey, timeframe) {
  if (timeframe === 'day') return todayKey
  if (timeframe === 'week') return addDays(todayKey, -6)
  if (timeframe === 'year') return addDays(todayKey, -364)
  return addDays(todayKey, -29) // month default
}

function inWindow(dateStr, startKey, endKey, timeframe, monthPrefix) {
  if (!dateStr) return timeframe === 'month' || timeframe === 'year'
  if (timeframe === 'month' && dateStr.startsWith(monthPrefix)) return true
  return dateStr >= startKey && dateStr <= endKey
}

export function computeDashboardOverview(store, timeframe = 'month', referenceDate = new Date()) {
  const todayKey = toDateKey(referenceDate)
  const monthPrefix = todayKey.slice(0, 7)
  const startKey = getTimeframeStartKey(todayKey, timeframe)
  const currency = store.profile?.currency || 'USD'

  const tasks = store.tasks || []
  const events = store.events || []
  const work = store.work || []
  const timerSessions = store.timerSessions || []
  const habits = store.habits || []
  const moodLogs = store.moodLogs || []
  const supplements = store.supplements || []
  const workouts = store.workouts || []
  const groceries = store.groceries || []
  const pantry = store.pantry || []
  const expenses = store.expenses || []
  const incomes = store.incomes || []
  const bills = store.bills || []
  const budgets = store.budgets || {}
  const savingsGoals = store.savingsGoals || []
  const goals = store.goals || []
  const notes = store.notes || []
  const boardItems = store.boardItems || []
  const visionBoards = store.visionBoards || []

  // 1. DAILY OVERVIEW
  const todayTasks = tasks.filter(t => t.date === todayKey)
  const todayTasksDone = todayTasks.filter(t => t.done).length
  const todayCompletionPct = todayTasks.length ? Math.round((todayTasksDone / todayTasks.length) * 100) : 100
  const habitsTodayDone = habits.filter(h => h.done?.[todayKey]).length
  const todayEvents = events.filter(e => e.date === todayKey)
  const freeSlotsToday = findFreeSlots(events, todayKey, { minMinutes: 30 })
  const freeMinutesToday = freeSlotsToday.reduce((s, slot) => s + slot.durationMinutes, 0)
  const focusToday = timerSessions.filter(s => s.date === todayKey).reduce((s, x) => s + Number(x.durationMinutes || 0), 0)
  const dailyEnergy = store.dailyCheckIn?.[todayKey]?.energy || 'Steady'

  const dailyScoreParts = [
    todayTasks.length ? todayCompletionPct : 75,
    habits.length ? Math.round((habitsTodayDone / habits.length) * 100) : 75,
    Math.min(100, Math.round((focusToday / Math.max(30, Number(store.profile?.dailyFocusGoalMinutes || 90))) * 100)),
  ]
  const dailyScore = Math.round(dailyScoreParts.reduce((a, b) => a + b, 0) / dailyScoreParts.length)

  const dailyActivitySeries = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(todayKey, -(6 - i))
    const label = getWeekdayShort(key)
    const dayT = tasks.filter(t => t.date === key)
    const done = dayT.filter(t => t.done).length
    const open = dayT.length - done
    const habitHits = habits.filter(h => h.done?.[key]).length
    return { label, date: key, done, open, habits: habitHits }
  })

  // 2. PRODUCTIVITY (TASKS, WORK & FOCUS)
  const scopedTasks = tasks.filter(t => inWindow(t.date, startKey, todayKey, timeframe, monthPrefix))
  const tasksForStats = scopedTasks.length ? scopedTasks : tasks
  const completedTasksCount = tasksForStats.filter(t => t.done).length
  const overdueTasksCount = tasks.filter(t => !t.done && t.date && t.date < todayKey && t.status !== 'Deferred').length
  const activeTasksCount = tasksForStats.filter(t => !t.done && t.status !== 'Deferred' && t.status !== 'Waiting on').length
  const waitingTasksCount = tasksForStats.filter(t => !t.done && t.status === 'Waiting on').length
  const deferredTasksCount = tasksForStats.filter(t => !t.done && t.status === 'Deferred').length
  const completionRate = tasksForStats.length ? Math.round((completedTasksCount / tasksForStats.length) * 100) : 0

  const statusBreakdown = [
    { label: 'Completed', value: completedTasksCount, tone: 'success' },
    { label: 'Active', value: activeTasksCount, tone: 'accent' },
    { label: 'Waiting', value: waitingTasksCount, tone: 'warn' },
    { label: 'Deferred', value: deferredTasksCount, tone: 'muted' },
    { label: 'Overdue', value: overdueTasksCount, tone: 'danger' },
  ].filter(d => d.value > 0)

  const catMap = {}
  for (const t of tasksForStats) {
    const c = t.category || 'Personal'
    catMap[c] = (catMap[c] || 0) + 1
  }
  const categoryBreakdown = Object.entries(catMap)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)

  const scopedSessions = timerSessions.filter(s => inWindow(s.date, startKey, todayKey, timeframe, monthPrefix))
  const totalFocusMinutes = scopedSessions.reduce((s, x) => s + Number(x.durationMinutes || 25), 0)
  const focusBuckets = timeframe === 'day' ? 1 : timeframe === 'week' ? 7 : timeframe === 'year' ? 12 : 10
  const focusTrend = Array.from({ length: focusBuckets }, (_, idx) => {
    if (timeframe === 'year') {
      const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - (11 - idx), 1)
      const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const mins = timerSessions
        .filter(s => (s.date || '').startsWith(mKey))
        .reduce((sum, s) => sum + Number(s.durationMinutes || 0), 0)
      return { label: d.toLocaleDateString(undefined, { month: 'short' }), value: mins }
    }
    const stepDays = timeframe === 'month' ? 3 : 1
    const endOffset = (focusBuckets - 1 - idx) * stepDays
    const endD = addDays(todayKey, -endOffset)
    const startD = addDays(endD, -(stepDays - 1))
    const mins = timerSessions
      .filter(s => s.date && s.date >= startD && s.date <= endD)
      .reduce((sum, s) => sum + Number(s.durationMinutes || 0), 0)
    return { label: stepDays === 1 ? endD.slice(5) : `${startD.slice(5)}`, value: mins }
  })

  const durationHistogram = [
    { label: '≤15m', value: tasks.filter(t => Number(t.estimatedMinutes || 30) <= 15).length },
    { label: '16–30m', value: tasks.filter(t => { const m = Number(t.estimatedMinutes || 30); return m > 15 && m <= 30 }).length },
    { label: '31–60m', value: tasks.filter(t => { const m = Number(t.estimatedMinutes || 30); return m > 30 && m <= 60 }).length },
    { label: '60m+', value: tasks.filter(t => Number(t.estimatedMinutes || 30) > 60).length },
  ]

  const workOpenMinutes = work.filter(w => !w.done && w.status !== 'Done').reduce((s, w) => s + Number(w.estimatedMinutes || 30), 0)
  const workCapacityMinutes = Number(store.profile?.dailyWorkCapacityHours || 6) * 60
  const workCapacityPct = Math.min(100, Math.round((workOpenMinutes / Math.max(60, workCapacityMinutes)) * 100))

  // 3. HEALTH OVERVIEW
  const habitDetails = habits.map(h => ({
    id: h.id,
    title: h.title,
    ...calculateHabitMetrics(h, referenceDate, timeframe === 'week' ? 7 : 28),
  }))
  const avgHabitConsistency = habitDetails.length
    ? Math.round(habitDetails.reduce((s, h) => s + h.consistencyScore, 0) / habitDetails.length)
    : 0
  const topStreak = habitDetails.reduce((m, h) => Math.max(m, h.streak), 0)

  const habitHeatmap = Array.from({ length: 28 }, (_, i) => {
    const key = addDays(todayKey, -(27 - i))
    const done = habits.filter(h => h.done?.[key]).length
    const pct = habits.length ? Math.round((done / habits.length) * 100) : 0
    return { date: key, count: done, pct }
  })

  const scopedWorkouts = workouts.filter(w => w.status === 'done' && inWindow(w.date, startKey, todayKey, timeframe, monthPrefix))
  const workoutMinutes = scopedWorkouts.reduce((s, w) => s + Number(w.minutes || 0), 0)
  const modalityMap = {}
  for (const w of workouts.filter(x => x.status === 'done')) {
    modalityMap[w.type || 'Other'] = (modalityMap[w.type || 'Other'] || 0) + Number(w.minutes || 0)
  }
  const workoutModalityPie = Object.entries(modalityMap).map(([label, value]) => ({ label, value }))

  const moodScoreMap = { Heavy: 1, Low: 2, Okay: 3, Good: 4, Great: 5 }
  const moodTrend = [...moodLogs]
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .slice(-10)
    .map(m => ({ label: (m.date || '').slice(5), value: moodScoreMap[m.mood] || 3, mood: m.mood }))
  const avgMood = moodTrend.length
    ? Number((moodTrend.reduce((s, m) => s + m.value, 0) / moodTrend.length).toFixed(1))
    : null

  const lowSupplementsCount = supplements.filter(s => forecastSupplement(s, referenceDate).status !== 'ok').length
  const todayCareObj = store.care?.[`${todayKey}::${getWeekdayShort(todayKey)}`] || store.care?.[todayKey] || {}
  const careSteps = [...(todayCareObj.Morning || []), ...(todayCareObj.Evening || []), ...(todayCareObj.Hair || [])]
  const careCompletionPct = careSteps.length
    ? Math.round((careSteps.filter(s => s.done).length / careSteps.length) * 100)
    : 0

  // 4. HOME & MONEY
  const scopedExpenses = expenses.filter(e => inWindow(e.date, startKey, todayKey, timeframe, monthPrefix))
  const scopedIncomes = incomes.filter(i => inWindow(i.date, startKey, todayKey, timeframe, monthPrefix))
  const totalSpending = scopedExpenses.reduce((s, e) => s + Number(e.amount || 0), 0)
  const totalIncome = scopedIncomes.reduce((s, i) => s + Number(i.amount || 0), 0)
  const netCashflow = totalIncome - totalSpending
  const savingsRate = totalIncome > 0 ? Math.round((netCashflow / totalIncome) * 100) : 0
  const unpaidBills = bills.filter(b => !b.paid)
  const unpaidBillsTotal = unpaidBills.reduce((s, b) => s + Number(b.amount || 0), 0)

  const expenseByCategoryMap = {}
  for (const e of scopedExpenses) {
    const cat = e.category || 'Other'
    expenseByCategoryMap[cat] = (expenseByCategoryMap[cat] || 0) + Number(e.amount || 0)
  }
  const expenseCategoryDonut = Object.entries(expenseByCategoryMap)
    .map(([label, value]) => ({ label, value: Number(value.toFixed(2)) }))
    .sort((a, b) => b.value - a.value)

  const monthFinance = computeFinanceSummary(store, monthPrefix)
  const budgetUtilizationBars = Object.entries(budgets).map(([category, limit]) => {
    const spent = monthFinance.byCategory[category] || 0
    const cap = Number(limit || 0)
    const pct = cap > 0 ? Math.round((spent / cap) * 100) : 0
    return { label: category, value: pct, spent, limit: cap }
  })

  const cashflowSeries = Array.from({ length: 4 }, (_, idx) => {
    const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - (3 - idx), 1)
    const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const inc = incomes.filter(i => (i.date || '').startsWith(mKey)).reduce((s, i) => s + Number(i.amount || 0), 0)
    const exp = expenses.filter(e => (e.date || '').startsWith(mKey)).reduce((s, e) => s + Number(e.amount || 0), 0)
    return {
      label: d.toLocaleDateString(undefined, { month: 'short' }),
      income: inc,
      spending: exp,
    }
  })

  const groceryList = groceries.filter(g => g.kind === 'list')
  const mealsPlanned = groceries.filter(g => g.kind === 'meal').length
  const groceriesRemaining = groceryList.filter(g => !g.done).length
  const groceriesEstimatedTotal = groceryList.filter(g => !g.done).reduce((s, i) => s + Number(i.estimatedCost || 0), 0)
  const pantryInStock = pantry.filter(p => p.status === 'In stock').length

  // 5. GOALS & GROWTH
  const goalsWithProgress = goals.map(g => ({
    id: g.id,
    title: g.title,
    category: g.category || 'Personal',
    done: Boolean(g.done),
    progress: computeGoalProgress(g, tasks, habits, referenceDate),
    milestonesDone: (g.steps || []).filter(s => s.done).length,
    milestonesTotal: (g.steps || []).length,
  }))
  const completedGoalsCount = goalsWithProgress.filter(g => g.done || g.progress >= 100).length
  const avgGoalProgress = goalsWithProgress.length
    ? Math.round(goalsWithProgress.reduce((s, g) => s + g.progress, 0) / goalsWithProgress.length)
    : 0
  const goalCatMap = {}
  for (const g of goalsWithProgress) {
    goalCatMap[g.category] = (goalCatMap[g.category] || 0) + 1
  }
  const goalCategoryPie = Object.entries(goalCatMap).map(([label, value]) => ({ label, value }))

  // 6. NOTES & WORKSPACE
  const folderMap = {}
  let totalWikilinks = 0
  for (const n of notes) {
    const f = n.folder || 'Journal'
    folderMap[f] = (folderMap[f] || 0) + 1
    totalWikilinks += extractWikilinks(n.body || '').length
  }
  const folderBreakdown = Object.entries(folderMap).map(([label, value]) => ({ label, value }))
  const workspaceComposition = [
    { label: 'Notes', value: notes.length },
    { label: 'Wikilinks', value: totalWikilinks },
    { label: 'Pinned', value: notes.filter(n => n.pinned).length },
    { label: 'Vision cards', value: boardItems.length },
    { label: 'Boards', value: visionBoards.length },
  ]

  const upcomingTasks = [...tasks]
    .filter(t => !t.done && t.status !== 'Deferred')
    .sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'))
    .slice(0, 5)

  const recentActivity = [
    ...tasks.filter(t => t.done).map(t => ({ id: `act-t-${t.id}`, type: 'Task', label: t.title, date: t.date || todayKey, meta: t.category || 'Personal', to: '/app/tasks' })),
    ...timerSessions.map(s => ({ id: `act-f-${s.id}`, type: 'Focus', label: `${s.label} (${s.durationMinutes || 25}m)`, date: s.date || todayKey, meta: 'Timer session', to: '/app/timer' })),
    ...workouts.filter(w => w.status === 'done').map(w => ({ id: `act-w-${w.id}`, type: 'Fitness', label: `${w.title} (${w.minutes}m)`, date: w.date || todayKey, meta: w.type, to: '/app/fitness' })),
  ]
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 5)

  const importantReminders = computeDailyBriefing(store, todayKey, dailyEnergy).alerts.slice(0, 5)

  return {
    timeframe,
    currency,
    dateKey: todayKey,
    daily: {
      dailyScore,
      todayTasksDone,
      todayTasksTotal: todayTasks.length,
      todayCompletionPct,
      habitsTodayDone,
      habitsTotal: habits.length,
      focusToday,
      energy: dailyEnergy,
      eventsCount: todayEvents.length,
      freeMinutesToday,
      dailyActivitySeries,
    },
    productivity: {
      totalTasks: tasksForStats.length,
      completedTasks: completedTasksCount,
      overdueTasks: overdueTasksCount,
      completionRate,
      totalFocusMinutes,
      sessionsCount: scopedSessions.length,
      workCapacityPct,
      workOpenHours: Number((workOpenMinutes / 60).toFixed(1)),
      statusBreakdown,
      categoryBreakdown,
      focusTrend,
      durationHistogram,
    },
    health: {
      habitsCount: habits.length,
      avgHabitConsistency,
      topStreak,
      workoutsDone: scopedWorkouts.length,
      workoutMinutes,
      avgMood,
      lowSupplementsCount,
      careCompletionPct,
      habitDetails,
      habitHeatmap,
      workoutModalityPie,
      moodTrend,
    },
    homeMoney: {
      currency,
      totalIncome,
      totalSpending,
      netCashflow,
      savingsRate,
      unpaidBillsCount: unpaidBills.length,
      unpaidBillsTotal,
      groceriesRemaining,
      groceriesEstimatedTotal,
      mealsPlanned,
      pantryInStock,
      pantryTotal: pantry.length,
      expenseCategoryDonut,
      budgetUtilizationBars,
      cashflowSeries,
      savingsGoals: savingsGoals.map(sg => ({
        ...sg,
        pct: sg.target ? Math.min(100, Math.round((Number(sg.saved || 0) / Number(sg.target)) * 100)) : 0,
      })),
    },
    goals: {
      totalGoals: goalsWithProgress.length,
      activeGoals: goalsWithProgress.filter(g => !g.done).length,
      completedGoals: completedGoalsCount,
      avgGoalProgress,
      milestonesDone: goalsWithProgress.reduce((s, g) => s + g.milestonesDone, 0),
      milestonesTotal: goalsWithProgress.reduce((s, g) => s + g.milestonesTotal, 0),
      goalsWithProgress,
      goalCategoryPie,
    },
    notes: {
      totalNotes: notes.length,
      pinnedNotes: notes.filter(n => n.pinned).length,
      favoriteNotes: notes.filter(n => n.favorite).length,
      totalWikilinks,
      boardsCount: visionBoards.length,
      boardItemsCount: boardItems.length,
      folderBreakdown,
      workspaceComposition,
    },
    supporting: {
      upcomingTasks,
      recentActivity,
      importantReminders,
    },
  }
}

