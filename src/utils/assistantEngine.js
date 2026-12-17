import {
  calculateHabitMetrics,
  computeDailyBriefing,
  computeFinanceSummary,
  computeGoalProgress,
  forecastSupplement,
} from './analytics.js'
import { formatCurrency } from './currency.js'
import { toDateKey } from './dates.js'
import { parseNaturalTaskInput } from './nlp.js'

export function generateAssistantResponse(rawPrompt, store, options = {}) {
  const prompt = (rawPrompt || '').trim()
  const lower = prompt.toLowerCase()
  const dateKey = options.dateKey || toDateKey(new Date())
  const energy = store.dailyCheckIn?.[dateKey]?.energy || 'Steady'
  const briefing = computeDailyBriefing(store, dateKey, energy)
  const finance = computeFinanceSummary(store, dateKey.slice(0, 7))
  const currency = store.profile?.currency || 'USD'
  const style = store.stylePreferences || {}
  const memoryContext = store.memoryEnabled && (store.memory || []).length
    ? ` (Remembering ${store.memory.length} personal preference${store.memory.length === 1 ? '' : 's'})`
    : ''

  // 1. Explicit creation commands: "add task ...", "create habit ...", "log expense $..."
  if (/^(add|create|remind)\s+task\b/i.test(prompt) || /^remind me to\b/i.test(lower)) {
    const stripped = prompt.replace(/^(add|create|remind)\s+task\s*:?\s*/i, '').replace(/^remind me to\s+/i, '')
    const parsed = parseNaturalTaskInput(stripped)
    return {
      reply: `I parsed "${parsed.title}" for ${parsed.date}${parsed.time ? ` at ${parsed.time}` : ''} (${parsed.priority} priority, ~${parsed.estimatedMinutes}m). Confirm below to add it to Tasks.`,
      proposal: {
        status: 'needs_confirmation',
        summary: `Create 1 ${parsed.category.toLowerCase()} task`,
        items: [{ id: `prop-task-${Date.now()}`, kind: 'Task', selected: true, payload: parsed }],
      },
    }
  }

  if (/^(add|create)\s+habit\b/i.test(prompt)) {
    const title = prompt.replace(/^(add|create)\s+habit\s*:?\s*/i, '').trim()
    return {
      reply: `Ready to set up the habit "${title}" for daily tracking. Confirm to add it to Habits.`,
      proposal: {
        status: 'needs_confirmation',
        summary: 'Create 1 habit',
        items: [{
          id: `prop-habit-${Date.now()}`,
          kind: 'Habit',
          selected: true,
          payload: { title: title || 'New habit', category: 'Wellness', difficulty: 'Easy', plannedWeekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
        }],
      },
    }
  }

  if (/^(log|add)\s+expense\b/i.test(prompt)) {
    const amtMatch = prompt.match(/[$₹€£¥₩]?\s*(\d+(?:\.\d{1,2})?)/)
    const amount = amtMatch ? Number(amtMatch[1]) : 0
    const title = prompt.replace(/^(log|add)\s+expense\s*/i, '').replace(/[$₹€£¥₩]?\s*\d+(?:\.\d{1,2})?/, '').trim() || 'Expense'
    if (amount > 0) {
      const formattedAmt = formatCurrency(amount, currency)
      return {
        reply: `Prepared an expense entry of ${formattedAmt} for "${title}". Confirm to log it in Money.`,
        proposal: {
          status: 'needs_confirmation',
          summary: `Log ${formattedAmt} expense`,
          items: [{ id: `prop-exp-${Date.now()}`, kind: 'Expense', selected: true, payload: { title, amount, category: 'Other', date: dateKey } }],
        },
      }
    }
  }

  // 2. Meal ingredients -> Groceries intelligence
  if (lower.includes('grocer') || lower.includes('meal') || lower.includes('pantry') || lower.includes('shop')) {
    const meals = (store.groceries || []).filter(g => g.kind === 'meal')
    const existingList = new Set((store.groceries || []).filter(g => g.kind === 'list').map(g => g.title.toLowerCase()))
    const pantryInStock = new Set((store.pantry || []).filter(p => p.status === 'In stock').map(p => p.name.toLowerCase()))
    const missing = []
    for (const m of meals) {
      for (const ing of m.ingredients || []) {
        const clean = ing.split('—')[0].trim().toLowerCase()
        if (!existingList.has(ing.toLowerCase()) && !pantryInStock.has(clean) && !missing.includes(ing)) {
          missing.push(ing)
        }
      }
    }
    if (missing.length) {
      return {
        reply: `Based on your ${meals.length} planned meal(s) and current Pantry stock, ${missing.length} ingredient(s) are missing from your Groceries list.`,
        proposal: {
          status: 'needs_confirmation',
          summary: `Add ${missing.length} missing meal ingredient(s) to Groceries`,
          items: missing.slice(0, 8).map((ing, idx) => ({
            id: `prop-groc-${Date.now()}-${idx}`,
            kind: 'Grocery',
            selected: true,
            payload: { title: ing, category: 'Produce', date: dateKey },
          })),
        },
      }
    }
    return {
      reply: meals.length
        ? `Your ${meals.length} planned meal(s) are already covered by your Pantry and current Groceries list.`
        : 'You do not have meals planned yet. Add a dish in Groceries & meals and I can extract missing ingredients automatically.',
      proposal: null,
    }
  }

  // 3. Free time & schedule blocking
  if (lower.includes('free time') || lower.includes('schedule') || lower.includes('block') || lower.includes('calendar')) {
    const slots = briefing.freeSlots
    const topTask = briefing.recommendedTasks[0]
    if (!slots.length) {
      return {
        reply: 'Your calendar has no open 30+ minute windows between 08:00 and 20:00 today. Consider moving a flexible task to tomorrow.',
        proposal: null,
      }
    }
    const slotText = slots.slice(0, 3).map(s => `${s.start}–${s.end} (${s.durationMinutes}m)`).join(', ')
    const bestSlot = briefing.largestFreeSlot
    const items = topTask && bestSlot
      ? [{
          id: `prop-ev-${Date.now()}`,
          kind: 'Event',
          selected: true,
          payload: {
            title: `Focus: ${topTask.title}`,
            date: dateKey,
            time: bestSlot.start,
            durationMinutes: Math.min(Number(topTask.estimatedMinutes || 45), bestSlot.durationMinutes),
            category: topTask.category === 'Work' ? 'Work' : 'Focus',
          },
        }]
      : []

    return {
      reply: `Open windows today: ${slotText}.${briefing.conflicts.length ? ` Note: you have ${briefing.conflicts.length} overlapping event conflict(s).` : ''}${topTask && bestSlot ? ` I can block ${bestSlot.start} for "${topTask.title}".` : ''}`,
      proposal: items.length
        ? { status: 'needs_confirmation', summary: `Time-block "${topTask.title}" at ${bestSlot.start}`, items }
        : null,
    }
  }

  // 4. Money & budgets
  if (lower.includes('money') || lower.includes('budget') || lower.includes('spend') || lower.includes('bill')) {
    const over = finance.budgetStatuses.filter(b => b.status === 'over')
    const near = finance.budgetStatuses.filter(b => b.status === 'near')
    return {
      reply: `This month (${finance.month}): Income ${formatCurrency(finance.totalIncome, currency)}, Spending ${formatCurrency(finance.totalSpending, currency)}, Net ${formatCurrency(finance.netCashflow, currency, { signed: true })} (${finance.savingsRate}% savings rate). ${finance.unpaidBills.length ? `${finance.unpaidBills.length} unpaid bill(s) totaling ${formatCurrency(finance.unpaidBillsTotal, currency)}.` : 'All recurring bills are paid.'}${over.length ? ` Over budget: ${over.map(b => b.category).join(', ')}.` : ''}${near.length ? ` Near limit: ${near.map(b => b.category).join(', ')}.` : ''}`,
      proposal: null,
    }
  }

  // 5. Goals & next steps
  if (lower.includes('goal') || lower.includes('milestone')) {
    const active = briefing.activeGoals
    if (!active.length) {
      return {
        reply: 'You have no active goals yet. Want to turn an upcoming milestone into a tracked goal?',
        proposal: {
          status: 'needs_confirmation',
          summary: 'Create a starter goal & milestone task',
          items: [
            { id: `prop-goal-${Date.now()}`, kind: 'Goal', selected: true, payload: { title: 'Establish a balanced weekly rhythm', category: 'Personal', color: 'Cobalt' } },
          ],
        },
      }
    }
    const summaries = active.slice(0, 3).map(g => {
      const pct = computeGoalProgress(g, store.tasks, store.habits)
      const nextStep = (g.steps || []).find(s => !s.done)?.title
      return `• ${g.title} (${pct}%)${nextStep ? ` — next step: ${nextStep}` : ''}`
    })
    const firstNextStep = active.map(g => ({ goal: g, step: (g.steps || []).find(s => !s.done) })).find(x => x.step)
    return {
      reply: `Active goals${memoryContext}:\n${summaries.join('\n')}`,
      proposal: firstNextStep
        ? {
            status: 'needs_confirmation',
            summary: `Turn next milestone "${firstNextStep.step.title}" into a task for today`,
            items: [{
              id: `prop-gtask-${Date.now()}`,
              kind: 'Task',
              selected: true,
              payload: { title: firstNextStep.step.title, date: dateKey, priority: 'High', category: 'Personal', goalId: firstNextStep.goal.id, estimatedMinutes: 30 },
            }],
          }
        : null,
    }
  }

  // 6. Supplements & health
  if (lower.includes('health') || lower.includes('supplement') || lower.includes('habit') || lower.includes('workout') || lower.includes('fitness')) {
    const habitLines = (store.habits || []).map(h => {
      const m = calculateHabitMetrics(h, new Date(`${dateKey}T12:00:00`))
      return `${h.title}: ${m.consistencyScore}% consistency (${m.streak}d streak)`
    })
    const lowSupps = (store.supplements || []).filter(s => forecastSupplement(s).status !== 'ok')
    const doneWorkouts = (store.workouts || []).filter(w => w.status === 'done')
    const mins = doneWorkouts.reduce((s, w) => s + Number(w.minutes || 0), 0)
    return {
      reply: `Health pulse: ${habitLines.length ? habitLines.join(' | ') : 'No habits tracked yet'}. Workouts logged: ${doneWorkouts.length} (${mins} min). ${lowSupps.length ? `Low-stock supplements: ${lowSupps.map(s => s.title).join(', ')}.` : 'All supplement stock levels look healthy.'}`,
      proposal: lowSupps.length
        ? {
            status: 'needs_confirmation',
            summary: `Add ${lowSupps.length} low-stock supplement refill(s) to Groceries`,
            items: lowSupps.map((s, idx) => ({
              id: `prop-supp-${Date.now()}-${idx}`,
              kind: 'Grocery',
              selected: true,
              payload: { title: `${s.title} refill`, category: 'Care & Health', date: dateKey },
            })),
          }
        : null,
    }
  }

  // 7. Weekly review
  if (lower.includes('weekly review') || lower.includes('review')) {
    const completedTasks = (store.tasks || []).filter(t => t.done).length
    const activeTasks = (store.tasks || []).filter(t => !t.done).length
    const focusMinutes = Math.round((store.timerSessions || []).reduce((s, x) => s + Number(x.durationMinutes || 25), 0))
    const noteTitle = `Weekly Review — ${dateKey}`
    const spendFormatted = formatCurrency(finance.totalSpending, currency)
    const noteBody = `## Wins\n- Completed ${completedTasks} task(s) and ${focusMinutes}m of focus\n- Open tasks remaining: ${activeTasks}\n\n## Finance\n- Spending this month: ${spendFormatted}\n\n## Next Week Focus\n- [ ] Carry forward top priority tasks`
    return {
      reply: `Weekly summary: ${completedTasks} tasks completed, ${activeTasks} open, ${focusMinutes}m focus logged, ${spendFormatted} spent this month. Want me to save a Weekly Review page in your Notebook?`,
      proposal: {
        status: 'needs_confirmation',
        summary: `Save "${noteTitle}" to Notebook`,
        items: [{
          id: `prop-note-${Date.now()}`,
          kind: 'Note',
          selected: true,
          payload: { title: noteTitle, body: noteBody, folder: 'Journal', tags: ['weekly-review'], dayNoteDate: dateKey },
        }],
      },
    }
  }

  // 8. Capabilities
  if (lower.includes('what can you do') || lower.includes('help')) {
    return {
      reply: `I inspect your live planner across all 15 modules${memoryContext}. Try asking:\n• "What matters today?" (daily briefing & energy-aware focus)\n• "Find free time" (open calendar windows & time-blocking)\n• "Plan groceries from meals" (checks pantry vs meal ingredients)\n• "Add task Review slides tomorrow !high 45m"\n• "Weekly review" or "Check my budgets"`,
      proposal: null,
    }
  }

  // 9. Default: Grounded Daily Briefing ("What matters today?")
  const topTitles = briefing.recommendedTasks.map(t => t.title)
  const formatBullet = style.format === 'Prose' ? topTitles.join(', ') : topTitles.map(t => `• ${t}`).join('\n')
  const overdueProposal = briefing.overdueTasks.length
    ? {
        status: 'needs_confirmation',
        summary: `Reschedule ${briefing.overdueTasks.length} overdue task(s) to today`,
        items: briefing.overdueTasks.slice(0, 4).map(t => ({
          id: `prop-carry-${t.id}`,
          kind: 'RescheduleTask',
          selected: true,
          payload: { taskId: t.id, title: t.title, date: dateKey },
        })),
      }
    : null

  return {
    reply: `Today's briefing (${energy} energy)${memoryContext}: ${briefing.focusGuidance}\n${topTitles.length ? `Top focus:\n${formatBullet}` : 'No open tasks scheduled for today.'}${briefing.dueHabits.length ? `\nHabits remaining: ${briefing.dueHabits.map(h => h.title).join(', ')}.` : ''}`,
    proposal: overdueProposal,
  }
}
