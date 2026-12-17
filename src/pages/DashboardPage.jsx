import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CircularProgress,
  DonutChart,
  HeatmapGridChart,
  HistogramChart,
  HorizontalBarChart,
  LineAreaChart,
  VerticalBarChart,
} from '../components/DashboardCharts.jsx'
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Calendar,
  CheckCircle,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Grid,
  Heart,
  Home,
  Maximize2,
  Sliders,
  TrendingUp,
  Zap,
} from '../components/FeatherIcon.jsx'
import { Modal, Page, SegmentedTabs, SurfaceCard, TransitionPanel } from '../components/UI.jsx'
import { usePlannerStore } from '../context/StoreContext.jsx'
import { computeDashboardOverview } from '../utils/analytics.js'
import { formatCurrency } from '../utils/currency.js'

const SECTION_META = {
  daily: { id: 'daily', title: 'Executive pulse', subtitle: 'Daily readiness, execution velocity, and weekly multi-signal rhythm', icon: Grid, to: '/app/today' },
  productivity: { id: 'productivity', title: 'Productivity · Tasks, Work & Focus', subtitle: 'Completion rates, workload capacity & deep focus trends', icon: CheckCircle, to: '/app/tasks' },
  health: { id: 'health', title: 'Health & habits', subtitle: 'Habit consistency, workout volume, mood & care', icon: Heart, to: '/app/habits' },
  homeMoney: { id: 'homeMoney', title: 'Home & money', subtitle: 'Income, spending, budgets, bills & pantry readiness', icon: Home, to: '/app/money' },
  goals: { id: 'goals', title: 'Goals & personal growth', subtitle: 'Milestone velocity and long-term outcomes', icon: TrendingUp, to: '/app/goals' },
  notes: { id: 'notes', title: 'Notes & workspace', subtitle: 'Knowledge graph, backlinks & vision boards', icon: Edit3, to: '/app/notebook' },
}

const DEFAULT_ORDER = ['daily', 'productivity', 'health', 'homeMoney', 'goals', 'notes']
const TIMEFRAME_OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

export function DashboardPage() {
  const { store, update, notify } = usePlannerStore()
  const navigate = useNavigate()

  const prefs = store.dashboardPreferences || {}
  const timeframe = prefs.timeframe || 'month'
  const sectionOrder = (prefs.sectionOrder?.length ? prefs.sectionOrder : DEFAULT_ORDER).filter(id => SECTION_META[id])
  const hiddenSections = prefs.hiddenSections || []

  const [customizeOpen, setCustomizeOpen] = useState(false)
  const [expandedSection, setExpandedSection] = useState(null)

  const data = useMemo(() => computeDashboardOverview(store, timeframe), [store, timeframe])
  const currency = data.currency

  const setTimeframe = (next) => {
    update('dashboardPreferences', { ...prefs, timeframe: next })
  }

  const toggleSection = (id) => {
    const nextHidden = hiddenSections.includes(id)
      ? hiddenSections.filter(x => x !== id)
      : [...hiddenSections, id]
    update('dashboardPreferences', { ...prefs, hiddenSections: nextHidden })
  }

  const moveSection = (id, delta) => {
    const idx = sectionOrder.indexOf(id)
    const target = idx + delta
    if (idx < 0 || target < 0 || target >= sectionOrder.length) return
    const next = [...sectionOrder]
    const [removed] = next.splice(idx, 1)
    next.splice(target, 0, removed)
    update('dashboardPreferences', { ...prefs, sectionOrder: next })
  }

  const resetDashboard = () => {
    update('dashboardPreferences', {
      timeframe: 'month',
      sectionOrder: DEFAULT_ORDER,
      hiddenSections: [],
    })
    notify('Dashboard layout restored')
  }

  const visibleSections = sectionOrder.filter(id => !hiddenSections.includes(id))

  return (
    <Page
      title="Overview"
      subtitle="Unified snapshot across daily execution, productivity, health, finances, goals, and workspace."
      actions={
        <div className="row-wrap">
          <SegmentedTabs
            options={TIMEFRAME_OPTIONS}
            value={timeframe}
            onChange={setTimeframe}
            ariaLabel="Dashboard timeframe"
          />
          <button
            type="button"
            className={`btn sm ${customizeOpen ? 'accent' : 'soft'}`}
            aria-expanded={customizeOpen}
            onClick={() => setCustomizeOpen(v => !v)}
          >
            <Sliders size={14} aria-hidden="true" /> Customize
          </button>
        </div>
      }
    >
      {customizeOpen && (
        <SurfaceCard variant="elevated" className="dashboard-customize-panel" style={{ marginBottom: 'var(--space-3)' }}>
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ marginBottom: 2 }}>Customize overview sections</h3>
              <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                Show, hide, or reorder analytics groups. Changes persist automatically.
              </span>
            </div>
            <div className="row-wrap">
              <button type="button" className="btn sm soft" onClick={resetDashboard}>Reset default</button>
              <button type="button" className="btn sm primary" onClick={() => setCustomizeOpen(false)}>Done</button>
            </div>
          </div>

          <div className="stack-sm">
            {sectionOrder.map((id, idx) => {
              const meta = SECTION_META[id]
              const isHidden = hiddenSections.includes(id)
              return (
                <div className="dashboard-customize-row" key={id}>
                  <div className="row-wrap">
                    <b>{meta.title}</b>
                    {isHidden && <span className="badge">Hidden</span>}
                  </div>
                  <div className="row-wrap">
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={idx === 0}
                      aria-label={`Move ${meta.title} up`}
                      onClick={() => moveSection(id, -1)}
                    >
                      <ArrowUp size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={idx === sectionOrder.length - 1}
                      aria-label={`Move ${meta.title} down`}
                      onClick={() => moveSection(id, 1)}
                    >
                      <ArrowDown size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn sm soft"
                      aria-label={`${isHidden ? 'Show' : 'Hide'} ${meta.title}`}
                      onClick={() => toggleSection(id)}
                    >
                      {isHidden ? <><Eye size={13} aria-hidden="true" /> Show</> : <><EyeOff size={13} aria-hidden="true" /> Hide</>}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </SurfaceCard>
      )}

      <TransitionPanel transitionKey={timeframe}>
        {visibleSections.length === 0 ? (
          <SurfaceCard variant="featured" className="stack-md">
            <h2>All overview widgets are hidden</h2>
            <p className="muted" style={{ margin: 0 }}>Use Customize above to restore one or more analytical sections.</p>
            <div>
              <button type="button" className="btn primary" onClick={resetDashboard}>Restore all sections</button>
            </div>
          </SurfaceCard>
        ) : (
          <div className="dashboard-sections">
            {visibleSections.map((id, index) => {
              const meta = SECTION_META[id]
              const Icon = meta.icon
              if (id === 'daily') {
                return (
                  <section className="dashboard-section dashboard-hero-section" key={id} aria-label={meta.title}>
                    <DailyHeroSection data={data} currency={currency} navigate={navigate} onExpand={() => setExpandedSection('daily')} />
                  </section>
                )
              }
              return (
                <section
                  className={`dashboard-section ${index > 0 ? 'dashboard-group-divided' : ''}`}
                  key={id}
                  aria-label={meta.title}
                >
                  <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
                    <div className="row-wrap" style={{ gap: 10 }}>
                      <span className="section-icon-badge" aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <div>
                        <h2 style={{ marginBottom: 2 }}>{meta.title}</h2>
                        <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>{meta.subtitle}</div>
                      </div>
                    </div>
                    <div className="row-wrap">
                      <button type="button" className="btn sm soft" onClick={() => setExpandedSection(id)}>
                        <Maximize2 size={13} aria-hidden="true" /> Expand report
                      </button>
                      <button type="button" className="btn sm ghost" onClick={() => navigate(meta.to)}>
                        Open module <ArrowUpRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {id === 'productivity' && <ProductivitySection data={data.productivity} />}
                  {id === 'health' && <HealthSection data={data.health} />}
                  {id === 'homeMoney' && <HomeMoneySection data={data.homeMoney} currency={currency} />}
                  {id === 'goals' && <GoalsSection data={data.goals} />}
                  {id === 'notes' && <NotesSection data={data.notes} />}
                </section>
              )
            })}

            <SupportingSummaryBand supporting={data.supporting} navigate={navigate} />
          </div>
        )}
      </TransitionPanel>

      {expandedSection && (
        <Modal title={`${SECTION_META[expandedSection]?.title} · Detailed Report`} onClose={() => setExpandedSection(null)}>
          <ExpandedReport sectionId={expandedSection} data={data} currency={currency} onNavigate={(to) => { setExpandedSection(null); navigate(to) }} />
        </Modal>
      )}
    </Page>
  )
}

function DailyHeroSection({ data, currency, navigate, onExpand }) {
  const { daily, productivity, health, homeMoney } = data
  const formattedDate = data.dateKey
    ? new Date(`${data.dateKey}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
    : ''

  return (
    <SurfaceCard variant="featured" className="dashboard-hero-card">
      <div className="dashboard-hero-top">
        <div className="dashboard-hero-intro">
          <div className="row-wrap" style={{ gap: 16 }}>
            <CircularProgress value={daily.dailyScore} size={82} strokeWidth={7} label="" />
            <div>
              <span className="eyebrow">Primary Overview · {formattedDate || 'Today'}</span>
              <h2 style={{ marginBottom: 4 }}>Daily Readiness &amp; 7-Day Activity</h2>
              <p className="muted" style={{ margin: 0, fontSize: 'var(--font-size-sm)' }}>
                {daily.energy} energy · {daily.eventsCount} scheduled {daily.eventsCount === 1 ? 'event' : 'events'} · {daily.freeMinutesToday}m open focus capacity
              </p>
            </div>
          </div>
        </div>

        <div className="row-wrap">
          <button type="button" className="btn sm soft" onClick={onExpand}>
            <Maximize2 size={13} aria-hidden="true" /> Summary report
          </button>
          <button type="button" className="btn sm primary" onClick={() => navigate('/app/today')}>
            Open Today <ArrowUpRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="hero-metric-strip">
        <div className="hero-metric-cell">
          <span>Tasks completed</span>
          <strong>{daily.todayTasksDone}/{daily.todayTasksTotal}</strong>
          <small>{productivity.completionRate}% period completion</small>
        </div>
        <div className="hero-metric-cell">
          <span>Focus logged</span>
          <strong>{productivity.totalFocusMinutes}m</strong>
          <small>{daily.focusToday}m today · {productivity.sessionsCount} sessions</small>
        </div>
        <div className="hero-metric-cell">
          <span>Habit consistency</span>
          <strong>{health.avgHabitConsistency}%</strong>
          <small>{daily.habitsTodayDone}/{daily.habitsTotal} checked today</small>
        </div>
        <div className="hero-metric-cell">
          <span>Net cashflow</span>
          <strong style={{ color: homeMoney.netCashflow >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
            {formatCurrency(homeMoney.netCashflow, currency, { signed: true })}
          </strong>
          <small>{homeMoney.savingsRate}% savings rate</small>
        </div>
      </div>

      <div className="hero-chart-area">
        <div className="card-heading" style={{ marginBottom: 'var(--space-1)' }}>
          <div>
            <h3>7-Day Task Execution &amp; Habit Rhythm</h3>
            <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
              Completed tasks, remaining tasks, and daily habit completions across the past week
            </span>
          </div>
          <span className="badge accent">Primary chart</span>
        </div>
        <VerticalBarChart
          data={daily.dailyActivitySeries}
          height={185}
          viewBoxWidth={780}
          series={[
            { key: 'done', label: 'Completed tasks', color: 'var(--color-success)' },
            { key: 'open', label: 'Open tasks', color: 'var(--color-accent)' },
            { key: 'habits', label: 'Habits checked', color: '#0ea5e9' },
          ]}
          valueFormatter={v => `${v}`}
        />
      </div>
    </SurfaceCard>
  )
}

function ProductivitySection({ data }) {
  return (
    <div className="stack-md">
      <div className="kpi-grid dashboard-kpi-band" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <span>Completion rate</span>
          <strong>{data.completionRate}%</strong>
          <small>{data.completedTasks}/{data.totalTasks} tasks</small>
        </div>
        <div className="kpi-card">
          <span>Focus logged</span>
          <strong>{data.totalFocusMinutes}m</strong>
          <small>{data.sessionsCount} {data.sessionsCount === 1 ? 'session' : 'sessions'}</small>
        </div>
        <div className="kpi-card">
          <span>Work capacity load</span>
          <strong>{data.workCapacityPct}%</strong>
          <small>{data.workOpenHours}h open work</small>
        </div>
        <div className="kpi-card">
          <span>Overdue tasks</span>
          <strong style={{ color: data.overdueTasks > 0 ? 'var(--color-warn)' : 'var(--color-success)' }}>
            {data.overdueTasks}
          </strong>
          <small>{data.overdueTasks > 0 ? 'Ready to triage' : 'On track'}</small>
        </div>
      </div>

      <div className="dashboard-widgets-2">
        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Task Status Breakdown</h3>
            <span className="badge">Donut</span>
          </div>
          <DonutChart
            data={data.statusBreakdown}
            centerValue={`${data.completionRate}%`}
            centerLabel="Done"
            valueFormatter={v => `${v} ${v === 1 ? 'task' : 'tasks'}`}
            emptyText="Add tasks to view lifecycle breakdown."
          />
        </SurfaceCard>

        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Focus Time Trend</h3>
            <span className="badge">Area · minutes</span>
          </div>
          <LineAreaChart
            data={data.focusTrend}
            valueFormatter={v => `${v} min`}
            emptyText="Complete focus sessions in Timer to plot trend."
          />
        </SurfaceCard>

        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Tasks by Category</h3>
            <span className="badge">Distribution</span>
          </div>
          <HorizontalBarChart
            data={data.categoryBreakdown}
            valueFormatter={v => `${v} ${v === 1 ? 'task' : 'tasks'}`}
            emptyText="No categorized tasks in this timeframe."
          />
        </SurfaceCard>

        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Estimated Effort Histogram</h3>
            <span className="badge">Task length</span>
          </div>
          <HistogramChart data={data.durationHistogram} />
        </SurfaceCard>
      </div>
    </div>
  )
}

function HealthSection({ data }) {
  return (
    <div className="stack-md">
      <div className="kpi-grid dashboard-kpi-band" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <span>Habit consistency</span>
          <strong>{data.avgHabitConsistency}%</strong>
          <small>Top streak: {data.topStreak}d</small>
        </div>
        <div className="kpi-card">
          <span>Workout volume</span>
          <strong>{data.workoutMinutes}m</strong>
          <small>{data.workoutsDone} {data.workoutsDone === 1 ? 'session' : 'sessions'} done</small>
        </div>
        <div className="kpi-card">
          <span>Mood average</span>
          <strong>{data.avgMood !== null ? `${data.avgMood}/5` : '—'}</strong>
          <small>{data.moodTrend.length} {data.moodTrend.length === 1 ? 'check-in' : 'check-ins'}</small>
        </div>
        <div className="kpi-card">
          <span>Care &amp; supplements</span>
          <strong>{data.careCompletionPct}%</strong>
          <small>{data.lowSupplementsCount} low stock</small>
        </div>
      </div>

      <div className="dashboard-widgets-2">
        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>28-Day Habit Activity Heatmap</h3>
            <span className="badge accent"><Zap size={12} aria-hidden="true" /> Streak {data.topStreak}d</span>
          </div>
          <HeatmapGridChart days={data.habitHeatmap} />
        </SurfaceCard>

        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Mood &amp; Energy Trend</h3>
            <span className="badge">1–5 Scale</span>
          </div>
          <LineAreaChart
            data={data.moodTrend}
            maxY={5}
            color="var(--color-success)"
            valueFormatter={(v, item) => `${item?.mood || v} (${v}/5)`}
            emptyText="Log mood check-ins in Habits to view your trend."
          />
        </SurfaceCard>

        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Habit Consistency Scores</h3>
            <span className="badge">Per habit</span>
          </div>
          <HorizontalBarChart
            data={data.habitDetails.map(h => ({ label: h.title, value: h.consistencyScore }))}
            maxValue={100}
            valueFormatter={v => `${v}%`}
            emptyText="Create habits to track consistency scores."
          />
        </SurfaceCard>

        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Workout Modality Split</h3>
            <span className="badge">Pie · minutes</span>
          </div>
          <DonutChart
            donut={false}
            data={data.workoutModalityPie}
            valueFormatter={v => `${v}m`}
            emptyText="Log completed workouts in Fitness to see modality split."
          />
        </SurfaceCard>
      </div>
    </div>
  )
}

function HomeMoneySection({ data, currency }) {
  return (
    <div className="stack-md">
      <div className="kpi-grid dashboard-kpi-band" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <span>Income ({currency})</span>
          <strong>{formatCurrency(data.totalIncome, currency)}</strong>
          <small>Period total</small>
        </div>
        <div className="kpi-card">
          <span>Spending ({currency})</span>
          <strong>{formatCurrency(data.totalSpending, currency)}</strong>
          <small>{data.savingsRate}% savings rate</small>
        </div>
        <div className="kpi-card">
          <span>Net cashflow</span>
          <strong style={{ color: data.netCashflow >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
            {formatCurrency(data.netCashflow, currency, { signed: true })}
          </strong>
          <small>{data.unpaidBillsCount} unpaid {data.unpaidBillsCount === 1 ? 'bill' : 'bills'} ({formatCurrency(data.unpaidBillsTotal, currency)})</small>
        </div>
        <div className="kpi-card">
          <span>Meals &amp; groceries</span>
          <strong>{data.groceriesRemaining} {data.groceriesRemaining === 1 ? 'item' : 'items'}</strong>
          <small>Est. {formatCurrency(data.groceriesEstimatedTotal, currency)} · {data.mealsPlanned} {data.mealsPlanned === 1 ? 'meal' : 'meals'}</small>
        </div>
      </div>

      <div className="dashboard-widgets-2">
        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Spending by Category</h3>
            <span className="badge">{currency}</span>
          </div>
          <DonutChart
            data={data.expenseCategoryDonut}
            centerValue={formatCurrency(data.totalSpending, currency, { decimals: 0 })}
            centerLabel="Spent"
            valueFormatter={v => formatCurrency(v, currency)}
            emptyText="No expenses logged in this period."
          />
        </SurfaceCard>

        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Income vs Spending (4-Month)</h3>
            <span className="badge">Cashflow</span>
          </div>
          <VerticalBarChart
            data={data.cashflowSeries}
            series={[
              { key: 'income', label: 'Income', color: 'var(--color-success)' },
              { key: 'spending', label: 'Spending', color: 'var(--color-accent)' },
            ]}
            valueFormatter={v => formatCurrency(v, currency)}
          />
        </SurfaceCard>

        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Monthly Budget Utilization</h3>
            <span className="badge">% used</span>
          </div>
          <HorizontalBarChart
            data={data.budgetUtilizationBars}
            maxValue={100}
            valueFormatter={(v, item) => `${formatCurrency(item?.spent || 0, currency)} / ${formatCurrency(item?.limit || 0, currency)} (${v}%)`}
            emptyText="Set monthly category budgets in Money."
          />
        </SurfaceCard>

        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Savings &amp; Pantry Status</h3>
            <span className="badge">Reserves</span>
          </div>
          {data.savingsGoals.length ? (
            <div className="stack-sm">
              {data.savingsGoals.map(sg => (
                <div className="savings-inline-row" key={sg.id}>
                  <CircularProgress
                    value={sg.pct}
                    size={54}
                    strokeWidth={6}
                    tone="success"
                    label={sg.title}
                    sublabel={`${formatCurrency(sg.saved, currency)} of ${formatCurrency(sg.target, currency)}`}
                  />
                </div>
              ))}
              <div className="muted savings-summary-footer" style={{ fontSize: 'var(--font-size-xs)' }}>
                Pantry: {data.pantryInStock}/{data.pantryTotal} staples in stock · {data.mealsPlanned} meals planned
              </div>
            </div>
          ) : (
            <p className="muted" style={{ margin: 0 }}>Create a savings target in Money to track reserve progress.</p>
          )}
        </SurfaceCard>
      </div>
    </div>
  )
}

function GoalsSection({ data }) {
  return (
    <div className="stack-md">
      <div className="kpi-grid dashboard-kpi-band" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <span>Active goals</span>
          <strong>{data.activeGoals}</strong>
          <small>{data.completedGoals} completed</small>
        </div>
        <div className="kpi-card">
          <span>Average progress</span>
          <strong>{data.avgGoalProgress}%</strong>
          <small>Across {data.totalGoals} goals</small>
        </div>
        <div className="kpi-card">
          <span>Milestones done</span>
          <strong>{data.milestonesDone}/{data.milestonesTotal}</strong>
          <small>Action steps</small>
        </div>
      </div>

      <div className="dashboard-widgets-2">
        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Goal Progress Tracker</h3>
            <span className="badge">Progress %</span>
          </div>
          <HorizontalBarChart
            data={data.goalsWithProgress.map(g => ({
              label: g.title,
              value: g.progress,
              tone: g.progress >= 100 ? 'success' : 'accent',
            }))}
            maxValue={100}
            valueFormatter={v => `${v}%`}
            emptyText="Create goals to monitor milestone progress."
          />
        </SurfaceCard>

        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Goals by Category</h3>
            <span className="badge">Pie</span>
          </div>
          <DonutChart
            donut={false}
            data={data.goalCategoryPie}
            valueFormatter={v => `${v} ${v === 1 ? 'goal' : 'goals'}`}
            emptyText="No goals categorized yet."
          />
        </SurfaceCard>
      </div>
    </div>
  )
}

function NotesSection({ data }) {
  return (
    <div className="stack-md">
      <div className="kpi-grid dashboard-kpi-band" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <span>Notebook pages</span>
          <strong>{data.totalNotes}</strong>
          <small>{data.pinnedNotes} pinned · {data.favoriteNotes} starred</small>
        </div>
        <div className="kpi-card">
          <span>Knowledge links</span>
          <strong>{data.totalWikilinks}</strong>
          <small>[[Wikilinks]] connected</small>
        </div>
        <div className="kpi-card">
          <span>Vision boards</span>
          <strong>{data.boardsCount}</strong>
          <small>{data.boardItemsCount} spatial cards</small>
        </div>
      </div>

      <div className="dashboard-widgets-2">
        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Notes by Folder</h3>
            <span className="badge">Donut</span>
          </div>
          <DonutChart
            data={data.folderBreakdown}
            centerValue={String(data.totalNotes)}
            centerLabel="Pages"
            valueFormatter={v => `${v} ${v === 1 ? 'note' : 'notes'}`}
            emptyText="Add pages in Notebook to see folder split."
          />
        </SurfaceCard>

        <SurfaceCard variant="standard" className="chart-card">
          <div className="card-heading">
            <h3>Workspace Composition</h3>
            <span className="badge">Counts</span>
          </div>
          <VerticalBarChart
            data={data.workspaceComposition}
            series={[{ key: 'value', label: 'Items', color: 'var(--color-accent)' }]}
            valueFormatter={v => `${v}`}
          />
        </SurfaceCard>
      </div>
    </div>
  )
}

function SupportingSummaryBand({ supporting, navigate }) {
  if (!supporting) return null
  const { upcomingTasks = [], recentActivity = [], importantReminders = [] } = supporting

  return (
    <section className="dashboard-section dashboard-group-divided dashboard-supporting" aria-label="Supporting information">
      <div className="row-between">
        <div>
          <h3 style={{ marginBottom: 2, color: 'var(--color-text-secondary)' }}>Supporting information</h3>
          <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
            Upcoming tasks, recent completions, and active reminders
          </span>
        </div>
      </div>

      <div className="dashboard-widgets-3">
        <SurfaceCard variant="inset" className="stack-sm">
          <div className="row-between">
            <span className="row-wrap" style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>
              <Calendar size={14} aria-hidden="true" /> Upcoming tasks
            </span>
            <button type="button" className="text-btn" onClick={() => navigate('/app/tasks')}>All</button>
          </div>
          {upcomingTasks.length ? (
            <div className="supporting-list">
              {upcomingTasks.map(t => (
                <div className="supporting-row" key={t.id}>
                  <span className="supporting-title">{t.title}</span>
                  <span className="muted supporting-meta">{t.date || 'Unscheduled'}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted" style={{ margin: 0, fontSize: 'var(--font-size-xs)' }}>No upcoming open tasks.</p>
          )}
        </SurfaceCard>

        <SurfaceCard variant="inset" className="stack-sm">
          <div className="row-between">
            <span className="row-wrap" style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>
              <Clock size={14} aria-hidden="true" /> Recent activity
            </span>
          </div>
          {recentActivity.length ? (
            <div className="supporting-list">
              {recentActivity.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className="supporting-row supporting-row-btn"
                  onClick={() => navigate(item.to)}
                >
                  <span className="supporting-title">{item.label}</span>
                  <span className="muted supporting-meta">{item.type} · {item.date}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="muted" style={{ margin: 0, fontSize: 'var(--font-size-xs)' }}>Complete tasks or focus sessions to see activity.</p>
          )}
        </SurfaceCard>

        <SurfaceCard variant="inset" className="stack-sm">
          <div className="row-between">
            <span className="row-wrap" style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>
              <AlertCircle size={14} aria-hidden="true" /> Important reminders
            </span>
          </div>
          {importantReminders.length ? (
            <div className="supporting-list">
              {importantReminders.map(rem => (
                <button
                  key={rem.id}
                  type="button"
                  className="supporting-row supporting-row-btn"
                  onClick={() => navigate(rem.to)}
                >
                  <span className="supporting-title">{rem.text}</span>
                  <span className="badge">{rem.kind}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="muted" style={{ margin: 0, fontSize: 'var(--font-size-xs)' }}>Everything looks clear across modules.</p>
          )}
        </SurfaceCard>
      </div>
    </section>
  )
}

function ExpandedReport({ sectionId, data, currency, onNavigate }) {
  const meta = SECTION_META[sectionId]
  return (
    <div className="stack-md">
      <p className="muted" style={{ margin: 0 }}>{meta.subtitle}</p>
      {sectionId === 'daily' && (
        <div className="stack-sm">
          <div className="list-row"><span>Composite Day Score</span><b>{data.daily.dailyScore}%</b></div>
          <div className="list-row"><span>Energy Readiness</span><b>{data.daily.energy}</b></div>
          <div className="list-row"><span>Tasks Completed Today</span><b>{data.daily.todayTasksDone} / {data.daily.todayTasksTotal}</b></div>
          <div className="list-row"><span>Habits Checked Today</span><b>{data.daily.habitsTodayDone} / {data.daily.habitsTotal}</b></div>
          <div className="list-row"><span>Open Focus Capacity</span><b>{data.daily.freeMinutesToday} minutes</b></div>
        </div>
      )}
      {sectionId === 'productivity' && (
        <div className="stack-sm">
          <div className="list-row"><span>Completion Rate</span><b>{data.productivity.completionRate}% ({data.productivity.completedTasks}/{data.productivity.totalTasks})</b></div>
          <div className="list-row"><span>Total Focus Time</span><b>{data.productivity.totalFocusMinutes} minutes across {data.productivity.sessionsCount} session(s)</b></div>
          <div className="list-row"><span>Work Capacity Utilization</span><b>{data.productivity.workCapacityPct}% ({data.productivity.workOpenHours}h queued)</b></div>
          <div className="list-row"><span>Overdue Tasks</span><b>{data.productivity.overdueTasks}</b></div>
        </div>
      )}
      {sectionId === 'health' && (
        <div className="stack-sm">
          <div className="list-row"><span>Average Habit Consistency</span><b>{data.health.avgHabitConsistency}%</b></div>
          <div className="list-row"><span>Best Active Streak</span><b>{data.health.topStreak} days</b></div>
          <div className="list-row"><span>Workouts Completed</span><b>{data.health.workoutsDone} ({data.health.workoutMinutes} minutes)</b></div>
          <div className="list-row"><span>Care Routine Completion</span><b>{data.health.careCompletionPct}%</b></div>
          <div className="list-row"><span>Supplements Needing Refill</span><b>{data.health.lowSupplementsCount}</b></div>
        </div>
      )}
      {sectionId === 'homeMoney' && (
        <div className="stack-sm">
          <div className="list-row"><span>Display Currency</span><b>{currency}</b></div>
          <div className="list-row"><span>Period Income</span><b>{formatCurrency(data.homeMoney.totalIncome, currency)}</b></div>
          <div className="list-row"><span>Period Spending</span><b>{formatCurrency(data.homeMoney.totalSpending, currency)}</b></div>
          <div className="list-row"><span>Net Cashflow</span><b>{formatCurrency(data.homeMoney.netCashflow, currency, { signed: true })} ({data.homeMoney.savingsRate}% saved)</b></div>
          <div className="list-row"><span>Unpaid Bills</span><b>{data.homeMoney.unpaidBillsCount} ({formatCurrency(data.homeMoney.unpaidBillsTotal, currency)})</b></div>
          <div className="list-row"><span>Groceries Remaining</span><b>{data.homeMoney.groceriesRemaining} ({formatCurrency(data.homeMoney.groceriesEstimatedTotal, currency)})</b></div>
        </div>
      )}
      {sectionId === 'goals' && (
        <div className="stack-sm">
          {data.goals.goalsWithProgress.map(g => (
            <div className="list-row" key={g.id}>
              <span><b>{g.title}</b> · {g.category}</span>
              <b>{g.progress}% ({g.milestonesDone}/{g.milestonesTotal} steps)</b>
            </div>
          ))}
        </div>
      )}
      {sectionId === 'notes' && (
        <div className="stack-sm">
          <div className="list-row"><span>Total Notebook Pages</span><b>{data.notes.totalNotes}</b></div>
          <div className="list-row"><span>Pinned / Starred</span><b>{data.notes.pinnedNotes} pinned · {data.notes.favoriteNotes} starred</b></div>
          <div className="list-row"><span>Internal [[Wikilinks]]</span><b>{data.notes.totalWikilinks}</b></div>
          <div className="list-row"><span>Vision Boards &amp; Cards</span><b>{data.notes.boardsCount} boards · {data.notes.boardItemsCount} cards</b></div>
        </div>
      )}
      <div className="dialog-actions">
        <button type="button" className="btn primary" onClick={() => onNavigate(meta.to)}>
          <Activity size={15} aria-hidden="true" /> Open {meta.title.split('·')[0].trim()}
        </button>
      </div>
    </div>
  )
}
