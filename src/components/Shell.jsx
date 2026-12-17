import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { PageTransitionStage, usePageTransition } from './PageTransition.jsx'
import { uid, usePlannerStore } from '../context/StoreContext.jsx'
import { getSmartNotifications } from '../utils/analytics.js'
import { generateAssistantResponse } from '../utils/assistantEngine.js'
import { formatCurrency } from '../utils/currency.js'
import { toDateKey } from '../utils/dates.js'
import { parseNaturalTaskInput } from '../utils/nlp.js'
import { getPrimarySection, isPathActive } from '../utils/pageTransition.js'
import {
  Activity,
  BarChart2,
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  CheckSquare,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  DollarSign,
  Edit3,
  Feather,
  Grid,
  Heart,
  Home,
  ImageIcon,
  Menu,
  MessageCircle,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Settings,
  Shield,
  ShoppingCart,
  Sun,
  Target,
  TrendingUp,
  X,
} from './FeatherIcon.jsx'
import { Brand, Modal, ToastRegion, useSlidingIndicator } from './UI.jsx'

const SECTION_GROUPS = [
  {
    key: 'day',
    group: 'Day',
    to: '/app/today',
    icon: Grid,
    match: ['/app/today', '/app/tasks', '/app/calendar', '/app/work', '/app/timer'],
    items: [
      ['/app/today', 'Today', Sun],
      ['/app/tasks', 'Tasks', CheckSquare],
      ['/app/calendar', 'Calendar', Calendar],
      ['/app/work', 'Work', Briefcase],
      ['/app/timer', 'Timer', Clock],
    ],
  },
  {
    key: 'health',
    group: 'Health',
    to: '/app/habits',
    icon: Heart,
    match: ['/app/habits', '/app/care', '/app/supplements', '/app/fitness'],
    items: [
      ['/app/habits', 'Habits', Activity],
      ['/app/care', 'Care', Heart],
      ['/app/supplements', 'Supplements', Shield],
      ['/app/fitness', 'Fitness', TrendingUp],
    ],
  },
  {
    key: 'home-money',
    group: 'Home & money',
    to: '/app/groceries',
    icon: Home,
    match: ['/app/groceries', '/app/money', '/app/goals'],
    items: [
      ['/app/groceries', 'Groceries & meals', ShoppingCart],
      ['/app/money', 'Money', DollarSign],
      ['/app/goals', 'Goals', Target],
    ],
  },
  {
    key: 'notes',
    group: 'Notes',
    to: '/app/notebook',
    icon: Edit3,
    match: ['/app/notebook', '/app/vision', '/app/assistant'],
    items: [
      ['/app/notebook', 'Notebook', BookOpen],
      ['/app/vision', 'Vision board', ImageIcon],
      ['/app/assistant', 'Assistant', MessageCircle],
    ],
  },
]

export function AppShell({ children, settingsElement, displayIsSettings = false }) {
  const { actualLocation: location } = usePageTransition()
  const { store, update, undo, redo, canUndo, canRedo, toasts, dismissToast } = usePlannerStore()
  const [mobileNav, setMobileNav] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [assistantOpen, setAssistantOpen] = useState(false)

  const sectionNavRef = useRef(null)
  const subNavRef = useRef(null)
  const sidebarNavRef = useRef(null)
  const popoverAreaRef = useRef(null)

  const navLayout = store.navigationPreferences?.layout === 'sidebar' ? 'sidebar' : 'top'
  const sidebarCollapsed = Boolean(store.navigationPreferences?.sidebarCollapsed)

  useEffect(() => {
    const handleShortcut = (event) => {
      const tag = event.target?.tagName
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        setSearchOpen(true)
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setAssistantOpen(v => !v)
      }
      if (!typing && event.altKey && event.key.toLowerCase() === 'n') {
        event.preventDefault()
        setQuickAddOpen(true)
      }
      if (event.key === 'Escape') {
        setProfileOpen(false)
        setNotificationsOpen(false)
        setMobileNav(false)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    if (!profileOpen && !notificationsOpen) return undefined
    const handleOutside = (e) => {
      if (popoverAreaRef.current && popoverAreaRef.current.contains(e.target)) return
      if (e.target.closest?.('.profile-popover, .notifications-popover')) return
      setProfileOpen(false)
      setNotificationsOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [profileOpen, notificationsOpen])

  useEffect(() => {
    setMobileNav(false)
  }, [location.pathname])

  const activeSection = getPrimarySection(location.pathname)
  const isSettings = activeSection === 'settings'
  const isDashboard = activeSection === 'overview'
  const notifications = useMemo(() => getSmartNotifications(store), [store])
  const hiddenSections = store.navigationPreferences?.hiddenSections || []

  const activeGroup = useMemo(() => {
    return SECTION_GROUPS.find(g => g.key === activeSection) || SECTION_GROUPS[0]
  }, [activeSection])

  const visibleSubItems = useMemo(
    () => activeGroup.items.filter(([, label]) => !hiddenSections.includes(label)),
    [activeGroup, hiddenSections],
  )

  const sectionPill = useSlidingIndicator(sectionNavRef, `${activeSection}-${navLayout}`)
  const subNavPill = useSlidingIndicator(subNavRef, `${location.pathname}-${visibleSubItems.length}-${navLayout}`)
  const sidebarPill = useSlidingIndicator(sidebarNavRef, `${location.pathname}-${sidebarCollapsed}-${hiddenSections.join(',')}-${navLayout}`)

  const toggleSidebarCollapsed = () => {
    update('navigationPreferences', {
      ...(store.navigationPreferences || {}),
      sidebarCollapsed: !sidebarCollapsed,
    })
  }

  const renderHeaderUtilityBar = (showBrand = true) => (
    <header className="app-header">
      <div className="app-header-left">
        <button
          type="button"
          className="icon-btn mobile-menu"
          aria-label={navLayout === 'sidebar' ? 'Toggle sidebar navigation' : 'Toggle section menu'}
          aria-expanded={mobileNav}
          onClick={() => setMobileNav(v => !v)}
        >
          {mobileNav ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
        </button>
        {showBrand && (
          <NavLink to="/app/today" className="brand-link" aria-label="Luma Planner Home">
            <Brand small />
          </NavLink>
        )}
        {navLayout === 'sidebar' && (
          <span className="sidebar-topbar-context muted">
            {isSettings ? 'Settings' : isDashboard ? 'Overview' : activeGroup.group}
          </span>
        )}
      </div>

      {navLayout === 'top' && (
        <nav ref={sectionNavRef} className="section-nav sliding-nav" aria-label="Primary sections">
          {sectionPill.visible && (
            <span
              className="section-nav-indicator"
              aria-hidden="true"
              style={{
                width: `${sectionPill.width}px`,
                height: `${sectionPill.height}px`,
                transform: `translate3d(${sectionPill.left}px, ${sectionPill.top}px, 0)`,
              }}
            />
          )}
          <NavLink
            to="/app/dashboard"
            className={isDashboard ? 'active' : ''}
          >
            <BarChart2 size={15} aria-hidden="true" />
            <span>Overview</span>
          </NavLink>
          {SECTION_GROUPS.map(g => {
            const Icon = g.icon
            const isGroupActive = activeSection === g.key
            return (
              <NavLink
                key={g.to}
                to={g.to}
                className={isGroupActive ? 'active' : ''}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{g.group}</span>
              </NavLink>
            )
          })}
        </nav>
      )}

      <div ref={popoverAreaRef} className="header-actions">
        <button
          type="button"
          className="icon-btn undo-redo-btn"
          aria-label="Undo last change"
          title="Undo (Ctrl+Z)"
          disabled={!canUndo}
          onClick={undo}
        >
          <RotateCcw size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn undo-redo-btn"
          aria-label="Redo change"
          title="Redo (Ctrl+Shift+Z)"
          disabled={!canRedo}
          onClick={redo}
        >
          <RotateCw size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Search planner"
          title="Search (Ctrl+F)"
          onClick={() => setSearchOpen(true)}
        >
          <Search size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Quick add"
          title="Quick add (Alt+N)"
          onClick={() => setQuickAddOpen(true)}
        >
          <Plus size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn notif-trigger"
          aria-label={`Notifications (${notifications.length})`}
          aria-expanded={notificationsOpen}
          title="Notifications"
          onClick={() => { setNotificationsOpen(v => !v); setProfileOpen(false) }}
        >
          <Bell size={16} aria-hidden="true" />
          {notifications.length > 0 && <span className="notif-dot" aria-hidden="true" />}
        </button>
        <button
          type="button"
          className="avatar"
          aria-label="Profile and settings"
          aria-expanded={profileOpen}
          title="Profile"
          onClick={() => { setProfileOpen(v => !v); setNotificationsOpen(false) }}
        >
          {(store.profile?.name?.[0] || 'L').toUpperCase()}
        </button>
      </div>
    </header>
  )

  const renderPopovers = () => (
    <>
      {profileOpen && (
        <div className="profile-popover card" role="region" aria-label="Profile menu">
          <div>
            <b>{store.profile?.name || 'Local planner'}</b>
            <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>Local-first · Saved in browser</div>
          </div>
          <NavLink to="/settings/profile" onClick={() => setProfileOpen(false)}>Profile &amp; settings</NavLink>
          <NavLink to="/settings/preferences" onClick={() => setProfileOpen(false)}>Preferences &amp; currency</NavLink>
          <NavLink to="/settings/sections" onClick={() => setProfileOpen(false)}>Navigation &amp; sections</NavLink>
          <NavLink to="/settings/look" onClick={() => setProfileOpen(false)}>Appearance &amp; theme</NavLink>
          <NavLink to="/settings/data" onClick={() => setProfileOpen(false)}>Export &amp; backup</NavLink>
          <NavLink to="/settings/about" onClick={() => setProfileOpen(false)}>About &amp; feedback</NavLink>
        </div>
      )}

      {notificationsOpen && (
        <div className="notifications-popover card" role="region" aria-label="Smart notifications">
          <div className="row-between">
            <h3 style={{ margin: 0 }}>Smart reminders</h3>
            <button type="button" className="icon-btn" aria-label="Close notifications" onClick={() => setNotificationsOpen(false)}>
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          {notifications.length ? (
            <div className="stack-sm">
              {notifications.map(n => (
                <NavLink
                  key={n.id}
                  to={n.to}
                  className="popover-link"
                  onClick={() => setNotificationsOpen(false)}
                >
                  <div className="row-between">
                    <b>{n.title}</b>
                    <span className="badge accent">{n.category}</span>
                  </div>
                  <div className="muted" style={{ fontSize: 'var(--font-size-xs)', marginTop: 2 }}>{n.detail}</div>
                </NavLink>
              ))}
            </div>
          ) : (
            <p className="muted" style={{ margin: 0 }}>All caught up. No active alerts.</p>
          )}
          <NavLink to="/settings/notifications" className="text-btn" onClick={() => setNotificationsOpen(false)}>
            Configure notification rules
          </NavLink>
        </div>
      )}
    </>
  )

  const hasSubNav = navLayout === 'top' && !isDashboard && !isSettings

  const renderMainContent = () => (
    <>
      {hasSubNav && (
        <nav ref={subNavRef} className="sub-nav sliding-subnav" aria-label={`${activeGroup.group} pages`}>
          {subNavPill.visible && (
            <span
              className="sub-nav-indicator"
              aria-hidden="true"
              style={{
                width: `${subNavPill.width}px`,
                height: `${subNavPill.height}px`,
                transform: `translate3d(${subNavPill.left}px, ${subNavPill.top}px, 0)`,
              }}
            />
          )}
              {visibleSubItems.map(([to, label]) => (
                <NavLink
                  key={to}
                  to={to}
                  className={isPathActive(location.pathname, to) ? 'active' : ''}
                  onClick={() => setMobileNav(false)}
                >
                  {label}
                </NavLink>
              ))}
            </nav>
          )}
      <PageTransitionStage hasSubNav={hasSubNav} isSettings={displayIsSettings}>
        {displayIsSettings ? (
          settingsElement
        ) : (
          <main className="app-main">
            {children}
          </main>
        )}
      </PageTransitionStage>
    </>
  )

  return (
    <div
      className={`app-shell ${navLayout === 'sidebar' ? 'layout-sidebar' : 'layout-top'} ${sidebarCollapsed ? 'sidebar-is-collapsed' : ''}`}
      data-glass={store.appearance?.glass ? 'true' : 'false'}
    >
      {navLayout === 'sidebar' ? (
        <div className="sidebar-shell">
          {mobileNav && (
            <div
              className="sidebar-backdrop"
              aria-hidden="true"
              onClick={() => setMobileNav(false)}
            />
          )}
          <aside
            className={`app-sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${mobileNav ? 'mobile-open' : ''}`}
            aria-label="Sidebar navigation"
          >
            <div className="sidebar-header">
              <NavLink to="/app/today" className="brand-link" aria-label="Luma Planner Home" onClick={() => setMobileNav(false)}>
                <Brand small />
              </NavLink>
              <button
                type="button"
                className="icon-btn sidebar-collapse-btn"
                aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={toggleSidebarCollapsed}
              >
                {sidebarCollapsed ? <ChevronsRight size={16} aria-hidden="true" /> : <ChevronsLeft size={16} aria-hidden="true" />}
              </button>
              <button
                type="button"
                className="icon-btn sidebar-mobile-close"
                aria-label="Close navigation drawer"
                onClick={() => setMobileNav(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <nav ref={sidebarNavRef} className="sidebar-nav" aria-label="Planner sections">
              {sidebarPill.visible && (
                <span
                  className="sidebar-active-indicator"
                  aria-hidden="true"
                  style={{
                    width: `${sidebarPill.width}px`,
                    height: `${sidebarPill.height}px`,
                    transform: `translate3d(${sidebarPill.left}px, ${sidebarPill.top}px, 0)`,
                  }}
                />
              )}

              <NavLink
                to="/app/dashboard"
                title="Overview"
                className={`sidebar-link ${isPathActive(location.pathname, '/app/dashboard') ? 'active' : ''}`}
                onClick={() => setMobileNav(false)}
              >
                <BarChart2 size={16} aria-hidden="true" />
                <span className="sidebar-link-text">Overview</span>
              </NavLink>

              {SECTION_GROUPS.map(g => {
                const items = g.items.filter(([, label]) => !hiddenSections.includes(label))
                if (!items.length) return null
                return (
                  <div className="sidebar-group" key={g.group}>
                    <div className="sidebar-group-label">{g.group}</div>
                    {items.map(([to, label, ItemIcon]) => (
                      <NavLink
                        key={to}
                        to={to}
                        title={label}
                        className={`sidebar-link ${isPathActive(location.pathname, to) ? 'active' : ''}`}
                        onClick={() => setMobileNav(false)}
                      >
                        <ItemIcon size={16} aria-hidden="true" />
                        <span className="sidebar-link-text">{label}</span>
                      </NavLink>
                    ))}
                  </div>
                )
              })}
            </nav>

            <div className="sidebar-footer">
              <NavLink
                to="/settings/sections"
                title="Navigation & settings"
                className={`sidebar-link ${isSettings ? 'active' : ''}`}
                onClick={() => setMobileNav(false)}
              >
                <Settings size={16} aria-hidden="true" />
                <span className="sidebar-link-text">Settings</span>
              </NavLink>
            </div>
          </aside>

          <div className="sidebar-workspace">
            {renderHeaderUtilityBar(false)}
            {renderPopovers()}
            {renderMainContent()}
          </div>
        </div>
      ) : (
        <>
          {renderHeaderUtilityBar(true)}
          {renderPopovers()}

          {mobileNav && !isSettings && (
            <nav className="mobile-drawer" aria-label="Mobile section groups">
              <NavLink
                to="/app/dashboard"
                className={isDashboard ? 'active' : ''}
                onClick={() => setMobileNav(false)}
              >
                <BarChart2 size={15} aria-hidden="true" />
                <span>Overview</span>
              </NavLink>
              {SECTION_GROUPS.map(g => {
                const Icon = g.icon
                const isGroupActive = !isDashboard && activeGroup.group === g.group
                return (
                  <NavLink
                    key={g.to}
                    to={g.to}
                    className={isGroupActive ? 'active' : ''}
                    onClick={() => setMobileNav(false)}
                  >
                    <Icon size={15} aria-hidden="true" />
                    <span>{g.group}</span>
                  </NavLink>
                )
              })}
            </nav>
          )}

          {renderMainContent()}
        </>
      )}

      <GlobalAssistantDrawer open={assistantOpen} setOpen={setAssistantOpen} />
      {searchOpen && <SearchDialog onClose={() => setSearchOpen(false)} />}
      {quickAddOpen && <QuickAddDialog onClose={() => setQuickAddOpen(false)} />}
      <ToastRegion toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}

function GlobalAssistantDrawer({ open, setOpen }) {
  const { store, applyProposal } = usePlannerStore()
  const navigate = useNavigate()
  const [input, setInput] = useState('')
  const [result, setResult] = useState(null)

  const ask = (promptText) => {
    const q = (promptText ?? input).trim()
    if (!q) return
    const res = generateAssistantResponse(q, store)
    setResult({ query: q, ...res })
    if (!promptText) setInput('')
  }

  return (
    <div className="global-assistant">
      {open && (
        <section className="global-assistant-panel card" aria-label="Quick Assistant">
          <div className="row-between">
            <div className="row-wrap">
              <Feather size={15} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
              <b>Quick Assistant</b>
            </div>
            <div className="row-wrap">
              <button
                type="button"
                className="text-btn"
                onClick={() => { setOpen(false); navigate('/app/assistant') }}
              >
                Full view
              </button>
              <button type="button" className="icon-btn" aria-label="Close quick assistant" onClick={() => setOpen(false)}>
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="row-wrap">
            {['What matters today?', 'Find free time', 'Plan groceries from meals'].map(q => (
              <button key={q} type="button" className="soft-chip" onClick={() => ask(q)}>{q}</button>
            ))}
          </div>

          {result && (
            <div className="stack-sm">
              <div className="chat-message" style={{ maxWidth: '100%' }}>{result.reply}</div>
              {result.proposal && (
                <div className="proposal-card">
                  <b>{result.proposal.summary}</b>
                  <div className="dialog-actions">
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => setResult(r => ({ ...r, proposal: null }))}
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      className="btn accent sm"
                      disabled={result.proposal.status === 'applied'}
                      onClick={() => {
                        applyProposal(result.proposal)
                        setResult(r => ({ ...r, proposal: { ...r.proposal, status: 'applied' } }))
                      }}
                    >
                      {result.proposal.status === 'applied' ? 'Applied' : 'Confirm & apply'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="chat-input">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && ask()}
              placeholder="Ask or command (e.g. Add task Call Alex tomorrow)"
              aria-label="Ask assistant"
            />
            <button type="button" className="btn primary" onClick={() => ask()}>Send</button>
          </div>
        </section>
      )}
      <button
        type="button"
        className="global-assistant-toggle"
        aria-label="Toggle Quick Assistant"
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
      >
        <Feather size={15} aria-hidden="true" />
        <span>Ask</span>
      </button>
    </div>
  )
}

function SearchDialog({ onClose }) {
  const { store } = usePlannerStore()
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('All')

  const haystack = useMemo(() => [
    ...(store.tasks || []).map(x => ({ type: 'Task', title: x.title, meta: [x.date, x.priority].filter(Boolean).join(' · '), to: '/app/tasks' })),
    ...(store.events || []).map(x => ({ type: 'Event', title: x.title, meta: [x.date, x.time].filter(Boolean).join(' · '), to: '/app/calendar' })),
    ...(store.work || []).map(x => ({ type: 'Work', title: x.title, meta: x.status || 'Work', to: '/app/work' })),
    ...(store.habits || []).map(x => ({ type: 'Habit', title: x.title, meta: x.category || 'Habit', to: '/app/habits' })),
    ...(store.supplements || []).map(x => ({ type: 'Supplement', title: x.title, meta: `${x.stock} left`, to: '/app/supplements' })),
    ...(store.groceries || []).map(x => ({ type: x.kind === 'meal' ? 'Meal' : 'Grocery', title: x.title, meta: x.mealSlot || x.category || '', to: '/app/groceries' })),
    ...(store.expenses || []).map(x => ({ type: 'Expense', title: `${x.title} (${formatCurrency(x.amount, store.profile?.currency)})`, meta: x.category, to: '/app/money' })),
    ...(store.goals || []).map(x => ({ type: 'Goal', title: x.title, meta: x.category || 'Goal', to: '/app/goals' })),
    ...(store.notes || []).map(x => ({ type: 'Note', title: x.title, meta: [x.folder, ...(x.tags || [])].filter(Boolean).join(' · '), searchText: `${x.title} ${x.body || ''}`, to: '/app/notebook' })),
    ...(store.boardItems || []).map(x => ({ type: 'Vision', title: x.text, meta: x.kind, to: '/app/vision' })),
  ], [store])

  const types = ['All', 'Task', 'Event', 'Habit', 'Goal', 'Note', 'Grocery', 'Expense']

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    return haystack.filter(item => {
      if (typeFilter !== 'All' && item.type !== typeFilter) return false
      if (!q) return true
      return (item.searchText || item.title || '').toLowerCase().includes(q) || (item.meta || '').toLowerCase().includes(q)
    })
  }, [haystack, query, typeFilter])

  return (
    <Modal title="Search the planner" onClose={onClose}>
      <input
        autoFocus
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Search tasks, events, notes, habits, goals, groceries…"
        aria-label="Search query"
      />
      <div className="row-wrap" role="group" aria-label="Filter search by type">
        {types.map(t => (
          <button
            key={t}
            type="button"
            className={`soft-chip ${typeFilter === t ? 'active' : ''}`}
            onClick={() => setTypeFilter(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="search-results">
        {results.length ? (
          results.slice(0, 24).map((x, i) => (
            <NavLink key={`${x.type}-${i}`} to={x.to} onClick={onClose}>
              <div>
                <b>{x.title}</b>
                {x.meta && <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>{x.meta}</div>}
              </div>
              <span className="badge">{x.type}</span>
            </NavLink>
          ))
        ) : (
          <p className="muted">No matching entries found.</p>
        )}
      </div>
    </Modal>
  )
}

const QUICK_CHOICES = [
  ['Task', 'T'],
  ['Reminder', 'R'],
  ['Event', 'E'],
  ['Expense', '$'],
  ['Note', 'N'],
  ['Grocery', 'G'],
  ['Habit', 'H'],
  ['Goal', 'O'],
]

function QuickAddDialog({ onClose }) {
  const { store, update, notify } = usePlannerStore()
  const [type, setType] = useState('Task')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')

  const parsedTask = useMemo(() => {
    if (type !== 'Task' && type !== 'Reminder') return null
    return parseNaturalTaskInput(title)
  }, [title, type])

  useEffect(() => {
    const handler = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return
      const match = QUICK_CHOICES.find(([, key]) => e.key.toLowerCase() === key.toLowerCase())
      if (match) setType(match[0])
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const create = (e) => {
    e?.preventDefault()
    if (!title.trim()) {
      setError('Please enter a title.')
      return
    }
    if (type === 'Expense' && (!amount || Number(amount) <= 0)) {
      setError('Please enter a valid positive amount.')
      return
    }

    const today = toDateKey()
    if (type === 'Task' || type === 'Reminder') {
      const p = parsedTask || parseNaturalTaskInput(title)
      const newTask = {
        id: uid(type === 'Reminder' ? 'reminder' : 'task'),
        title: p.title,
        date: p.date,
        time: p.time,
        category: p.category,
        priority: p.priority,
        done: false,
        status: 'Active',
        repeat: type === 'Reminder' ? 'Until checked' : 'None',
        estimatedMinutes: p.estimatedMinutes,
        actualMinutes: 0,
        focusLevel: p.focusLevel,
        goalId: '',
        tags: p.tags,
        subtasks: [],
        blockedBy: [],
        type: type.toLowerCase(),
      }
      update('tasks', [newTask, ...(store.tasks || [])])
      if (newTask.category === 'Work') {
        update('work', [{ ...newTask, project: 'Core' }, ...(store.work || [])])
      }
    } else if (type === 'Habit') {
      update('habits', [
        ...(store.habits || []),
        {
          id: uid('habit'),
          title: title.trim(),
          category: 'Wellness',
          difficulty: 'Easy',
          cue: '',
          plannedWeekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          done: {},
          skipped: {},
          goalId: '',
        },
      ])
    } else if (type === 'Event') {
      update('events', [
        ...(store.events || []),
        { id: uid('event'), title: title.trim(), time: '09:00', durationMinutes: 60, bufferMinutes: 0, date: today, category: 'Personal', repeat: 'None', notes: '' },
      ])
    } else if (type === 'Expense') {
      update('expenses', [
        { id: uid('expense'), amount: Number(amount), title: title.trim(), category: 'Other', date: today, person: 'Shared' },
        ...(store.expenses || []),
      ])
    } else if (type === 'Note') {
      update('notes', [
        { id: uid('note'), title: title.trim(), body: '', folder: 'Journal', tags: [], pinned: false, favorite: false, mode: 'Text', dayNoteDate: today, updatedAt: new Date().toISOString() },
        ...(store.notes || []),
      ])
    } else if (type === 'Grocery') {
      update('groceries', [
        ...(store.groceries || []),
        { id: uid('grocery'), title: title.trim(), done: false, date: today, kind: 'list', quantity: '1', category: 'Produce', estimatedCost: 0, list: 'Quick add' },
      ])
    } else if (type === 'Goal') {
      update('goals', [
        ...(store.goals || []),
        { id: uid('goal'), title: title.trim(), category: 'Personal', priority: 'Medium', done: false, dueDate: '', color: 'Cobalt', manualProgress: 0, progressMode: 'auto', linkedTaskIds: [], linkedHabitIds: [], steps: [], journal: [], note: '' },
      ])
    }

    notify(`${type} added`)
    onClose()
  }

  return (
    <Modal title="Quick add" onClose={onClose}>
      <form className="stack-md" onSubmit={create}>
        <div className="quick-types" role="group" aria-label="Item type">
          {QUICK_CHOICES.map(([name, key]) => (
            <button
              key={name}
              type="button"
              className={type === name ? 'active' : ''}
              onClick={() => { setType(name); setError('') }}
            >
              <b>{name}</b>
              <kbd>{key}</kbd>
            </button>
          ))}
        </div>

        <label>
          {type === 'Expense' ? 'Description' : 'Title'}
          <input
            autoFocus
            value={title}
            aria-invalid={Boolean(error && !title.trim())}
            onChange={e => { setTitle(e.target.value); setError('') }}
            placeholder={
              type === 'Task'
                ? 'e.g. Review roadmap tomorrow at 3pm !high #work 45m'
                : `New ${type.toLowerCase()}`
            }
          />
        </label>

        {parsedTask && title.trim() && (
          <div className="row-wrap" aria-label="Parsed task preview">
            <span className="badge accent">{parsedTask.date}</span>
            {parsedTask.time && <span className="badge">{parsedTask.time}</span>}
            <span className="badge">{parsedTask.priority}</span>
            <span className="badge">{parsedTask.category}</span>
            <span className="badge">{parsedTask.estimatedMinutes}m</span>
          </div>
        )}

        {type === 'Expense' && (
          <label>
            Amount
            <input
              type="number"
              step="0.01"
              value={amount}
              aria-invalid={Boolean(error && (!amount || Number(amount) <= 0))}
              onChange={e => { setAmount(e.target.value); setError('') }}
              placeholder="0.00"
            />
          </label>
        )}

        {error && <div className="field-error" role="alert">{error}</div>}

        <div className="dialog-actions">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary">Create {type}</button>
        </div>
      </form>
    </Modal>
  )
}
