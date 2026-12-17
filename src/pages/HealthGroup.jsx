import { useMemo, useState } from 'react'
import { Activity, Heart, Plus, RefreshCw, Shield, Star, Trash2, TrendingUp, Zap } from '../components/FeatherIcon.jsx'
import { AnimatedCheck, CollapsibleItem, EmptyState, Modal, Page, ProgressBar, SegmentedTabs, TaskLine, TransitionPanel, useAnimatedDelete } from '../components/UI.jsx'
import { uid, usePlannerStore } from '../context/StoreContext.jsx'
import {
  calculateHabitMetrics,
  calculateHabitMoodCorrelation,
  forecastSupplement,
} from '../utils/analytics.js'
import { addDays, daysBetween, toDateKey } from '../utils/dates.js'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/* -------------------------------------------------------------------------- */
/* 6. HABITS — Compassionate Streaks, Heatmaps & Mood Correlation             */
/* -------------------------------------------------------------------------- */
export function Habits() {
  const { store, update, notify } = usePlannerStore()
  const todayKey = toDateKey()

  const [view, setView] = useState('Week')
  const [name, setName] = useState('')
  const [cue, setCue] = useState('')
  const [category, setCategory] = useState('Wellness')
  const [planned, setPlanned] = useState(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  const [newCounterTitle, setNewCounterTitle] = useState('')
  const [newCounterGoal, setNewCounterGoal] = useState('10')
  const { deletingIds, triggerDelete } = useAnimatedDelete()

  const habits = store.habits || []
  const moodLogs = store.moodLogs || []
  const todayMood = moodLogs.find(m => m.date === todayKey)?.mood || ''

  const addHabit = () => {
    if (!name.trim()) return
    update('habits', [
      ...habits,
      {
        id: uid('habit'),
        title: name.trim(),
        category,
        difficulty: 'Easy',
        cue: cue.trim(),
        plannedWeekdays: planned.length ? planned : WEEKDAYS,
        done: {},
        skipped: {},
        goalId: '',
      },
    ])
    setName('')
    setCue('')
    notify('Habit created')
  }

  const toggleDay = (habitId, dateKey) => {
    update('habits', habits.map(h => {
      if (h.id !== habitId) return h
      const nextDone = { ...(h.done || {}), [dateKey]: !h.done?.[dateKey] }
      const nextSkip = { ...(h.skipped || {}) }
      if (nextDone[dateKey]) delete nextSkip[dateKey]
      return { ...h, done: nextDone, skipped: nextSkip }
    }))
  }

  const skipGently = (habitId) => {
    update('habits', habits.map(h => {
      if (h.id !== habitId) return h
      const nextSkip = { ...(h.skipped || {}), [todayKey]: !h.skipped?.[todayKey] }
      const nextDone = { ...(h.done || {}) }
      if (nextSkip[todayKey]) delete nextDone[todayKey]
      return { ...h, done: nextDone, skipped: nextSkip }
    }))
    notify('Recovery day toggled — streak stays protected')
  }

  const logMood = (mood) => {
    const rest = moodLogs.filter(m => m.date !== todayKey)
    update('moodLogs', [{ id: uid('mood'), date: todayKey, mood }, ...rest])
    notify(`Logged today's mood: ${mood}`)
  }

  const daysWindow = view === 'Month' ? 28 : 7
  const recentKeys = useMemo(
    () => Array.from({ length: daysWindow }, (_, i) => addDays(todayKey, -(daysWindow - 1 - i))),
    [todayKey, daysWindow],
  )

  return (
    <Page
      title="Habits & trackers"
      subtitle="Sustainable consistency scores, recovery skips, mood correlations, and daily counters."
      actions={
        <SegmentedTabs
          ariaLabel="Habit matrix timeframe"
          value={view}
          onChange={setView}
          options={['Week', 'Month']}
        />
      }
    >
      <div className="two-column">
        <section className="stack-md">
          <div className="card stack-sm">
            <div className="inline-form" style={{ marginBottom: 0 }}>
              <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && addHabit()} placeholder="New habit (e.g. Morning walk)" />
              <button type="button" className="btn primary" onClick={addHabit}>Add habit</button>
            </div>
            <div className="form-row">
              <input value={cue} onChange={e => setCue(e.target.value)} placeholder="Stacking cue (e.g. After morning coffee)" aria-label="Habit stacking cue" />
              <select value={category} onChange={e => setCategory(e.target.value)} aria-label="Habit category">
                <option>Wellness</option><option>Health</option><option>Focus</option><option>Learning</option>
              </select>
            </div>
            <div className="weekday-buttons" role="group" aria-label="Planned weekdays">
              {WEEKDAYS.map(d => (
                <button
                  key={d}
                  type="button"
                  className={planned.includes(d) ? 'active' : ''}
                  onClick={() => setPlanned(v => (v.includes(d) ? v.filter(x => x !== d) : [...v, d]))}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {habits.length ? (
            <div className="stack-md">
              {habits.map(h => {
                const metrics = calculateHabitMetrics(h, new Date(), daysWindow)
                const corr = calculateHabitMoodCorrelation(h, moodLogs)
                return (
                  <CollapsibleItem key={h.id} deleting={deletingIds.has(h.id)}>
                    <article className="card stack-sm">
                      <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
                        <div className="row-wrap">
                          <AnimatedCheck
                            checked={metrics.doneToday}
                            ariaLabel={`Toggle "${h.title}" for today`}
                            onToggle={() => toggleDay(h.id, todayKey)}
                          />
                          <div>
                            <b>{h.title}</b>
                            <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                              {h.category || 'Wellness'}{h.cue ? ` · Cue: ${h.cue}` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="row-wrap">
                          <span className="badge accent"><Zap size={12} aria-hidden="true" /> {metrics.streak}d</span>
                          <span className="badge success">{metrics.consistencyScore}% consistency</span>
                          <button type="button" className="btn sm soft" onClick={() => skipGently(h.id)}>
                            {metrics.skippedToday ? 'Skipped today' : 'Gentle skip'}
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            aria-label={`Delete habit "${h.title}"`}
                            onClick={() => triggerDelete(h.id, () => update('habits', habits.filter(x => x.id !== h.id)))}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="heatmap-grid" role="group" aria-label={`${h.title} history`}>
                        {recentKeys.map(k => (
                          <button
                            key={k}
                            type="button"
                            title={`${k}: ${h.done?.[k] ? 'Done' : h.skipped?.[k] ? 'Recovery skip' : 'Open'}`}
                            aria-label={`${h.title} on ${k}`}
                            className={`heatmap-cell ${h.done?.[k] ? 'done' : h.skipped?.[k] ? 'skipped' : ''}`}
                            onClick={() => toggleDay(h.id, k)}
                          />
                        ))}
                      </div>

                      {corr && (
                        <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                          Mood correlation: avg {corr.avgWith}/5 on completed days vs {corr.avgWithout}/5 otherwise.
                        </div>
                      )}
                    </article>
                  </CollapsibleItem>
                )
              })}
            </div>
          ) : (
            <EmptyState icon={Activity} title="No habits yet" text="Add a daily or weekday habit above to build sustainable momentum." />
          )}

          <div className="card stack-sm">
            <h3>Today&apos;s mood &amp; energy</h3>
            <div className="row-wrap">
              {['Heavy', 'Low', 'Okay', 'Good', 'Great'].map(m => (
                <button
                  key={m}
                  type="button"
                  className={`soft-chip ${todayMood === m ? 'active' : ''}`}
                  onClick={() => logMood(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </section>

        <aside className="card stack-md">
          <h3>Daily counters</h3>
          {(store.counters || []).map(c => (
            <div className="stack-sm" key={c.id} style={{ borderBottom: '1px solid var(--color-border)', paddingBottom: 12 }}>
              <div className="row-between">
                <b>{c.title}</b>
                <span>{c.value.toLocaleString()} / {c.goal?.toLocaleString()}</span>
              </div>
              <ProgressBar value={c.goal ? (c.value / c.goal) * 100 : 0} />
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn sm soft"
                  onClick={() => update('counters', store.counters.map(x => (x.id === c.id ? { ...x, value: Math.max(0, x.value - (x.step || 1)) } : x)))}
                >
                  -{c.step || 1}
                </button>
                <button
                  type="button"
                  className="btn sm accent"
                  onClick={() => update('counters', store.counters.map(x => (x.id === c.id ? { ...x, value: x.value + (x.step || 1) } : x)))}
                >
                  +{c.step || 1}
                </button>
              </div>
            </div>
          ))}
          <div className="stack-sm">
            <input value={newCounterTitle} onChange={e => setNewCounterTitle(e.target.value)} placeholder="New counter (e.g. Pages read)" />
            <div className="inline-form" style={{ marginBottom: 0 }}>
              <input type="number" value={newCounterGoal} onChange={e => setNewCounterGoal(e.target.value)} placeholder="Goal" aria-label="Counter goal" />
              <button
                type="button"
                className="btn sm soft"
                onClick={() => {
                  if (!newCounterTitle.trim()) return
                  update('counters', [...(store.counters || []), { id: uid('cnt'), title: newCounterTitle.trim(), value: 0, goal: Number(newCounterGoal || 10), step: 1 }])
                  setNewCounterTitle('')
                }}
              >
                Add
              </button>
            </div>
          </div>
        </aside>
      </div>
    </Page>
  )
}

/* -------------------------------------------------------------------------- */
/* 7. CARE — Weekday Routines, Templates & Product Expiration Inventory       */
/* -------------------------------------------------------------------------- */
export function Care() {
  const { store, update, notify } = usePlannerStore()
  const todayKey = toDateKey()

  const [tab, setTab] = useState('Routine')
  const [selectedWeekday, setSelectedWeekday] = useState('Thu')
  const [step, setStep] = useState('')
  const [productName, setProductName] = useState('')
  const [category, setCategory] = useState('Cleansers')
  const [expiresAt, setExpiresAt] = useState('')

  const dayKey = `${todayKey}::${selectedWeekday}`
  const legacyToday = store.care?.[todayKey]
  const currentCare = store.care?.[dayKey] || (selectedWeekday === 'Thu' && legacyToday ? legacyToday : { Morning: [], Evening: [], Hair: [] })

  const addStep = (group) => {
    if (!step.trim()) return
    update('care', {
      ...(store.care || {}),
      [dayKey]: {
        ...currentCare,
        [group]: [...(currentCare[group] || []), { id: uid('step'), title: step.trim(), done: false }],
      },
    })
    setStep('')
  }

  const toggleStep = (group, id) => {
    update('care', {
      ...(store.care || {}),
      [dayKey]: {
        ...currentCare,
        [group]: (currentCare[group] || []).map(s => (s.id === id ? { ...s, done: !s.done } : s)),
      },
    })
  }

  const applyTemplate = (template) => {
    const presets = {
      'Minimal Skin': {
        Morning: [{ id: uid('step'), title: 'Water rinse or gentle cleanser', done: false }, { id: uid('step'), title: 'SPF 50', done: false }],
        Evening: [{ id: uid('step'), title: 'Gentle cleanser', done: false }, { id: uid('step'), title: 'Barrier moisturizer', done: false }],
      },
      'Hair Wash Day': {
        Hair: [{ id: uid('step'), title: 'Scalp pre-wash oil', done: false }, { id: uid('step'), title: 'Shampoo + deep mask', done: false }, { id: uid('step'), title: 'Leave-in heat protectant', done: false }],
      },
    }
    const patch = presets[template]
    if (!patch) return
    update('care', {
      ...(store.care || {}),
      [dayKey]: { ...currentCare, ...patch },
    })
    notify(`Applied ${template} template for ${selectedWeekday}`)
  }

  const addProduct = () => {
    if (!productName.trim()) return
    update('careProducts', [
      ...(store.careProducts || []),
      { id: uid('care-prod'), name: productName.trim(), category, needToBuy: false, expiresAt },
    ])
    setProductName('')
    setExpiresAt('')
    notify('Product saved')
  }

  const sendToGroceries = (prod) => {
    update('groceries', [
      ...(store.groceries || []),
      { id: uid('groc'), title: prod.name, done: false, date: todayKey, kind: 'list', quantity: '1', category: 'Care & Health', estimatedCost: 0, list: 'Care restock' },
    ])
    notify(`Added "${prod.name}" to Groceries`)
  }

  return (
    <Page
      title="Care"
      subtitle="Weekday skin & hair routines, templates, and product expiration tracking."
      actions={
        <SegmentedTabs
          ariaLabel="Care section view"
          value={tab}
          onChange={setTab}
          options={['Routine', 'Products']}
        />
      }
    >
      <div className="week-strip" style={{ marginBottom: 'var(--space-3)' }}>
        {WEEKDAYS.map(d => (
          <button key={d} type="button" className={selectedWeekday === d ? 'active' : ''} onClick={() => setSelectedWeekday(d)}>
            <b>{d}</b>
          </button>
        ))}
      </div>

      <TransitionPanel transitionKey={`${tab}-${selectedWeekday}`}>
        {tab === 'Routine' ? (
          <div className="stack-md">
            <div className="card stack-sm">
              <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <div className="row-wrap">
                  <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>Templates:</span>
                  <button type="button" className="btn sm soft" onClick={() => applyTemplate('Minimal Skin')}>Minimal Skin</button>
                  <button type="button" className="btn sm soft" onClick={() => applyTemplate('Hair Wash Day')}>Hair Wash Day</button>
                </div>
              </div>
              <div className="row-wrap">
                <input value={step} onChange={e => setStep(e.target.value)} placeholder={`Add care step for ${selectedWeekday}`} style={{ flex: 1, minWidth: 220 }} />
                <button type="button" className="btn primary" onClick={() => addStep('Morning')}>+ Morning</button>
                <button type="button" className="btn soft" onClick={() => addStep('Evening')}>+ Evening</button>
                <button type="button" className="btn soft" onClick={() => addStep('Hair')}>+ Hair</button>
              </div>
            </div>

            <div className="three-column">
              {['Morning', 'Evening', 'Hair'].map(group => {
                const steps = currentCare[group] || []
                return (
                  <section className="card stack-sm" key={group}>
                    <div className="row-between">
                      <h3>{group}</h3>
                      <span className="badge">{steps.filter(s => s.done).length}/{steps.length}</span>
                    </div>
                    {steps.length ? (
                      steps.map(s => (
                        <TaskLine
                          key={s.id}
                          task={s}
                          onToggle={() => toggleStep(group, s.id)}
                          onDelete={() => update('care', {
                            ...(store.care || {}),
                            [dayKey]: { ...currentCare, [group]: steps.filter(x => x.id !== s.id) },
                          })}
                        />
                      ))
                    ) : (
                      <p className="muted">No steps for {selectedWeekday}.</p>
                    )}
                  </section>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="two-column">
            <section className="card stack-md">
              <h3>Add care product</h3>
              <label>Product name<input value={productName} onChange={e => setProductName(e.target.value)} placeholder="e.g. Vitamin C serum" /></label>
              <label>Category
                <select value={category} onChange={e => setCategory(e.target.value)}>
                  <option>Cleansers</option><option>Serum</option><option>Moisturiser</option><option>SPF</option><option>Hair</option>
                </select>
              </label>
              <label>Expiration / PAO date<input type="date" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} /></label>
              <button type="button" className="btn primary" onClick={addProduct}>Add product</button>
            </section>

            <section className="card stack-sm">
              <h3>Product shelf ({(store.careProducts || []).length})</h3>
              {(store.careProducts || []).length ? (
                (store.careProducts || []).map(p => {
                  const daysLeft = p.expiresAt ? daysBetween(todayKey, p.expiresAt) : null
                  return (
                    <div className="list-row" key={p.id}>
                      <span>
                        <b>{p.name}</b>
                        <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                          {p.category}{p.expiresAt ? ` · Exp ${p.expiresAt}` : ''}
                        </div>
                      </span>
                      {daysLeft !== null && daysLeft <= 30 && <span className="badge warn">Exp {daysLeft}d</span>}
                      <button
                        type="button"
                        className="btn sm soft"
                        onClick={() => update('careProducts', store.careProducts.map(x => (x.id === p.id ? { ...x, needToBuy: !x.needToBuy } : x)))}
                      >
                        {p.needToBuy ? 'Need to buy' : 'In stock'}
                      </button>
                      {p.needToBuy && (
                        <button type="button" className="btn sm accent" onClick={() => sendToGroceries(p)}>+ Groceries</button>
                      )}
                    </div>
                  )
                })
              ) : (
                <EmptyState icon={Heart} title="No products tracked" text="Track open skincare and haircare items along with expiration dates." />
              )}
            </section>
          </div>
        )}
      </TransitionPanel>
    </Page>
  )
}

/* -------------------------------------------------------------------------- */
/* 8. SUPPLEMENTS — Inventory Forecasting & Schedule Log                      */
/* -------------------------------------------------------------------------- */
export function Supplements() {
  const { store, update, notify } = usePlannerStore()
  const todayKey = toDateKey()

  const [name, setName] = useState('')
  const [dose, setDose] = useState('1')
  const [frequency, setFrequency] = useState('Every day')
  const [timeOfDay, setTimeOfDay] = useState('Morning')
  const [stock, setStock] = useState('30')
  const [warning, setWarning] = useState('7')
  const [refillModal, setRefillModal] = useState(null)
  const [refillQty, setRefillQty] = useState('30')

  const add = () => {
    if (!name.trim()) return
    update('supplements', [
      ...(store.supplements || []),
      {
        id: uid('supp'),
        title: name.trim(),
        dose,
        frequency,
        timeOfDay,
        stock: Number(stock || 0),
        warningDays: Number(warning || 7),
        done: false,
        log: [],
      },
    ])
    setName('')
    notify('Supplement added to log')
  }

  const markTaken = (s) => {
    const nextDone = !s.done
    const doseNum = Math.max(0.5, parseFloat(String(s.dose || '1')) || 1)
    update('supplements', (store.supplements || []).map(x => (
      x.id === s.id
        ? {
            ...x,
            done: nextDone,
            stock: nextDone ? Math.max(0, x.stock - doseNum) : x.stock + doseNum,
            log: nextDone ? [todayKey, ...(x.log || [])] : (x.log || []).slice(1),
          }
        : x
    )))
  }

  const submitRefill = (e) => {
    e.preventDefault()
    if (!refillModal) return
    const qty = Math.max(1, Number(refillQty || 30))
    update('supplements', (store.supplements || []).map(s => (s.id === refillModal.id ? { ...s, stock: s.stock + qty } : s)))
    notify(`Added ${qty} units to ${refillModal.title}`)
    setRefillModal(null)
  }

  const addRefillToGroceries = (s) => {
    update('groceries', [
      ...(store.groceries || []),
      { id: uid('groc'), title: `${s.title} refill`, done: false, date: todayKey, kind: 'list', quantity: '1', category: 'Care & Health', estimatedCost: 0, list: 'Supplements' },
    ])
    notify(`Added ${s.title} refill to Groceries`)
  }

  return (
    <Page
      title="Supplements"
      subtitle="Personal schedule and stock forecast log (organizational data only — not medical advice)."
    >
      <div className="two-column">
        <section className="stack-md">
          {['Morning', 'Afternoon', 'Evening'].map(slot => {
            const list = (store.supplements || []).filter(s => s.timeOfDay === slot)
            return (
              <div className="card stack-sm" key={slot}>
                <div className="row-between">
                  <h3>{slot}</h3>
                  <span className="badge">{list.filter(s => s.done).length}/{list.length}</span>
                </div>
                {list.length ? (
                  list.map(s => {
                    const f = forecastSupplement(s)
                    return (
                      <div className="list-row" key={s.id}>
                        <AnimatedCheck
                          checked={Boolean(s.done)}
                          ariaLabel={`Mark ${s.title} taken`}
                          onToggle={() => markTaken(s)}
                        />
                        <span>
                          <b>{s.title}</b>
                          <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                            {s.dose} unit(s) · {s.frequency} · {s.stock} left (~{f.daysRemaining}d until {f.runOutDate})
                          </div>
                        </span>
                        {f.status !== 'ok' && <span className="badge warn">{f.status === 'empty' ? 'Out' : 'Running low'}</span>}
                        <button type="button" className="btn sm soft" onClick={() => { setRefillModal(s); setRefillQty('30') }}>
                          <RefreshCw size={12} aria-hidden="true" /> Refill
                        </button>
                        {f.status !== 'ok' && (
                          <button type="button" className="btn sm accent" onClick={() => addRefillToGroceries(s)}>+ Buy</button>
                        )}
                      </div>
                    )
                  })
                ) : (
                  <p className="muted" style={{ margin: 0 }}>No {slot.toLowerCase()} entries.</p>
                )}
              </div>
            )
          })}
          {!(store.supplements || []).length && (
            <EmptyState icon={Shield} title="No supplements tracked" text="Add your daily vitamins or supplements on the right." />
          )}
        </section>

        <aside className="card stack-sm">
          <h3>Add supplement</h3>
          <label>Name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Omega-3" /></label>
          <div className="form-row">
            <label>Dose (units)<input value={dose} onChange={e => setDose(e.target.value)} /></label>
            <label>Time of day
              <select value={timeOfDay} onChange={e => setTimeOfDay(e.target.value)}>
                <option>Morning</option><option>Afternoon</option><option>Evening</option>
              </select>
            </label>
          </div>
          <label>Frequency
            <select value={frequency} onChange={e => setFrequency(e.target.value)}>
              <option>Every day</option><option>Every other day</option><option>Weekly</option>
            </select>
          </label>
          <div className="form-row">
            <label>Current stock<input type="number" value={stock} onChange={e => setStock(e.target.value)} /></label>
            <label>Low alert (days)<input type="number" value={warning} onChange={e => setWarning(e.target.value)} /></label>
          </div>
          <button type="button" className="btn primary" onClick={add}>
            <Plus size={15} aria-hidden="true" /> Add supplement
          </button>
        </aside>
      </div>

      {refillModal && (
        <Modal title={`Refill ${refillModal.title}`} onClose={() => setRefillModal(null)}>
          <form className="stack-md" onSubmit={submitRefill}>
            <label>
              Units to add to stock (currently {refillModal.stock})
              <input type="number" min="1" autoFocus value={refillQty} onChange={e => setRefillQty(e.target.value)} />
            </label>
            <div className="dialog-actions">
              <button type="button" className="btn ghost" onClick={() => setRefillModal(null)}>Cancel</button>
              <button type="submit" className="btn primary">Add stock</button>
            </div>
          </form>
        </Modal>
      )}
    </Page>
  )
}

/* -------------------------------------------------------------------------- */
/* 9. FITNESS — Planned vs Completed, Templates, PRs & Volume Analytics       */
/* -------------------------------------------------------------------------- */
export function Fitness() {
  const { store, update, notify } = usePlannerStore()
  const todayKey = toDateKey()

  const [mode, setMode] = useState('Log')
  const [type, setType] = useState('Fitness & strength')
  const [title, setTitle] = useState('')
  const [minutes, setMinutes] = useState('40')
  const [recovery, setRecovery] = useState('Solid')
  const [prs, setPrs] = useState('')
  const [note, setNote] = useState('')
  const { deletingIds: deletingWorkouts, triggerDelete: triggerDeleteWorkout } = useAnimatedDelete()

  const workouts = store.workouts || []
  const completed = workouts.filter(w => w.status === 'done')
  const planned = workouts.filter(w => w.status === 'planned')
  const totalMinutes = completed.reduce((s, w) => s + Number(w.minutes || 0), 0)

  const save = () => {
    if (!minutes || Number(minutes) <= 0) return
    update('workouts', [
      {
        id: uid('workout'),
        title: title.trim() || type,
        type,
        status: mode === 'Plan' ? 'planned' : 'done',
        minutes: Number(minutes),
        recovery: mode === 'Log' ? recovery : '',
        prs: mode === 'Log' ? prs.trim() : '',
        note: note.trim(),
        date: todayKey,
      },
      ...workouts,
    ])
    setTitle('')
    setPrs('')
    setNote('')
    notify(mode === 'Plan' ? 'Workout planned' : 'Workout logged')
  }

  const completePlanned = (w) => {
    update('workouts', workouts.map(x => (x.id === w.id ? { ...x, status: 'done', date: todayKey, recovery: 'Solid' } : x)))
    notify(`Completed "${w.title}"`)
  }

  const applyWorkoutTemplate = (tpl) => {
    setTitle(tpl.title)
    setType(tpl.type)
    setMinutes(String(tpl.minutes))
  }

  const byModality = useMemo(() => {
    const map = {}
    for (const w of completed) {
      map[w.type] = (map[w.type] || 0) + Number(w.minutes || 0)
    }
    return Object.entries(map)
  }, [completed])

  return (
    <Page
      title="Fitness"
      subtitle="Distinct planned sessions, completed workout journal, templates, and personal records."
      actions={
        <SegmentedTabs
          ariaLabel="Fitness mode"
          value={mode}
          onChange={setMode}
          options={['Log', 'Plan']}
        />
      }
    >
      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Completed workouts</span>
          <strong>{completed.length}</strong>
          <small>{totalMinutes} active minutes</small>
        </div>
        <div className="kpi-card">
          <span>Planned queue</span>
          <strong>{planned.length}</strong>
          <small>Ready to execute</small>
        </div>
        <div className="kpi-card">
          <span>Personal records</span>
          <strong>{completed.filter(w => w.prs).length}</strong>
          <small>Logged milestones</small>
        </div>
      </div>

      <div className="three-column">
        <section className="card stack-sm">
          <h3>{mode === 'Log' ? 'Log completed workout' : 'Plan future workout'}</h3>
          <div className="row-wrap">
            {[
              { title: 'Upper Body Strength', type: 'Fitness & strength', minutes: 45 },
              { title: 'Zone 2 Run', type: 'Running', minutes: 35 },
              { title: 'Mobility Flow', type: 'Yoga & stretching', minutes: 20 },
            ].map(tpl => (
              <button key={tpl.title} type="button" className="soft-chip" onClick={() => applyWorkoutTemplate(tpl)}>
                <Star size={12} aria-hidden="true" /> {tpl.title}
              </button>
            ))}
          </div>
          <label>Title<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Workout title" /></label>
          <label>Modality
            <select value={type} onChange={e => setType(e.target.value)}>
              <option>Fitness &amp; strength</option><option>Yoga &amp; stretching</option><option>Walks &amp; cardio</option><option>Running</option>
            </select>
          </label>
          <div className="form-row">
            <label>Minutes<input type="number" min="1" value={minutes} onChange={e => setMinutes(e.target.value)} /></label>
            {mode === 'Log' && (
              <label>Recovery feel
                <select value={recovery} onChange={e => setRecovery(e.target.value)}>
                  <option>Energized</option><option>Solid</option><option>Sore</option><option>Fatigued</option>
                </select>
              </label>
            )}
          </div>
          {mode === 'Log' && <label>Personal record (optional)<input value={prs} onChange={e => setPrs(e.target.value)} placeholder="e.g. 5K in 24:10" /></label>}
          <label>Notes<input value={note} onChange={e => setNote(e.target.value)} placeholder="How did it feel?" /></label>
          <button type="button" className="btn primary" onClick={save}>{mode === 'Log' ? 'Log workout' : 'Schedule workout'}</button>
        </section>

        <section className="card stack-sm">
          <h3>Planned workouts</h3>
          {planned.length ? (
            planned.map(w => (
              <div className="list-row" key={w.id}>
                <span>
                  <b>{w.title}</b>
                  <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>{w.type} · {w.minutes}m</div>
                </span>
                <button type="button" className="btn sm accent" onClick={() => completePlanned(w)}>Complete</button>
              </div>
            ))
          ) : (
            <p className="muted">No workouts queued. Switch to &quot;Plan&quot; to schedule one.</p>
          )}
          <h3 style={{ paddingTop: 8 }}>Modality breakdown</h3>
          {byModality.length ? (
            byModality.map(([k, mins]) => (
              <div className="stack-sm" key={k}>
                <div className="row-between" style={{ fontSize: 'var(--font-size-xs)' }}>
                  <span>{k}</span><b>{mins}m</b>
                </div>
                <ProgressBar value={(mins / Math.max(1, totalMinutes)) * 100} />
              </div>
            ))
          ) : (
            <p className="muted">Log workouts to see distribution.</p>
          )}
        </section>

        <section className="card stack-sm">
          <h3>Completed history &amp; PRs</h3>
          {completed.length ? (
            completed.map(w => (
              <CollapsibleItem key={w.id} deleting={deletingWorkouts.has(w.id)}>
                <div className="list-row">
                  <span>
                    <b>{w.title}</b>
                    <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                      {w.date} · {w.minutes}m · {w.recovery || 'Done'}{w.prs ? ` · PR: ${w.prs}` : ''}
                    </div>
                  </span>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Delete workout ${w.title}`}
                    onClick={() => triggerDeleteWorkout(w.id, () => update('workouts', workouts.filter(x => x.id !== w.id)))}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </CollapsibleItem>
            ))
          ) : (
            <EmptyState icon={TrendingUp} title="No workouts logged" text="Log your first workout session to track volume and personal records." />
          )}
        </section>
      </div>
    </Page>
  )
}
