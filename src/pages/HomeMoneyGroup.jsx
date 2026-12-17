import { useMemo, useState } from 'react'
import { DollarSign, ShoppingBag, ShoppingCart, Star, Trash2, TrendingUp } from '../components/FeatherIcon.jsx'
import { AnimatedCheck, CollapsibleItem, EmptyState, Page, ProgressBar, SegmentedTabs, TaskLine, TransitionPanel, useAnimatedDelete } from '../components/UI.jsx'
import { uid, usePlannerStore } from '../context/StoreContext.jsx'
import { computeFinanceSummary, computeGoalProgress } from '../utils/analytics.js'
import { formatCurrency, getCurrencyInfo } from '../utils/currency.js'
import { toDateKey } from '../utils/dates.js'

const GROCERY_CATS = ['Produce', 'Dairy & Cold', 'Bakery', 'Pantry', 'Care & Health', 'Household']
const EXPENSE_CATS = ['Groceries', 'Housing', 'Transport', 'Bills & subscriptions', 'Eating out & fun', 'Health', 'Clothes', 'Other']
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/* -------------------------------------------------------------------------- */
/* 10. GROCERIES & MEALS — Meal Planner, Pantry Sync & Budget Checkout        */
/* -------------------------------------------------------------------------- */
export function Groceries() {
  const { store, update, notify } = usePlannerStore()
  const todayKey = toDateKey()

  const [tab, setTab] = useState('Groceries')
  const [name, setName] = useState('')
  const [qty, setQty] = useState('1')
  const [category, setCategory] = useState('Produce')
  const [estCost, setEstCost] = useState('')
  const [mealDay, setMealDay] = useState('Thu')
  const [mealSlot, setMealSlot] = useState('Dinner')
  const [ingredients, setIngredients] = useState('')
  const [servings, setServings] = useState('2')
  const [pantryName, setPantryName] = useState('')
  const [pantryQty, setPantryQty] = useState('')
  const { deletingIds: deletingMeals, triggerDelete: triggerDeleteMeal } = useAnimatedDelete()

  const items = (store.groceries || []).filter(g => g.kind === 'list')
  const meals = (store.groceries || []).filter(g => g.kind === 'meal')
  const pantry = store.pantry || []
  const shoppingDays = store.shoppingDays || []
  const currency = store.profile?.currency || 'USD'
  const currencySymbol = getCurrencyInfo(currency).symbol

  const estimatedTotal = items.filter(i => !i.done).reduce((s, i) => s + Number(i.estimatedCost || 0), 0)
  const checkedItems = items.filter(i => i.done)

  const add = () => {
    if (!name.trim()) return
    if (tab === 'Groceries') {
      update('groceries', [
        ...(store.groceries || []),
        {
          id: uid('groc'),
          title: name.trim(),
          done: false,
          date: todayKey,
          kind: 'list',
          quantity: qty || '1',
          category,
          estimatedCost: Number(estCost || 0),
          list: 'Groceries',
        },
      ])
      setName('')
      setEstCost('')
      notify('Grocery item added')
    } else if (tab === 'Meals this week') {
      update('groceries', [
        ...(store.groceries || []),
        {
          id: uid('meal'),
          title: name.trim(),
          done: false,
          date: todayKey,
          kind: 'meal',
          mealDay,
          mealSlot,
          ingredients: ingredients.split('\n').map(s => s.trim()).filter(Boolean),
          servings: Number(servings || 2),
        },
      ])
      setName('')
      setIngredients('')
      notify('Meal added to weekly plan')
    }
  }

  const transferMissingIngredients = () => {
    const existingList = new Set(items.map(i => i.title.toLowerCase()))
    const pantryStock = new Set(pantry.filter(p => p.status === 'In stock').map(p => p.name.toLowerCase()))
    const missing = []
    for (const m of meals) {
      for (const ing of m.ingredients || []) {
        const clean = ing.split('—')[0].trim().toLowerCase()
        if (!existingList.has(ing.toLowerCase()) && !pantryStock.has(clean) && !missing.includes(ing)) {
          missing.push(ing)
        }
      }
    }
    if (!missing.length) {
      notify('All meal ingredients are already in Pantry or Groceries')
      return
    }
    update('groceries', [
      ...(store.groceries || []),
      ...missing.map(title => ({
        id: uid('groc'),
        title,
        done: false,
        date: todayKey,
        kind: 'list',
        quantity: '1',
        category: 'Produce',
        estimatedCost: 0,
        list: 'Meal plan',
      })),
    ])
    notify(`Added ${missing.length} missing ingredient(s) to Groceries`)
  }

  const logCheckoutToMoney = () => {
    if (!checkedItems.length) return
    const total = checkedItems.reduce((s, i) => s + Number(i.estimatedCost || 0), 0)
    if (total > 0) {
      update('expenses', [
        {
          id: uid('exp'),
          amount: total,
          title: `Groceries (${checkedItems.length} items)`,
          category: 'Groceries',
          date: todayKey,
          person: 'Shared',
        },
        ...(store.expenses || []),
      ])
    }
    update('groceries', (store.groceries || []).filter(g => !(g.kind === 'list' && g.done)))
    notify(total > 0 ? `Logged ${formatCurrency(total, currency)} to Money & cleared checked items` : 'Cleared checked items')
  }

  const addPantryItem = () => {
    if (!pantryName.trim()) return
    update('pantry', [...pantry, { id: uid('pan'), name: pantryName.trim(), status: 'In stock', quantity: pantryQty || '1' }])
    setPantryName('')
    setPantryQty('')
    notify('Added to Pantry')
  }

  return (
    <Page
      title="Groceries & meals"
      subtitle="Smart shopping list, weekly meal planner, pantry inventory, and Money budget sync."
      actions={
        <SegmentedTabs
          ariaLabel="Groceries view"
          value={tab}
          onChange={setTab}
          options={['Groceries', 'Meals this week', 'Pantry']}
        />
      }
    >
      <div className="two-column">
        <section className="card stack-md">
          <TransitionPanel transitionKey={tab}>
            {tab === 'Groceries' && (
              <div className="stack-md">
                <div className="stack-sm">
                  <div className="inline-form" style={{ marginBottom: 0 }}>
                    <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="Add grocery item" />
                    <button type="button" className="btn primary" onClick={add}>Add</button>
                  </div>
                  <div className="three-column">
                    <input value={qty} onChange={e => setQty(e.target.value)} placeholder="Qty" aria-label="Quantity" />
                    <select value={category} onChange={e => setCategory(e.target.value)} aria-label="Grocery category">
                      {GROCERY_CATS.map(c => <option key={c}>{c}</option>)}
                    </select>
                    <input type="number" step="0.5" value={estCost} onChange={e => setEstCost(e.target.value)} placeholder={`Est. (${currencySymbol})`} aria-label="Estimated cost" />
                  </div>
                </div>

                {items.length ? (
                  <div className="task-list">
                    {items.map(g => (
                      <TaskLine
                        key={g.id}
                        task={{ ...g, title: `${g.title}${g.quantity ? ` (${g.quantity})` : ''}` }}
                        extraMeta={[g.category, g.estimatedCost ? formatCurrency(g.estimatedCost, currency) : ''].filter(Boolean).join(' · ')}
                        onToggle={() => update('groceries', store.groceries.map(x => (x.id === g.id ? { ...x, done: !x.done } : x)))}
                        onDelete={() => update('groceries', store.groceries.filter(x => x.id !== g.id))}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyState icon={ShoppingCart} title="Shopping list is empty" text="Add items manually or generate them from your weekly meal plan." />
                )}

                {checkedItems.length > 0 && (
                  <div className="alert-banner">
                    <span><b>{checkedItems.length}</b> item(s) checked off</span>
                    <button type="button" className="btn sm accent" onClick={logCheckoutToMoney}>
                      Clear &amp; log to Money
                    </button>
                  </div>
                )}
              </div>
            )}

            {tab === 'Meals this week' && (
              <div className="stack-md">
                <div className="stack-sm">
                  <label>Dish name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Mediterranean Chickpea Bowl" /></label>
                  <div className="three-column">
                    <label>Day
                      <select value={mealDay} onChange={e => setMealDay(e.target.value)}>
                        {WEEKDAYS.map(d => <option key={d}>{d}</option>)}
                      </select>
                    </label>
                    <label>Slot
                      <select value={mealSlot} onChange={e => setMealSlot(e.target.value)}>
                        <option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Snack</option>
                      </select>
                    </label>
                    <label>Servings
                      <input type="number" min="1" value={servings} onChange={e => setServings(e.target.value)} />
                    </label>
                  </div>
                  <label>Ingredients (one per line)
                    <textarea value={ingredients} onChange={e => setIngredients(e.target.value)} placeholder={'Chickpeas — 2 cans\nCucumber — 1'} style={{ minHeight: 96 }} />
                  </label>
                  <div className="row-wrap">
                    <button type="button" className="btn primary" onClick={add}>Add meal</button>
                    <button type="button" className="btn soft" onClick={transferMissingIngredients}>
                      <Star size={14} aria-hidden="true" /> Sync missing ingredients to Groceries
                    </button>
                  </div>
                </div>

                {meals.length ? (
                  <div className="stack-sm">
                    {meals.map(m => (
                      <CollapsibleItem key={m.id} deleting={deletingMeals.has(m.id)}>
                        <div className="card raised stack-sm">
                          <div className="row-between">
                            <b>{m.title}</b>
                            <div className="row-wrap">
                              <span className="badge accent">{m.mealDay || 'Thu'} · {m.mealSlot}</span>
                              <button
                                type="button"
                                className="icon-btn danger"
                                aria-label={`Delete meal ${m.title}`}
                                onClick={() => triggerDeleteMeal(m.id, () => update('groceries', store.groceries.filter(x => x.id !== m.id)))}
                              >
                                <Trash2 size={15} aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                          <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                            {m.servings} servings · {(m.ingredients || []).join(', ') || 'No ingredients listed'}
                          </div>
                        </div>
                      </CollapsibleItem>
                    ))}
                  </div>
                ) : (
                  <EmptyState icon={ShoppingBag} title="No meals planned yet" text="Plan dishes by day and sync missing ingredients against your pantry." />
                )}
              </div>
            )}

            {tab === 'Pantry' && (
              <div className="stack-md">
                <div className="three-column">
                  <input value={pantryName} onChange={e => setPantryName(e.target.value)} placeholder="Pantry staple (e.g. Olive oil)" />
                  <input value={pantryQty} onChange={e => setPantryQty(e.target.value)} placeholder="Quantity" />
                  <button type="button" className="btn primary" onClick={addPantryItem}>Add staple</button>
                </div>
                {pantry.length ? (
                  <div>
                    {pantry.map(p => (
                      <div className="list-row" key={p.id}>
                        <span><b>{p.name}</b> <span className="muted">({p.quantity})</span></span>
                        <select
                          aria-label={`Stock status for ${p.name}`}
                          style={{ width: 'auto' }}
                          value={p.status}
                          onChange={e => update('pantry', pantry.map(x => (x.id === p.id ? { ...x, status: e.target.value } : x)))}
                        >
                          <option>In stock</option><option>Low</option><option>Out</option>
                        </select>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted">No pantry items logged yet.</p>
                )}
              </div>
            )}
          </TransitionPanel>
        </section>

        <aside className="stack-md">
          <div className="card compact stack-sm">
            <h3>Shopping summary</h3>
            <div className="list-row"><span>Items remaining</span><b>{items.filter(i => !i.done).length}</b></div>
            <div className="list-row"><span>Estimated basket</span><b>{formatCurrency(estimatedTotal, currency)}</b></div>
            <div className="list-row"><span>Planned meals</span><b>{meals.length}</b></div>
          </div>

          <div className="card stack-sm">
            <h3>Preferred shopping days</h3>
            <div className="weekday-buttons">
              {WEEKDAYS.map(d => (
                <button
                  key={d}
                  type="button"
                  className={shoppingDays.includes(d) ? 'active' : ''}
                  onClick={() => update('shoppingDays', shoppingDays.includes(d) ? shoppingDays.filter(x => x !== d) : [...shoppingDays, d])}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </Page>
  )
}

/* -------------------------------------------------------------------------- */
/* 11. MONEY — Budgets, Cashflow, Recurring Bills & Savings Goals             */
/* -------------------------------------------------------------------------- */
export function Money() {
  const { store, update, notify } = usePlannerStore()
  const todayKey = toDateKey()

  const [month, setMonth] = useState(todayKey.slice(0, 7))
  const [amount, setAmount] = useState('')
  const [what, setWhat] = useState('')
  const [category, setCategory] = useState('Groceries')
  const [person, setPerson] = useState('You')
  const [incomeAmount, setIncomeAmount] = useState('')
  const [incomeSource, setIncomeSource] = useState('')
  const [billTitle, setBillTitle] = useState('')
  const [billAmount, setBillAmount] = useState('')
  const [budgetCat, setBudgetCat] = useState('Groceries')
  const [budgetLimit, setBudgetLimit] = useState('')
  const [savTitle, setSavTitle] = useState('')
  const [savTarget, setSavTarget] = useState('')
  const { deletingIds: deletingExpenses, triggerDelete: triggerDeleteExpense } = useAnimatedDelete()

  const currency = store.profile?.currency || 'USD'
  const currencySymbol = getCurrencyInfo(currency).symbol
  const finance = useMemo(() => computeFinanceSummary(store, month), [store, month])
  const monthExpenses = (store.expenses || []).filter(e => !e.date || e.date.startsWith(month))
  const monthIncomes = (store.incomes || []).filter(i => !i.date || i.date.startsWith(month))

  const addExpense = () => {
    if (!amount || Number(amount) <= 0) return
    update('expenses', [
      { id: uid('exp'), amount: Number(amount), title: what.trim() || category, category, date: todayKey, person },
      ...(store.expenses || []),
    ])
    setAmount('')
    setWhat('')
    notify('Expense logged')
  }

  const addIncome = () => {
    if (!incomeAmount || Number(incomeAmount) <= 0) return
    update('incomes', [
      { id: uid('inc'), amount: Number(incomeAmount), source: incomeSource.trim() || 'Income', date: todayKey, person: 'You' },
      ...(store.incomes || []),
    ])
    setIncomeAmount('')
    setIncomeSource('')
    notify('Income logged')
  }

  const addBill = () => {
    if (!billTitle.trim()) return
    update('bills', [
      ...(store.bills || []),
      { id: uid('bill'), title: billTitle.trim(), amount: Number(billAmount || 0), frequency: 'Every month', firstPayment: todayKey, paid: false },
    ])
    setBillTitle('')
    setBillAmount('')
    notify('Recurring bill added')
  }

  const saveBudget = () => {
    if (!budgetLimit || Number(budgetLimit) <= 0) return
    update('budgets', { ...(store.budgets || {}), [budgetCat]: Number(budgetLimit) })
    setBudgetLimit('')
    notify(`Budget set for ${budgetCat}`)
  }

  const addSavingsGoal = () => {
    if (!savTitle.trim() || !savTarget) return
    update('savingsGoals', [
      ...(store.savingsGoals || []),
      { id: uid('sav'), title: savTitle.trim(), saved: 0, target: Number(savTarget) },
    ])
    setSavTitle('')
    setSavTarget('')
    notify('Savings goal created')
  }

  return (
    <Page
      title="Money"
      subtitle={`Local-first personal cashflow, category budgets, recurring bills, and savings targets (${currency}).`}
      actions={
        <input
          type="month"
          aria-label="Filter financial period"
          value={month}
          onChange={e => setMonth(e.target.value)}
          style={{ width: 'auto' }}
        />
      }
    >
      <TransitionPanel transitionKey={month}>
        <div className="kpi-grid">
          <div className="kpi-card">
            <span>Income ({month})</span>
            <strong>{formatCurrency(finance.totalIncome, currency)}</strong>
            <small>{monthIncomes.length} {monthIncomes.length === 1 ? 'entry' : 'entries'}</small>
          </div>
          <div className="kpi-card">
            <span>Spending ({month})</span>
            <strong>{formatCurrency(finance.totalSpending, currency)}</strong>
            <small>{monthExpenses.length} transactions</small>
          </div>
          <div className="kpi-card">
            <span>Net cashflow</span>
            <strong style={{ color: finance.netCashflow >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
              {formatCurrency(finance.netCashflow, currency, { signed: true })}
            </strong>
            <small>{finance.savingsRate}% savings rate</small>
          </div>
          <div className="kpi-card">
            <span>Unpaid bills</span>
            <strong>{formatCurrency(finance.unpaidBillsTotal, currency)}</strong>
            <small>{finance.unpaidBills.length} upcoming</small>
          </div>
        </div>

        <div className="money-grid">
          {/* Spending & Expenses */}
          <section className="card stack-md">
            <h2>Log expense</h2>
            <div className="form-row">
              <input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder={`Amount (${currencySymbol})`} aria-label="Expense amount" />
              <input value={what} onChange={e => setWhat(e.target.value)} placeholder="Description" aria-label="Expense description" />
            </div>
            <div className="form-row">
              <select value={category} onChange={e => setCategory(e.target.value)} aria-label="Expense category">
                {EXPENSE_CATS.map(c => <option key={c}>{c}</option>)}
              </select>
              <select value={person} onChange={e => setPerson(e.target.value)} aria-label="Person">
                <option>You</option><option>Shared</option><option>Partner</option>
              </select>
            </div>
            <button type="button" className="btn primary" onClick={addExpense}>Add expense</button>

            <div>
              {monthExpenses.length ? (
                monthExpenses.map(e => (
                  <CollapsibleItem key={e.id} deleting={deletingExpenses.has(e.id)}>
                    <div className="list-row">
                      <b>{formatCurrency(e.amount, currency)}</b>
                      <span>
                        {e.title}
                        <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>{e.category} · {e.person || 'You'} · {e.date}</div>
                      </span>
                      <button
                        type="button"
                        className="icon-btn danger"
                        aria-label={`Delete expense ${e.title}`}
                        onClick={() => triggerDeleteExpense(e.id, () => update('expenses', store.expenses.filter(x => x.id !== e.id)))}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </CollapsibleItem>
                ))
              ) : (
                <EmptyState icon={DollarSign} title="No expenses this month" text="Add an expense above to track spending against budgets." />
              )}
            </div>
          </section>

          {/* Category Budgets */}
          <section className="card stack-md">
            <h2>Monthly budgets</h2>
            <div className="three-column">
              <select value={budgetCat} onChange={e => setBudgetCat(e.target.value)} aria-label="Budget category">
                {EXPENSE_CATS.map(c => <option key={c}>{c}</option>)}
              </select>
              <input type="number" value={budgetLimit} onChange={e => setBudgetLimit(e.target.value)} placeholder={`Monthly cap (${currencySymbol})`} aria-label="Budget cap" />
              <button type="button" className="btn soft" onClick={saveBudget}>Set cap</button>
            </div>

            <div className="stack-sm">
              {finance.budgetStatuses.length ? (
                finance.budgetStatuses.map(b => (
                  <div className="stack-sm" key={b.category}>
                    <div className="row-between" style={{ fontSize: 'var(--font-size-sm)' }}>
                      <b>{b.category}</b>
                      <span>
                        {formatCurrency(b.spent, currency)} / {formatCurrency(b.limit, currency)} ({b.pct}%)
                      </span>
                    </div>
                    <ProgressBar
                      value={b.pct}
                      tone={b.status === 'over' ? 'danger' : b.status === 'near' ? 'warn' : 'success'}
                      label={`${b.category} budget`}
                    />
                  </div>
                ))
              ) : (
                <p className="muted">No category budgets configured yet.</p>
              )}
            </div>
          </section>

          {/* Recurring Bills & Subscriptions */}
          <section className="card stack-md">
            <h2>Bills &amp; subscriptions</h2>
            <div className="three-column">
              <input value={billTitle} onChange={e => setBillTitle(e.target.value)} placeholder="Bill name" aria-label="Bill name" />
              <input type="number" step="0.01" value={billAmount} onChange={e => setBillAmount(e.target.value)} placeholder={`Amount (${currencySymbol})`} aria-label="Bill amount" />
              <button type="button" className="btn primary" onClick={addBill}>Add bill</button>
            </div>
            <div>
              {(store.bills || []).length ? (
                store.bills.map(b => (
                  <div className="list-row" key={b.id}>
                    <AnimatedCheck
                      checked={Boolean(b.paid)}
                      ariaLabel={`Mark ${b.title} paid`}
                      onToggle={() => update('bills', store.bills.map(x => (x.id === b.id ? { ...x, paid: !x.paid } : x)))}
                    />
                    <span>
                      <b>{b.title}</b>
                      <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>{b.frequency}</div>
                    </span>
                    <b>{formatCurrency(b.amount, currency)}</b>
                  </div>
                ))
              ) : (
                <p className="muted">No recurring bills logged.</p>
              )}
            </div>
          </section>

          {/* Income & Savings Goals */}
          <section className="card stack-md">
            <h2>Income &amp; savings goals</h2>
            <div className="three-column">
              <input type="number" value={incomeAmount} onChange={e => setIncomeAmount(e.target.value)} placeholder={`Income (${currencySymbol})`} aria-label="Income amount" />
              <input value={incomeSource} onChange={e => setIncomeSource(e.target.value)} placeholder="Source" aria-label="Income source" />
              <button type="button" className="btn soft" onClick={addIncome}>Add income</button>
            </div>

            <h3 style={{ paddingTop: 6 }}>Savings targets</h3>
            <div className="three-column">
              <input value={savTitle} onChange={e => setSavTitle(e.target.value)} placeholder="Savings goal" />
              <input type="number" value={savTarget} onChange={e => setSavTarget(e.target.value)} placeholder={`Target (${currencySymbol})`} />
              <button type="button" className="btn soft" onClick={addSavingsGoal}>Add goal</button>
            </div>
            {(store.savingsGoals || []).map(sg => (
              <div className="stack-sm" key={sg.id}>
                <div className="row-between">
                  <b>{sg.title}</b>
                  <div className="row-wrap">
                    <span>{formatCurrency(sg.saved, currency)} / {formatCurrency(sg.target, currency)}</span>
                    <button
                      type="button"
                      className="btn sm soft"
                      onClick={() => update('savingsGoals', store.savingsGoals.map(x => (x.id === sg.id ? { ...x, saved: x.saved + 100 } : x)))}
                    >
                      +{currencySymbol}100
                    </button>
                  </div>
                </div>
                <ProgressBar value={sg.target ? (sg.saved / sg.target) * 100 : 0} tone="success" />
              </div>
            ))}
          </section>
        </div>
      </TransitionPanel>
    </Page>
  )
}

/* -------------------------------------------------------------------------- */
/* 12. GOALS — Actionable Milestones, Linked Tasks/Habits & Journals          */
/* -------------------------------------------------------------------------- */
export function Goals() {
  const { store, update, notify } = usePlannerStore()
  const todayKey = toDateKey()

  const [view, setView] = useState('Active')
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  const [category, setCategory] = useState('Personal')
  const [selectedGoalId, setSelectedGoalId] = useState(store.goals?.[0]?.id || null)
  const [stepTitle, setStepTitle] = useState('')
  const [journalText, setJournalText] = useState('')

  const goals = store.goals || []
  const filtered = goals.filter(g => Boolean(g.done) === (view === 'Done'))
  const activeGoal = goals.find(g => g.id === selectedGoalId) || filtered[0] || null

  const addGoal = () => {
    if (!title.trim()) return
    const g = {
      id: uid('goal'),
      title: title.trim(),
      category,
      priority: 'Medium',
      done: false,
      dueDate: due,
      color: 'Cobalt',
      manualProgress: 0,
      progressMode: 'auto',
      linkedTaskIds: [],
      linkedHabitIds: [],
      steps: [],
      journal: [],
      note: '',
    }
    update('goals', [g, ...goals])
    setSelectedGoalId(g.id)
    setTitle('')
    setDue('')
    notify('Goal created')
  }

  const patchGoal = (id, patch) => {
    update('goals', goals.map(g => (g.id === id ? { ...g, ...patch } : g)))
  }

  const addMilestone = () => {
    if (!activeGoal || !stepTitle.trim()) return
    patchGoal(activeGoal.id, {
      steps: [...(activeGoal.steps || []), { id: uid('gs'), title: stepTitle.trim(), done: false }],
    })
    setStepTitle('')
  }

  const promoteStepToTask = (step) => {
    update('tasks', [
      {
        id: uid('task'),
        title: step.title,
        date: todayKey,
        category: 'Personal',
        priority: 'Medium',
        done: false,
        status: 'Active',
        repeat: 'None',
        estimatedMinutes: 30,
        actualMinutes: 0,
        focusLevel: 'Light',
        goalId: activeGoal.id,
        tags: [],
        subtasks: [],
      },
      ...(store.tasks || []),
    ])
    notify(`Created task "${step.title}" for today`)
  }

  return (
    <Page
      title="Goals"
      subtitle="Connect aspirations to milestones, linked tasks, daily habits, and weekly reflections."
      actions={
        <SegmentedTabs
          ariaLabel="Goals filter"
          value={view}
          onChange={setView}
          options={['Active', 'Done']}
        />
      }
    >
      <div className="two-column">
        <section className="stack-md">
          <div className="card stack-sm">
            <div className="inline-form" style={{ marginBottom: 0 }}>
              <input value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && addGoal()} placeholder="E.g. Run 5K comfortably by May" />
              <button type="button" className="btn primary" onClick={addGoal}>Add goal</button>
            </div>
            <div className="form-row">
              <label>Category
                <select value={category} onChange={e => setCategory(e.target.value)}>
                  <option>Personal</option><option>Career</option><option>Health</option><option>Finance</option><option>Creative</option>
                </select>
              </label>
              <label>Target date<input type="date" value={due} onChange={e => setDue(e.target.value)} /></label>
            </div>
          </div>

          <TransitionPanel transitionKey={view}>
            {filtered.length ? (
              <div className="stack-sm">
                {filtered.map(g => {
                  const pct = computeGoalProgress(g, store.tasks, store.habits)
                  return (
                    <article
                      className="card interactive stack-sm"
                      key={g.id}
                      style={{ borderColor: activeGoal?.id === g.id ? 'var(--color-accent)' : undefined }}
                    >
                      <TaskLine
                        task={g}
                        extraMeta={`${g.category || 'Personal'}${g.dueDate ? ` · Due ${g.dueDate}` : ''}`}
                        onToggle={() => patchGoal(g.id, { done: !g.done })}
                        onSelect={() => setSelectedGoalId(g.id)}
                        onDelete={() => update('goals', goals.filter(x => x.id !== g.id))}
                      />
                      <div className="row-between" style={{ fontSize: 'var(--font-size-xs)' }}>
                        <span className="muted">{(g.steps || []).filter(s => s.done).length}/{(g.steps || []).length} milestones</span>
                        <b>{pct}%</b>
                      </div>
                      <ProgressBar value={pct} tone={pct >= 100 ? 'success' : 'accent'} />
                    </article>
                  )
                })}
              </div>
            ) : (
              <EmptyState icon={TrendingUp} title={`No ${view.toLowerCase()} goals`} text="Define a clear goal above and break it into milestones." />
            )}
          </TransitionPanel>
        </section>

        <aside className="card stack-md">
          <h2>Goal workspace</h2>
          {activeGoal ? (
            <div className="stack-md">
              <div>
                <b>{activeGoal.title}</b>
                <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                  Auto-computed from milestones, linked tasks, and habit consistency.
                </div>
              </div>

              <div className="stack-sm">
                <b>Milestones</b>
                {(activeGoal.steps || []).map(st => (
                  <div className="row-between" key={st.id}>
                    <label className="check-row">
                      <input
                        type="checkbox"
                        checked={st.done}
                        onChange={() => patchGoal(activeGoal.id, {
                          steps: activeGoal.steps.map(x => (x.id === st.id ? { ...x, done: !x.done } : x)),
                        })}
                      />
                      <span style={{ textDecoration: st.done ? 'line-through' : 'none' }}>{st.title}</span>
                    </label>
                    {!st.done && (
                      <button type="button" className="btn sm soft" onClick={() => promoteStepToTask(st)}>+ Task</button>
                    )}
                  </div>
                ))}
                <div className="inline-form" style={{ marginBottom: 0 }}>
                  <input value={stepTitle} onChange={e => setStepTitle(e.target.value)} placeholder="Add milestone step" />
                  <button type="button" className="btn sm soft" onClick={addMilestone}>Add</button>
                </div>
              </div>

              <div className="stack-sm">
                <b>Link habits</b>
                {(store.habits || []).length ? (
                  (store.habits || []).map(h => {
                    const linked = (activeGoal.linkedHabitIds || []).includes(h.id)
                    return (
                      <label className="check-row" key={h.id}>
                        <input
                          type="checkbox"
                          checked={linked}
                          onChange={() => patchGoal(activeGoal.id, {
                            linkedHabitIds: linked
                              ? (activeGoal.linkedHabitIds || []).filter(x => x !== h.id)
                              : [...(activeGoal.linkedHabitIds || []), h.id],
                          })}
                        />
                        <span>{h.title}</span>
                      </label>
                    )
                  })
                ) : (
                  <p className="muted" style={{ margin: 0 }}>No habits created yet.</p>
                )}
              </div>

              <div className="stack-sm">
                <b>Goal journal</b>
                {(activeGoal.journal || []).map(j => (
                  <div className="card raised" style={{ padding: 10 }} key={j.id}>
                    <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>{j.date}</div>
                    <div>{j.text}</div>
                  </div>
                ))}
                <div className="inline-form" style={{ marginBottom: 0 }}>
                  <input value={journalText} onChange={e => setJournalText(e.target.value)} placeholder="Log a check-in note" />
                  <button
                    type="button"
                    className="btn sm soft"
                    onClick={() => {
                      if (!journalText.trim()) return
                      patchGoal(activeGoal.id, {
                        journal: [{ id: uid('gj'), date: todayKey, text: journalText.trim() }, ...(activeGoal.journal || [])],
                      })
                      setJournalText('')
                    }}
                  >
                    Post
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="muted">Select a goal to manage milestones, linked habits, and reflections.</p>
          )}
        </aside>
      </div>
    </Page>
  )
}
