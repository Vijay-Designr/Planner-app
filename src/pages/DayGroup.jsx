import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Calendar,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  TrendingUp,
  Zap,
} from '../components/FeatherIcon.jsx'
import { EmptyState, Modal, Page, ProgressBar, SegmentedTabs, TaskLine, TransitionPanel } from '../components/UI.jsx'
import { uid, usePlannerStore } from '../context/StoreContext.jsx'
import {
  computeDailyBriefing,
  computeFinanceSummary,
  computeGoalProgress,
} from '../utils/analytics.js'
import { formatCurrency } from '../utils/currency.js'
import {
  addDays, detectConflicts, findFreeSlots, formatTimeDisplay, getWeekDays, toDateKey,
} from '../utils/dates.js'
import { parseNaturalTaskInput } from '../utils/nlp.js'

/* -------------------------------------------------------------------------- */
/* 1. TODAY — Daily Command Center                                            */
/* -------------------------------------------------------------------------- */
export function Today() {
  const { store, update, notify, setActiveTimerTaskId } = usePlannerStore()
  const navigate = useNavigate()
  const todayKey = toDateKey()
  const weekDays = useMemo(() => getWeekDays(new Date(), store.profile?.weekStart || 'Mon'), [store.profile?.weekStart])
  const [selectedDayKey, setSelectedDayKey] = useState(todayKey)
  const [reflectionOpen, setReflectionOpen] = useState(false)

  const checkIn = store.dailyCheckIn?.[selectedDayKey] || { energy: 'Steady', intention: '', reflection: '' }
  const setCheckIn = (patch) => {
    update('dailyCheckIn', {
      ...(store.dailyCheckIn || {}),
      [selectedDayKey]: { ...checkIn, ...patch },
    })
  }

  const briefing = useMemo(
    () => computeDailyBriefing(store, selectedDayKey, checkIn.energy),
    [store, selectedDayKey, checkIn.energy],
  )

  const dayTasks = useMemo(
    () => (store.tasks || []).filter(t => t.date === selectedDayKey),
    [store.tasks, selectedDayKey],
  )
  const doneCount = dayTasks.filter(t => t.done).length
  const pct = dayTasks.length ? Math.round((doneCount / dayTasks.length) * 100) : 0

  const dayEvents = useMemo(
    () => (store.events || []).filter(e => e.date === selectedDayKey).sort((a, b) => (a.time || '').localeCompare(b.time || '')),
    [store.events, selectedDayKey],
  )

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const userName = store.profile?.name ? `, ${store.profile.name}` : ''

  const toggleTask = (id) => {
    update('tasks', (store.tasks || []).map(t => (t.id === id ? { ...t, done: !t.done } : t)))
  }

  const carryOverOverdue = () => {
    update(
      'tasks',
      (store.tasks || []).map(t => (!t.done && t.date && t.date < todayKey && t.status !== 'Deferred' ? { ...t, date: todayKey } : t)),
    )
    notify(`Moved ${briefing.overdueTasks.length} overdue task(s) to today`)
  }

  const blockFreeSlot = (slot) => {
    const topTask = briefing.recommendedTasks[0]
    const title = topTask ? `Focus: ${topTask.title}` : 'Deep Focus Block'
    const duration = Math.min(Number(topTask?.estimatedMinutes || 60), slot.durationMinutes)
    update('events', [
      ...(store.events || []),
      {
        id: uid('event'),
        title,
        date: selectedDayKey,
        time: slot.start,
        durationMinutes: duration,
        bufferMinutes: 0,
        category: 'Focus',
        repeat: 'None',
        notes: 'Time-blocked from Today free slot',
      },
    ])
    notify(`Blocked ${slot.start} for "${title}"`)
  }

  const saveReflectionToNotebook = () => {
    const title = `Daily Reflection — ${selectedDayKey}`
    const completed = dayTasks.filter(t => t.done).map(t => `- [x] ${t.title}`).join('\n')
    const focusMin = (store.timerSessions || [])
      .filter(s => s.date === selectedDayKey)
      .reduce((sum, s) => sum + Number(s.durationMinutes || 25), 0)
    const body = `**Energy:** ${checkIn.energy}\n**Intention:** ${checkIn.intention || '—'}\n\n### Completed\n${completed || '- None logged'}\n\n### Focus Time\n${focusMin} minutes\n\n### Reflection\n${checkIn.reflection || '—'}`
    update('notes', [
      {
        id: uid('note'),
        title,
        body,
        folder: 'Journal',
        tags: ['daily-reflection'],
        pinned: false,
        favorite: false,
        mode: 'Text',
        dayNoteDate: selectedDayKey,
        updatedAt: new Date().toISOString(),
      },
      ...(store.notes || []),
    ])
    notify('Daily reflection saved to Notebook')
    setReflectionOpen(false)
  }

  const habitsTodayDone = (store.habits || []).filter(h => h.done?.[selectedDayKey]).length
  const finance = useMemo(() => computeFinanceSummary(store, selectedDayKey.slice(0, 7)), [store, selectedDayKey])

  return (
    <Page
      title={`${greeting}${userName}`}
      subtitle={new Date(`${selectedDayKey}T12:00:00`).toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      })}
      actions={
        <div className="row-wrap">
          <SegmentedTabs
            role="group"
            ariaLabel="Energy readiness"
            value={checkIn.energy}
            onChange={energy => setCheckIn({ energy })}
            options={[
              { value: 'Low', label: 'Low energy' },
              { value: 'Steady', label: 'Steady energy' },
              { value: 'Peak', label: 'Peak energy' },
            ]}
          />
          <button type="button" className="btn soft" onClick={() => setReflectionOpen(true)}>
            End-of-day review
          </button>
        </div>
      }
    >
      <div className="day-layout">
        <section className="stack-md">
          {/* Daily Briefing & Readiness Card */}
          <div className="card featured stack-md">
            <div className="row-between">
              <div>
                <span className="eyebrow">Daily Briefing</span>
                <h2 style={{ marginBottom: 4 }}>
                  {dayTasks.length ? `${doneCount} of ${dayTasks.length} tasks done` : 'Clear slate for today'}
                </h2>
                <p className="muted" style={{ margin: 0, fontSize: 'var(--font-size-md)' }}>{briefing.focusGuidance}</p>
              </div>
              <div className="progress-ring" aria-label={`Day completion ${pct}%`}>{pct}%</div>
            </div>

            <label>
              Today&apos;s main intention
              <input
                value={checkIn.intention || ''}
                onChange={e => setCheckIn({ intention: e.target.value })}
                placeholder="What makes today a win?"
              />
            </label>

            {briefing.overdueTasks.length > 0 && (
              <div className="alert-banner warn">
                <span>
                  <b>{briefing.overdueTasks.length} overdue task(s)</b> from earlier days.
                </span>
                <button type="button" className="btn sm soft" onClick={carryOverOverdue}>
                  Move to today
                </button>
              </div>
            )}

            {briefing.alerts.filter(a => a.id !== 'overdue').slice(0, 2).map(a => (
              <div key={a.id} className={`alert-banner ${a.severity}`}>
                <span>{a.text}</span>
                <button type="button" className="btn sm soft" onClick={() => navigate(a.to)}>Open</button>
              </div>
            ))}
          </div>

          {/* 7-Day Interactive Week Strip */}
          <div className="week-strip" role="group" aria-label="Select day of week">
            {weekDays.map(d => (
              <button
                key={d.key}
                type="button"
                className={selectedDayKey === d.key ? 'active' : ''}
                onClick={() => setSelectedDayKey(d.key)}
              >
                <span>{d.weekday}</span>
                <b>{d.dayNum}</b>
              </button>
            ))}
          </div>

          {/* Schedule + Free Slot Suggestions */}
          <TransitionPanel transitionKey={selectedDayKey}>
            <div className="card stack-md">
              <div className="card-heading">
                <h2>
                  Schedule · {new Date(`${selectedDayKey}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long' })}
                </h2>
                <button type="button" className="btn sm soft" onClick={() => navigate('/app/calendar')}>
                  <Calendar size={14} aria-hidden="true" /> Open calendar
                </button>
              </div>

              {briefing.conflicts.length > 0 && (
                <div className="alert-banner danger">
                  <span>
                    <AlertTriangle size={14} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                    Overlap: <b>{briefing.conflicts[0].first.title}</b> &amp; <b>{briefing.conflicts[0].second.title}</b>
                  </span>
                  <button type="button" className="btn sm soft" onClick={() => navigate('/app/calendar')}>Resolve</button>
                </div>
              )}

              {dayEvents.length ? (
                <div>
                  {dayEvents.map(ev => (
                    <div className="list-row" key={ev.id}>
                      <b style={{ minWidth: 76 }}>{formatTimeDisplay(ev.time, store.profile?.timeFormat)}</b>
                      <span>
                        <b>{ev.title}</b>
                        <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                          {ev.durationMinutes || 60}m · {ev.category || 'Personal'}
                        </div>
                      </span>
                      <span className="badge">{ev.category || 'Event'}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Clock}
                  title="No scheduled events"
                  text="Time-block an open window below or add events in Calendar."
                  action="Open calendar"
                  onAction={() => navigate('/app/calendar')}
                />
              )}

              {briefing.largestFreeSlot && (
                <div className="alert-banner">
                  <span>
                    Open focus window: <b>{briefing.largestFreeSlot.start}–{briefing.largestFreeSlot.end}</b> ({briefing.largestFreeSlot.durationMinutes}m free)
                  </span>
                  <button type="button" className="btn sm accent" onClick={() => blockFreeSlot(briefing.largestFreeSlot)}>
                    Block focus time
                  </button>
                </div>
              )}
            </div>
          </TransitionPanel>
        </section>

        {/* Cross-Module Life Pulse Sidebar */}
        <aside className="stack-md">
          <div className="card stack-sm">
            <div className="card-heading">
              <h3>Tasks for {selectedDayKey === todayKey ? 'today' : selectedDayKey}</h3>
              <button type="button" className="text-btn" onClick={() => navigate('/app/tasks')}>All</button>
            </div>
            {dayTasks.length ? (
              <div className="task-list">
                {dayTasks.slice(0, 6).map(t => (
                  <TaskLine
                    key={t.id}
                    task={t}
                    onToggle={() => toggleTask(t.id)}
                    onSelect={() => navigate('/app/tasks')}
                    rightSlot={
                      !t.done && (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Focus on "${t.title}"`}
                          title="Start in Timer"
                          onClick={() => { setActiveTimerTaskId(t.id); navigate('/app/timer') }}
                        >
                          <Clock size={15} aria-hidden="true" />
                        </button>
                      )
                    }
                  />
                ))}
              </div>
            ) : (
              <p className="muted" style={{ margin: 0 }}>No tasks scheduled for this day.</p>
            )}
          </div>

          <div className="card stack-sm">
            <div className="card-heading">
              <h3>Life pulse</h3>
              <Zap size={16} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
            </div>
            <div className="list-row">
              <span>Habits today</span>
              <b>{habitsTodayDone}/{(store.habits || []).length}</b>
            </div>
            <div className="list-row">
              <span>Month spending</span>
              <b>{formatCurrency(finance.totalSpending, store.profile?.currency)}</b>
            </div>
            <div className="list-row">
              <span>Active goals</span>
              <b>{briefing.activeGoals.length}</b>
            </div>
            {briefing.activeGoals[0] && (
              <div className="stack-sm" style={{ paddingTop: 6 }}>
                <div className="row-between" style={{ fontSize: 'var(--font-size-xs)' }}>
                  <b>{briefing.activeGoals[0].title}</b>
                  <span>{computeGoalProgress(briefing.activeGoals[0], store.tasks, store.habits)}%</span>
                </div>
                <ProgressBar value={computeGoalProgress(briefing.activeGoals[0], store.tasks, store.habits)} />
              </div>
            )}
          </div>
        </aside>
      </div>

      {reflectionOpen && (
        <Modal title={`End-of-day review · ${selectedDayKey}`} onClose={() => setReflectionOpen(false)}>
          <div className="stack-md">
            <div className="kpi-grid" style={{ marginBottom: 0 }}>
              <div className="kpi-card">
                <span>Tasks done</span>
                <strong>{doneCount}/{dayTasks.length}</strong>
              </div>
              <div className="kpi-card">
                <span>Habits checked</span>
                <strong>{habitsTodayDone}/{(store.habits || []).length}</strong>
              </div>
            </div>
            <label>
              What went well or felt hard today?
              <textarea
                value={checkIn.reflection || ''}
                onChange={e => setCheckIn({ reflection: e.target.value })}
                placeholder="Write a quick reflection or highlight…"
              />
            </label>
            <div className="dialog-actions">
              <button type="button" className="btn ghost" onClick={() => setReflectionOpen(false)}>Close</button>
              <button type="button" className="btn primary" onClick={saveReflectionToNotebook}>Save to Notebook</button>
            </div>
          </div>
        </Modal>
      )}
    </Page>
  )
}

/* -------------------------------------------------------------------------- */
/* 2. TASKS — Full-Lifecycle Task Manager                                     */
/* -------------------------------------------------------------------------- */
export function Tasks() {
  const { store, update, notify, setActiveTimerTaskId } = usePlannerStore()
  const navigate = useNavigate()
  const todayKey = toDateKey()

  const [view, setView] = useState('Upcoming')
  const [category, setCategory] = useState('All')
  const [groupBy, setGroupBy] = useState('None')
  const [title, setTitle] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [bulkMode, setBulkMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [subtaskText, setSubtaskText] = useState('')

  const parsedPreview = useMemo(() => (title.trim() ? parseNaturalTaskInput(title) : null), [title])
  const tasks = store.tasks || []
  const overdue = tasks.filter(t => !t.done && t.date && t.date < todayKey && t.status !== 'Deferred')

  const filtered = useMemo(() => {
    return tasks
      .filter(t => category === 'All' || t.category === category)
      .filter(t => {
        if (view === 'Done') return t.done
        if (view === 'Today') return !t.done && t.date === todayKey
        if (view === 'Waiting') return !t.done && t.status === 'Waiting on'
        if (view === 'Deferred') return !t.done && t.status === 'Deferred'
        if (view === 'Upcoming') return !t.done && t.status !== 'Deferred'
        return true
      })
  }, [tasks, category, view, todayKey])

  const selectedTask = useMemo(() => tasks.find(t => t.id === selectedId) || null, [tasks, selectedId])

  const add = () => {
    if (!title.trim()) return
    const p = parseNaturalTaskInput(title)
    const newTask = {
      id: uid('task'),
      title: p.title,
      date: p.date,
      time: p.time,
      category: p.category,
      priority: p.priority,
      done: false,
      status: 'Active',
      repeat: 'None',
      estimatedMinutes: p.estimatedMinutes,
      actualMinutes: 0,
      focusLevel: p.focusLevel,
      goalId: '',
      tags: p.tags,
      subtasks: [],
      blockedBy: [],
    }
    update('tasks', [newTask, ...tasks])
    if (newTask.category === 'Work') {
      update('work', [{ ...newTask, project: 'Core' }, ...(store.work || [])])
    }
    setTitle('')
    notify('Task created')
  }

  const patch = (id, p) => {
    update('tasks', tasks.map(t => (t.id === id ? { ...t, ...p } : t)))
    if ((store.work || []).some(w => w.id === id)) {
      update('work', (store.work || []).map(w => (w.id === id ? { ...w, ...p } : w)))
    }
  }

  const remove = (id) => {
    const target = tasks.find(t => t.id === id)
    update('tasks', tasks.filter(t => t.id !== id))
    if (target) update('trash', [...(store.trash || []), { type: 'task', item: target, deletedAt: new Date().toISOString() }])
    if (selectedId === id) setSelectedId(null)
    notify('Task moved to trash')
  }

  const rescheduleOverdue = () => {
    update('tasks', tasks.map(t => (!t.done && t.date && t.date < todayKey && t.status !== 'Deferred' ? { ...t, date: todayKey } : t)))
    notify('Overdue tasks moved to today')
  }

  const batchComplete = () => {
    update('tasks', tasks.map(t => (selectedIds.includes(t.id) ? { ...t, done: true } : t)))
    setSelectedIds([])
    setBulkMode(false)
    notify('Completed selected tasks')
  }

  const batchDeferTomorrow = () => {
    const tomorrow = addDays(todayKey, 1)
    update('tasks', tasks.map(t => (selectedIds.includes(t.id) ? { ...t, date: tomorrow } : t)))
    setSelectedIds([])
    setBulkMode(false)
    notify('Moved selected tasks to tomorrow')
  }

  const batchDelete = () => {
    update('tasks', tasks.filter(t => !selectedIds.includes(t.id)))
    setSelectedIds([])
    setBulkMode(false)
    notify('Deleted selected tasks')
  }

  const grouped = useMemo(() => {
    if (groupBy === 'None') return [['', filtered]]
    const map = new Map()
    for (const t of filtered) {
      const key = groupBy === 'Priority' ? t.priority || 'None' : groupBy === 'Category' ? t.category || 'Personal' : t.date || 'Unscheduled'
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(t)
    }
    return Array.from(map.entries())
  }, [filtered, groupBy])

  const totalEst = filtered.reduce((s, t) => s + Number(t.estimatedMinutes || 0), 0)
  const completedAll = tasks.filter(t => t.done).length

  return (
    <Page
      title="Tasks & reminders"
      subtitle="Natural-language capture, subtasks, dependencies, estimates, and batch actions."
      actions={
        <div className="row-wrap">
          <SegmentedTabs
            ariaLabel="Task view filter"
            value={view}
            onChange={setView}
            options={['Today', 'Upcoming', 'Waiting', 'Deferred', 'All', 'Done']}
          />
          <button
            type="button"
            className={`btn sm ${bulkMode ? 'accent' : 'soft'}`}
            onClick={() => { setBulkMode(v => !v); setSelectedIds([]) }}
          >
            {bulkMode ? 'Exit select' : 'Bulk select'}
          </button>
        </div>
      }
    >
      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Showing</span>
          <strong>{filtered.length}</strong>
          <small>{totalEst}m estimated</small>
        </div>
        <div className="kpi-card">
          <span>Overdue</span>
          <strong>{overdue.length}</strong>
          <small>{overdue.length ? 'Needs reschedule' : 'All clear'}</small>
        </div>
        <div className="kpi-card">
          <span>Completed</span>
          <strong>{completedAll}/{tasks.length}</strong>
          <small>{tasks.length ? Math.round((completedAll / tasks.length) * 100) : 0}% rate</small>
        </div>
      </div>

      {overdue.length > 0 && (
        <div className="alert-banner warn" style={{ marginBottom: 'var(--space-2)' }}>
          <span><b>{overdue.length} overdue task(s)</b> need attention.</span>
          <button type="button" className="btn sm soft" onClick={rescheduleOverdue}>Reschedule to today</button>
        </div>
      )}

      <div className="two-column">
        <section className="card stack-md">
          <div className="inline-form" style={{ marginBottom: 0 }}>
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && add()}
              placeholder='Try: “Prepare slides tomorrow at 2pm !high #work 45m”'
              aria-label="New task natural language input"
            />
            <button type="button" className="btn primary" onClick={add} disabled={!title.trim()}>Add task</button>
          </div>

          {parsedPreview && (
            <div className="row-wrap" aria-label="Parsed task preview">
              <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>Parsed:</span>
              <span className="badge accent">{parsedPreview.date}</span>
              {parsedPreview.time && <span className="badge">{parsedPreview.time}</span>}
              <span className="badge">{parsedPreview.priority}</span>
              <span className="badge">{parsedPreview.category}</span>
              <span className="badge">{parsedPreview.estimatedMinutes}m · {parsedPreview.focusLevel}</span>
            </div>
          )}

          <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <SegmentedTabs
              role="group"
              ariaLabel="Category filter"
              value={category}
              onChange={setCategory}
              options={['All', 'Personal', 'Work', 'Health', 'Home']}
            />
            <select
              aria-label="Group tasks by"
              value={groupBy}
              onChange={e => setGroupBy(e.target.value)}
              style={{ width: 'auto', minWidth: 130 }}
            >
              <option value="None">No grouping</option>
              <option value="Priority">Group: Priority</option>
              <option value="Category">Group: Category</option>
              <option value="Date">Group: Date</option>
            </select>
          </div>

          {bulkMode && selectedIds.length > 0 && (
            <div className="alert-banner">
              <span><b>{selectedIds.length}</b> selected</span>
              <div className="row-wrap">
                <button type="button" className="btn sm accent" onClick={batchComplete}>Complete</button>
                <button type="button" className="btn sm soft" onClick={batchDeferTomorrow}>Tomorrow</button>
                <button type="button" className="btn sm danger-soft" onClick={batchDelete}>Delete</button>
              </div>
            </div>
          )}

          <TransitionPanel transitionKey={`${view}-${category}-${groupBy}`}>
            {filtered.length ? (
              <div className="stack-md">
                {grouped.map(([groupLabel, items]) => (
                  <div key={groupLabel || 'all'}>
                    {groupLabel && <h3 style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>{groupLabel} ({items.length})</h3>}
                    <div className="task-list">
                      {items.map(t => {
                        const subDone = (t.subtasks || []).filter(s => s.done).length
                        const subTotal = (t.subtasks || []).length
                        const extra = [
                          t.estimatedMinutes ? `${t.estimatedMinutes}m` : '',
                          t.status && t.status !== 'Active' ? t.status : '',
                          subTotal ? `${subDone}/${subTotal} subtasks` : '',
                        ].filter(Boolean).join(' · ')
                        return (
                          <TaskLine
                            key={t.id}
                            task={t}
                            selected={selectedIds.includes(t.id)}
                            onSelectToggle={
                              bulkMode
                                ? () => setSelectedIds(prev => prev.includes(t.id) ? prev.filter(x => x !== t.id) : [...prev, t.id])
                                : null
                            }
                            extraMeta={extra}
                            onToggle={() => patch(t.id, { done: !t.done })}
                            onSelect={() => setSelectedId(t.id)}
                            onDelete={() => remove(t.id)}
                            rightSlot={
                              !t.done && (
                                <button
                                  type="button"
                                  className="icon-btn"
                                  aria-label={`Start focus timer for "${t.title}"`}
                                  title="Start in Focus Timer"
                                  onClick={() => { setActiveTimerTaskId(t.id); navigate('/app/timer') }}
                                >
                                  <Clock size={15} aria-hidden="true" />
                                </button>
                              )
                            }
                          />
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={CheckSquare} title="No matching tasks" text="Add a task above or switch filters to see more." />
            )}
          </TransitionPanel>
        </section>

        {/* Task Lifecycle Inspector */}
        <aside className="card stack-md">
          <h2>{selectedTask ? 'Task inspector' : 'Task details'}</h2>
          {selectedTask ? (
            <div className="stack-sm">
              <label>
                Title
                <input value={selectedTask.title} onChange={e => patch(selectedTask.id, { title: e.target.value })} />
              </label>
              <div className="form-row">
                <label>
                  Date
                  <input type="date" value={selectedTask.date || ''} onChange={e => patch(selectedTask.id, { date: e.target.value })} />
                </label>
                <label>
                  Time
                  <input type="time" value={selectedTask.time || ''} onChange={e => patch(selectedTask.id, { time: e.target.value })} />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Priority
                  <select value={selectedTask.priority || 'Medium'} onChange={e => patch(selectedTask.id, { priority: e.target.value })}>
                    <option>High</option><option>Medium</option><option>Low</option><option>None</option>
                  </select>
                </label>
                <label>
                  Category
                  <select value={selectedTask.category || 'Personal'} onChange={e => patch(selectedTask.id, { category: e.target.value })}>
                    <option>Personal</option><option>Work</option><option>Health</option><option>Home</option>
                  </select>
                </label>
              </div>
              <div className="form-row">
                <label>
                  Lifecycle state
                  <select value={selectedTask.status || 'Active'} onChange={e => patch(selectedTask.id, { status: e.target.value })}>
                    <option>Active</option><option>Waiting on</option><option>Deferred</option>
                  </select>
                </label>
                <label>
                  Focus level
                  <select value={selectedTask.focusLevel || 'Light'} onChange={e => patch(selectedTask.id, { focusLevel: e.target.value })}>
                    <option>Deep</option><option>Light</option><option>Quick</option>
                  </select>
                </label>
              </div>
              <div className="form-row">
                <label>
                  Estimate (min)
                  <input type="number" min="0" value={selectedTask.estimatedMinutes ?? 30} onChange={e => patch(selectedTask.id, { estimatedMinutes: Number(e.target.value) })} />
                </label>
                <label>
                  Repeat
                  <select value={selectedTask.repeat || 'None'} onChange={e => patch(selectedTask.id, { repeat: e.target.value })}>
                    <option>None</option><option>Daily</option><option>Weekdays</option><option>Weekly</option><option>Monthly</option>
                  </select>
                </label>
              </div>
              <label>
                Link to Goal
                <select value={selectedTask.goalId || ''} onChange={e => patch(selectedTask.id, { goalId: e.target.value })}>
                  <option value="">No linked goal</option>
                  {(store.goals || []).map(g => <option key={g.id} value={g.id}>{g.title}</option>)}
                </select>
              </label>

              {/* Subtasks */}
              <div className="stack-sm" style={{ paddingTop: 6 }}>
                <b style={{ fontSize: 'var(--font-size-sm)' }}>Subtasks</b>
                {(selectedTask.subtasks || []).map(st => (
                  <div className="row-between" key={st.id}>
                    <label className="check-row">
                      <input
                        type="checkbox"
                        checked={st.done}
                        onChange={() => patch(selectedTask.id, {
                          subtasks: selectedTask.subtasks.map(x => (x.id === st.id ? { ...x, done: !x.done } : x)),
                        })}
                      />
                      <span style={{ textDecoration: st.done ? 'line-through' : 'none' }}>{st.title}</span>
                    </label>
                  </div>
                ))}
                <div className="inline-form" style={{ marginBottom: 0 }}>
                  <input
                    value={subtaskText}
                    onChange={e => setSubtaskText(e.target.value)}
                    placeholder="Add subtask"
                    aria-label="New subtask title"
                  />
                  <button
                    type="button"
                    className="btn sm soft"
                    onClick={() => {
                      if (!subtaskText.trim()) return
                      patch(selectedTask.id, {
                        subtasks: [...(selectedTask.subtasks || []), { id: uid('sub'), title: subtaskText.trim(), done: false }],
                      })
                      setSubtaskText('')
                    }}
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="row-wrap" style={{ paddingTop: 8 }}>
                <button
                  type="button"
                  className="btn accent sm"
                  onClick={() => { setActiveTimerTaskId(selectedTask.id); navigate('/app/timer') }}
                >
                  <Clock size={14} aria-hidden="true" /> Focus now
                </button>
                <button type="button" className="btn ghost sm" onClick={() => setSelectedId(null)}>Done editing</button>
              </div>
            </div>
          ) : (
            <p className="muted">Select any task title to edit dates, estimates, subtasks, repeat rules, or link it to a goal.</p>
          )}
        </aside>
      </div>
    </Page>
  )
}

/* -------------------------------------------------------------------------- */
/* 3. CALENDAR — Multi-Layout Schedule + Conflict & Free-Slot Intelligence    */
/* -------------------------------------------------------------------------- */
export function CalendarPage() {
  const { store, update, notify } = usePlannerStore()
  const [month, setMonth] = useState(new Date())
  const [view, setView] = useState('Month')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [showTasksOnCal, setShowTasksOnCal] = useState(true)
  const [eventModal, setEventModal] = useState(null)

  const todayKey = toDateKey()
  const year = month.getFullYear()
  const mon = month.getMonth()
  const first = new Date(year, mon, 1)
  const start = new Date(first)
  start.setDate(first.getDate() - ((first.getDay() + 6) % 7))
  const monthDays = Array.from({ length: 35 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })
  const weekDays = useMemo(() => getWeekDays(month, store.profile?.weekStart || 'Mon'), [month, store.profile?.weekStart])

  const events = useMemo(() => {
    return (store.events || []).filter(e => categoryFilter === 'All' || (e.category || 'Personal') === categoryFilter)
  }, [store.events, categoryFilter])

  const todayConflicts = useMemo(() => detectConflicts(store.events || [], todayKey), [store.events, todayKey])
  const freeSlots = useMemo(() => findFreeSlots(store.events || [], todayKey, { minMinutes: 30 }), [store.events, todayKey])

  const openNewEvent = (dateKey = todayKey) => {
    setEventModal({
      id: null,
      title: '',
      date: dateKey,
      time: '09:00',
      durationMinutes: 60,
      bufferMinutes: 0,
      category: 'Personal',
      notes: '',
    })
  }

  const saveEvent = (e) => {
    e.preventDefault()
    if (!eventModal?.title?.trim()) return
    if (eventModal.id) {
      update('events', (store.events || []).map(ev => (ev.id === eventModal.id ? { ...eventModal, title: eventModal.title.trim() } : ev)))
      notify('Event updated')
    } else {
      update('events', [...(store.events || []), { ...eventModal, id: uid('event'), title: eventModal.title.trim() }])
      notify('Event added')
    }
    setEventModal(null)
  }

  const moveToDate = (eventId, date) => {
    update('events', (store.events || []).map(e => (e.id === eventId ? { ...e, date } : e)))
    notify('Event rescheduled')
  }

  return (
    <Page
      title="Calendar"
      subtitle="Month, Week, and Agenda views with overlap detection and open time windows."
      actions={
        <div className="row-wrap">
          <SegmentedTabs
            ariaLabel="Calendar layout"
            value={view}
            onChange={setView}
            options={['Month', 'Week', 'Agenda']}
          />
          <button type="button" className="btn primary" onClick={() => openNewEvent(todayKey)}>
            <Plus size={16} aria-hidden="true" /> New event
          </button>
        </div>
      }
    >
      <div className="calendar-layout">
        <section className="card stack-md">
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <SegmentedTabs
              role="group"
              ariaLabel="Category filter"
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={['All', 'Personal', 'Work', 'Health', 'Focus']}
            />
            <label className="check-row">
              <input type="checkbox" checked={showTasksOnCal} onChange={e => setShowTasksOnCal(e.target.checked)} />
              <span>Show dated tasks</span>
            </label>
          </div>

          <div className="calendar-toolbar">
            <button type="button" className="icon-btn" aria-label="Previous period" onClick={() => setMonth(new Date(year, mon - 1, 1))}>
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <b>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b>
            <button type="button" className="icon-btn" aria-label="Next period" onClick={() => setMonth(new Date(year, mon + 1, 1))}>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
            <button type="button" className="btn sm soft" onClick={() => setMonth(new Date())}>Today</button>
          </div>

          <TransitionPanel transitionKey={`${view}-${year}-${mon}`}>
            {view === 'Month' && (
              <div className="calendar-scroll">
                <div className="calendar-grid">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (
                    <div className="weekday" key={d}>{d}</div>
                  ))}
                  {monthDays.map(d => {
                    const dKey = toDateKey(d)
                    const dayEvents = events.filter(e => e.date === dKey)
                    const dayTasks = showTasksOnCal ? (store.tasks || []).filter(t => !t.done && t.date === dKey) : []
                    return (
                      <div
                        key={dKey}
                        className={`calendar-day ${d.getMonth() !== mon ? 'muted-day' : ''} ${dKey === todayKey ? 'today' : ''}`}
                        onDoubleClick={() => openNewEvent(dKey)}
                        onDragOver={e => e.preventDefault()}
                        onDrop={e => {
                          e.preventDefault()
                          const id = e.dataTransfer.getData('text/plain')
                          if (id) moveToDate(id, dKey)
                        }}
                      >
                        <div className="row-between">
                          <b style={{ fontSize: 'var(--font-size-xs)' }}>{d.getDate()}</b>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 22, height: 22 }}
                            aria-label={`Add event on ${dKey}`}
                            onClick={() => openNewEvent(dKey)}
                          >
                            <Plus size={12} aria-hidden="true" />
                          </button>
                        </div>
                        {dayEvents.map(e => (
                          <button
                            key={e.id}
                            type="button"
                            className="event-chip"
                            style={{ border: 0, textAlign: 'left', width: '100%' }}
                            draggable
                            onDragStart={x => x.dataTransfer.setData('text/plain', e.id)}
                            onClick={() => setEventModal(e)}
                          >
                            {e.time} {e.title}
                          </button>
                        ))}
                        {dayTasks.slice(0, 2).map(t => (
                          <div key={t.id} className="event-chip task-chip" title={t.title}>
                            • {t.title}
                          </div>
                        ))}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {view === 'Week' && (
              <div className="stack-sm">
                {weekDays.map(d => {
                  const dayEvs = events.filter(e => e.date === d.key).sort((a, b) => (a.time || '').localeCompare(b.time || ''))
                  const dayTasks = showTasksOnCal ? (store.tasks || []).filter(t => !t.done && t.date === d.key) : []
                  return (
                    <div className="card raised stack-sm" key={d.key}>
                      <div className="row-between">
                        <b>{d.weekday} · {d.key}</b>
                        <button type="button" className="btn sm soft" onClick={() => openNewEvent(d.key)}>+ Event</button>
                      </div>
                      {dayEvs.map(e => (
                        <div className="list-row" key={e.id}>
                          <b>{e.time}</b>
                          <span>{e.title} ({e.durationMinutes || 60}m)</span>
                          <button type="button" className="btn sm ghost" onClick={() => setEventModal(e)}>Edit</button>
                        </div>
                      ))}
                      {dayTasks.map(t => (
                        <div className="list-row" key={t.id}>
                          <span className="badge">Task</span>
                          <span>{t.title}</span>
                        </div>
                      ))}
                      {!dayEvs.length && !dayTasks.length && <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>Open day</span>}
                    </div>
                  )
                })}
              </div>
            )}

            {view === 'Agenda' && (
              <div className="stack-sm">
                {events.length ? (
                  [...events]
                    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
                    .map(e => (
                      <div className="list-row" key={e.id}>
                        <b style={{ minWidth: 120 }}>{e.date} · {e.time}</b>
                        <span>{e.title}</span>
                        <span className="badge">{e.category || 'Personal'}</span>
                        <button type="button" className="btn sm soft" onClick={() => setEventModal(e)}>Edit</button>
                      </div>
                    ))
                ) : (
                  <EmptyState icon={Calendar} title="Agenda is clear" text="Create your first event to start building a timeline." action="New event" onAction={() => openNewEvent(todayKey)} />
                )}
              </div>
            )}
          </TransitionPanel>
        </section>

        <aside className="stack-md">
          <div className="card stack-sm">
            <h3>Today&apos;s open slots</h3>
            {freeSlots.length ? (
              freeSlots.map((s, i) => (
                <div className="list-row" key={i}>
                  <span>{s.start}–{s.end}</span>
                  <b>{s.durationMinutes}m</b>
                  <button
                    type="button"
                    className="btn sm soft"
                    onClick={() => setEventModal({ id: null, title: 'Focus Block', date: todayKey, time: s.start, durationMinutes: Math.min(60, s.durationMinutes), bufferMinutes: 0, category: 'Focus', notes: '' })}
                  >
                    Book
                  </button>
                </div>
              ))
            ) : (
              <p className="muted">No 30+ minute gaps open today.</p>
            )}
          </div>

          <div className="card stack-sm">
            <h3>Conflicts</h3>
            {todayConflicts.length ? (
              todayConflicts.map((c, idx) => (
                <div className="alert-banner danger" key={idx}>
                  <span>{c.first.title} overlaps {c.second.title} ({c.overlapMinutes}m)</span>
                </div>
              ))
            ) : (
              <p className="muted" style={{ margin: 0 }}>No overlapping events today.</p>
            )}
          </div>
        </aside>
      </div>

      {eventModal && (
        <Modal title={eventModal.id ? 'Edit event' : 'New calendar event'} onClose={() => setEventModal(null)}>
          <form className="stack-md" onSubmit={saveEvent}>
            <label>
              Event title
              <input
                autoFocus
                required
                value={eventModal.title}
                onChange={e => setEventModal({ ...eventModal, title: e.target.value })}
                placeholder="e.g. Architecture sync"
              />
            </label>
            <div className="form-row">
              <label>
                Date
                <input type="date" value={eventModal.date} onChange={e => setEventModal({ ...eventModal, date: e.target.value })} />
              </label>
              <label>
                Start time
                <input type="time" value={eventModal.time} onChange={e => setEventModal({ ...eventModal, time: e.target.value })} />
              </label>
            </div>
            <div className="form-row">
              <label>
                Duration (min)
                <input type="number" min="5" value={eventModal.durationMinutes} onChange={e => setEventModal({ ...eventModal, durationMinutes: Number(e.target.value) })} />
              </label>
              <label>
                Transition buffer (min)
                <input type="number" min="0" value={eventModal.bufferMinutes || 0} onChange={e => setEventModal({ ...eventModal, bufferMinutes: Number(e.target.value) })} />
              </label>
            </div>
            <label>
              Category
              <select value={eventModal.category || 'Personal'} onChange={e => setEventModal({ ...eventModal, category: e.target.value })}>
                <option>Personal</option><option>Work</option><option>Health</option><option>Focus</option>
              </select>
            </label>
            <div className="dialog-actions">
              {eventModal.id && (
                <button
                  type="button"
                  className="btn danger-soft"
                  onClick={() => {
                    update('events', (store.events || []).filter(e => e.id !== eventModal.id))
                    notify('Event deleted')
                    setEventModal(null)
                  }}
                >
                  Delete
                </button>
              )}
              <button type="button" className="btn ghost" onClick={() => setEventModal(null)}>Cancel</button>
              <button type="submit" className="btn primary">Save event</button>
            </div>
          </form>
        </Modal>
      )}
    </Page>
  )
}

/* -------------------------------------------------------------------------- */
/* 4. WORK — Capacity Planning, Kanban, Objectives & Deep Work                */
/* -------------------------------------------------------------------------- */
export function Work() {
  const { store, update, notify, setActiveTimerTaskId } = usePlannerStore()
  const navigate = useNavigate()
  const todayKey = toDateKey()

  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState('Medium')
  const [project, setProject] = useState('Core')
  const [estMinutes, setEstMinutes] = useState('45')
  const [mode, setMode] = useState('Day')
  const [objTitle, setObjTitle] = useState('')

  const workItems = store.work || []
  const capacityMinutes = Number(store.profile?.dailyWorkCapacityHours || 6) * 60
  const openMinutes = workItems.filter(w => !w.done && w.status !== 'Done').reduce((s, w) => s + Number(w.estimatedMinutes || 30), 0)
  const loadPct = Math.round((openMinutes / Math.max(60, capacityMinutes)) * 100)

  const add = () => {
    if (!title.trim()) return
    const item = {
      id: uid('task'),
      title: title.trim(),
      priority,
      project,
      estimatedMinutes: Number(estMinutes || 30),
      done: false,
      status: 'To do',
      date: todayKey,
      category: 'Work',
      repeat: 'None',
      subtasks: [],
    }
    update('work', [item, ...workItems])
    update('tasks', [item, ...(store.tasks || [])])
    setTitle('')
    notify('Work item added')
  }

  const updateWorkStatus = (item, status) => {
    const done = status === 'Done'
    update('work', workItems.map(w => (w.id === item.id ? { ...w, status, done } : w)))
    update('tasks', (store.tasks || []).map(t => (t.id === item.id ? { ...t, done } : t)))
  }

  const removeWork = (item) => {
    update('work', workItems.filter(w => w.id !== item.id))
    update('tasks', (store.tasks || []).filter(t => t.id !== item.id))
    notify('Work item removed')
  }

  const addObjective = () => {
    if (!objTitle.trim()) return
    update('workObjectives', [...(store.workObjectives || []), { id: uid('obj'), title: objTitle.trim(), progress: 0, project }])
    setObjTitle('')
    notify('Objective added')
  }

  return (
    <Page
      title="Work"
      subtitle="Workload capacity, project boards, weekly objectives, and deep work handoff."
      actions={
        <SegmentedTabs
          ariaLabel="Work view"
          value={mode}
          onChange={setMode}
          options={['Day', 'Board', 'Objectives']}
        />
      }
    >
      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Planned workload</span>
          <strong>{(openMinutes / 60).toFixed(1)}h / {capacityMinutes / 60}h</strong>
          <ProgressBar value={loadPct} tone={loadPct > 100 ? 'danger' : loadPct > 80 ? 'warn' : 'accent'} label="Daily capacity" />
        </div>
        <div className="kpi-card">
          <span>In progress</span>
          <strong>{workItems.filter(w => w.status === 'In progress').length}</strong>
          <small>{workItems.filter(w => w.status === 'Waiting').length} waiting</small>
        </div>
        <div className="kpi-card">
          <span>Completed</span>
          <strong>{workItems.filter(w => w.done || w.status === 'Done').length}</strong>
          <small>Objectives: {(store.workObjectives || []).length}</small>
        </div>
      </div>

      <TransitionPanel transitionKey={mode}>
        {mode === 'Board' ? (
          <div className="kanban-grid">
            {['To do', 'In progress', 'Waiting', 'Done'].map(col => {
              const colItems = workItems.filter(w => (w.done ? 'Done' : w.status || 'To do') === col)
              return (
                <section className="kanban-col" key={col}>
                  <div className="row-between">
                    <b>{col}</b>
                    <span className="badge">{colItems.length}</span>
                  </div>
                  {colItems.map(item => (
                    <div className="kanban-card" key={item.id}>
                      <b>{item.title}</b>
                      <div className="row-between" style={{ fontSize: 'var(--font-size-xs)' }}>
                        <span className="muted">{item.project || 'Core'} · {item.estimatedMinutes || 30}m</span>
                        <span className="badge">{item.priority}</span>
                      </div>
                      <select
                        aria-label={`Status for ${item.title}`}
                        value={item.done ? 'Done' : item.status || 'To do'}
                        onChange={e => updateWorkStatus(item, e.target.value)}
                      >
                        <option>To do</option><option>In progress</option><option>Waiting</option><option>Done</option>
                      </select>
                    </div>
                  ))}
                </section>
              )
            })}
          </div>
        ) : mode === 'Objectives' ? (
          <div className="card stack-md">
            <h2>Weekly Work Objectives</h2>
            <div className="inline-form" style={{ marginBottom: 0 }}>
              <input value={objTitle} onChange={e => setObjTitle(e.target.value)} placeholder="New weekly objective" />
              <button type="button" className="btn primary" onClick={addObjective}>Add objective</button>
            </div>
            {(store.workObjectives || []).map(obj => (
              <div className="stack-sm" key={obj.id} style={{ borderBottom: '1px solid var(--color-border)', paddingBottom: 12 }}>
                <div className="row-between">
                  <b>{obj.title}</b>
                  <span className="badge accent">{obj.progress}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  aria-label={`Progress for ${obj.title}`}
                  value={obj.progress}
                  onChange={e => update('workObjectives', (store.workObjectives || []).map(x => (x.id === obj.id ? { ...x, progress: Number(e.target.value) } : x)))}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="two-column">
            <section className="card stack-md">
              <h2>Add work task</h2>
              <div className="inline-form" style={{ marginBottom: 0 }}>
                <input value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="Deliverable or deep work task" />
                <button type="button" className="btn primary" onClick={add}>Add</button>
              </div>
              <div className="form-row">
                <label>
                  Project
                  <select value={project} onChange={e => setProject(e.target.value)}>
                    <option>Core</option><option>Client</option><option>Planning</option><option>Ops</option>
                  </select>
                </label>
                <label>
                  Estimate (min)
                  <input type="number" min="5" value={estMinutes} onChange={e => setEstMinutes(e.target.value)} />
                </label>
              </div>
              <SegmentedTabs
                role="group"
                ariaLabel="Work priority"
                value={priority}
                onChange={setPriority}
                options={['High', 'Medium', 'Low']}
              />

              {workItems.length ? (
                <div className="task-list">
                  {workItems.map(t => (
                    <TaskLine
                      key={t.id}
                      task={t}
                      extraMeta={`${t.project || 'Core'} · ${t.estimatedMinutes || 30}m · ${t.status || 'To do'}`}
                      onToggle={() => updateWorkStatus(t, t.done ? 'To do' : 'Done')}
                      onDelete={() => removeWork(t)}
                      onSelect={() => { setActiveTimerTaskId(t.id); navigate('/app/timer') }}
                      rightSlot={
                        <button
                          type="button"
                          className="btn sm soft"
                          onClick={() => { setActiveTimerTaskId(t.id); navigate('/app/timer') }}
                        >
                          Focus
                        </button>
                      }
                    />
                  ))}
                </div>
              ) : (
                <EmptyState icon={TrendingUp} title="No work items" text="Add your top work priorities above." />
              )}
            </section>

            <aside className="card stack-sm">
              <h3>Project distribution</h3>
              {['Core', 'Client', 'Planning', 'Ops'].map(proj => {
                const count = workItems.filter(w => (w.project || 'Core') === proj && !w.done).length
                return (
                  <div className="week-row" key={proj}>
                    <b>{proj}</b>
                    <span>{count} open</span>
                  </div>
                )
              })}
            </aside>
          </div>
        )}
      </TransitionPanel>
    </Page>
  )
}

/* -------------------------------------------------------------------------- */
/* 5. TIMER — Focus Dial, Task Linking, Distraction Log & Analytics           */
/* -------------------------------------------------------------------------- */
export function TimerPage() {
  const { store, update, notify, activeTimerTaskId, setActiveTimerTaskId } = usePlannerStore()
  const todayKey = toDateKey()

  const [mode, setMode] = useState('Work / rest')
  const [presetMinutes, setPresetMinutes] = useState(25)
  const [seconds, setSeconds] = useState(25 * 60)
  const [running, setRunning] = useState(false)
  const [distractions, setDistractions] = useState(0)

  const linkedTask = (store.tasks || []).find(t => t.id === activeTimerTaskId) || null

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => {
      setSeconds(prev => {
        if (mode === 'Stopwatch') return prev + 1
        if (prev <= 1) {
          setRunning(false)
          update('timerSessions', [
            {
              id: uid('timer'),
              label: linkedTask ? linkedTask.title : mode,
              duration: `${presetMinutes}:00`,
              durationMinutes: presetMinutes,
              taskId: linkedTask?.id || '',
              distractions,
              date: todayKey,
            },
            ...(store.timerSessions || []),
          ])
          notify('Focus session logged!')
          return presetMinutes * 60
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [running, mode, presetMinutes, linkedTask, distractions, todayKey, store.timerSessions, update, notify])

  const formatClock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

  const logNow = () => {
    const elapsedMin = mode === 'Stopwatch'
      ? Math.max(1, Math.round(seconds / 60))
      : Math.max(1, Math.round((presetMinutes * 60 - seconds) / 60) || presetMinutes)
    update('timerSessions', [
      {
        id: uid('timer'),
        label: linkedTask ? linkedTask.title : mode,
        duration: `${elapsedMin}m`,
        durationMinutes: elapsedMin,
        taskId: linkedTask?.id || '',
        distractions,
        date: todayKey,
      },
      ...(store.timerSessions || []),
    ])
    setRunning(false)
    setSeconds(mode === 'Stopwatch' ? 0 : presetMinutes * 60)
    setDistractions(0)
    notify(`Logged ${elapsedMin}m focus session`)
  }

  const todayMinutes = (store.timerSessions || [])
    .filter(s => s.date === todayKey)
    .reduce((sum, s) => sum + Number(s.durationMinutes || 25), 0)
  const focusGoal = Number(store.profile?.dailyFocusGoalMinutes || 90)

  return (
    <Page title="Timer" subtitle="Focus sessions, task linking, distraction tracking, and daily time budget.">
      <div className="timer-layout">
        <section className="card featured timer-main">
          <SegmentedTabs
            size="medium"
            ariaLabel="Timer mode"
            value={mode}
            onChange={(m) => {
              setMode(m)
              setRunning(false)
              setSeconds(m === 'Stopwatch' ? 0 : presetMinutes * 60)
            }}
            options={['Work / rest', 'Countdown', 'Stopwatch']}
          />

          <label style={{ width: '100%', maxWidth: 360 }}>
            Linked task (optional)
            <select
              value={activeTimerTaskId || ''}
              onChange={e => setActiveTimerTaskId(e.target.value || null)}
            >
              <option value="">General focus session</option>
              {(store.tasks || []).filter(t => !t.done).map(t => (
                <option key={t.id} value={t.id}>{t.title} ({t.estimatedMinutes || 30}m)</option>
              ))}
            </select>
          </label>

          <div className={`timer-dial ${running ? 'running' : ''}`} aria-live="off">
            <span>{linkedTask ? linkedTask.title : mode}</span>
            <strong>{formatClock(seconds)}</strong>
            {distractions > 0 && <span className="badge warn">{distractions} distraction(s)</span>}
          </div>

          <div className="row-wrap">
            <button type="button" className="btn primary" onClick={() => setRunning(v => !v)}>
              {running ? <><Pause size={16} aria-hidden="true" /> Pause</> : <><Play size={16} aria-hidden="true" /> Start</>}
            </button>
            <button
              type="button"
              className="btn soft"
              onClick={() => { setRunning(false); setSeconds(mode === 'Stopwatch' ? 0 : presetMinutes * 60); setDistractions(0) }}
            >
              <RotateCcw size={15} aria-hidden="true" /> Reset
            </button>
            <button type="button" className="btn soft" onClick={() => setDistractions(d => d + 1)}>
              + Distraction
            </button>
            <button type="button" className="btn accent" onClick={logNow}>
              Log session
            </button>
          </div>
        </section>

        <aside className="stack-md">
          <div className="card stack-sm">
            <div className="row-between">
              <h3>Daily focus goal</h3>
              <b>{todayMinutes} / {focusGoal}m</b>
            </div>
            <ProgressBar value={(todayMinutes / focusGoal) * 100} label="Daily focus budget" />
          </div>

          <div className="card stack-sm">
            <h3>Focus presets</h3>
            {[['25 / 5', 25], ['50 / 10', 50], ['15 / 3', 15], ['90 / 20', 90]].map(([label, mins]) => (
              <button
                key={label}
                type="button"
                className="preset"
                onClick={() => {
                  setRunning(false)
                  setPresetMinutes(mins)
                  setSeconds(mins * 60)
                }}
              >
                <span>{label} min</span>
                <span className="badge">{mins}m</span>
              </button>
            ))}
          </div>

          <div className="card stack-sm">
            <h3>Recent sessions</h3>
            {(store.timerSessions || []).length ? (
              (store.timerSessions || []).slice(0, 6).map(s => (
                <div className="list-row" key={s.id}>
                  <span>
                    <b>{s.label}</b>
                    <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>{s.date} · {s.distractions || 0} distractions</div>
                  </span>
                  <b>{s.duration}</b>
                </div>
              ))
            ) : (
              <p className="muted" style={{ margin: 0 }}>No focus sessions logged yet.</p>
            )}
          </div>
        </aside>
      </div>
    </Page>
  )
}
