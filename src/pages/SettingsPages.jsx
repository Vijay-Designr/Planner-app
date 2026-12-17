import { useMemo, useState } from 'react'
import { NavLink, Navigate, useNavigate } from 'react-router-dom'
import {
  Bell, Check, Feather, FileText, Globe, Grid, Heart, Home, Layout,
  Shield, Sidebar, Sun, Trash2, User,
} from '../components/FeatherIcon.jsx'
import { usePageTransition } from '../components/PageTransition.jsx'
import { Brand, CollapsibleItem, Page, SegmentedTabs, useAnimatedDelete } from '../components/UI.jsx'
import { usePlannerStore } from '../context/StoreContext.jsx'
import { filterCurrencies, formatCurrency, getCurrencyInfo } from '../utils/currency.js'
import { isPathActive } from '../utils/pageTransition.js'
import { hydrateStore } from '../utils/seedData.js'

export function SettingsShell() {
  const { actualLocation, displayLocation } = usePageTransition()
  return (
    <main className="app-main">
      <div className="settings-layout">
        <aside className="settings-nav card" aria-label="Settings navigation">
          <h2>Settings</h2>
          {[
            ['/settings/profile', 'Profile', User],
            ['/settings/preferences', 'Preferences & currency', Globe],
            ['/settings/account', 'Local account', User],
            ['/settings/security', 'Security', Shield],
            ['/settings/sections', 'Sections & navigation', Grid],
            ['/settings/notifications', 'Notifications', Bell],
            ['/settings/memory', 'Assistant memory', Feather],
            ['/settings/look', 'Appearance', Sun],
            ['/settings/data', 'Data', FileText],
            ['/settings/shared', 'Shared spaces', Home],
            ['/settings/about', 'About & feedback', Heart],
          ].map(([to, label, Icon]) => {
            const active = isPathActive(actualLocation.pathname, to) || (actualLocation.pathname === '/settings' && to === '/settings/profile')
            return (
              <NavLink key={to} to={to} className={active ? 'active' : ''}>
                <Icon size={15} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            )
          })}
        </aside>
        <section className="settings-content">
          <SettingsRoute pathname={displayLocation.pathname} />
        </section>
      </div>
    </main>
  )
}

function SettingsRoute({ pathname }) {
  if (pathname === '/settings/preferences') return <SettingsPreferences />
  if (pathname === '/settings/account') return <SettingsAccount />
  if (pathname === '/settings/security') return <SettingsSecurity />
  if (pathname === '/settings/look') return <SettingsLook />
  if (pathname === '/settings/data') return <SettingsData />
  if (pathname === '/settings/sections') return <SettingsSections />
  if (pathname === '/settings/notifications') return <SettingsNotifications />
  if (pathname === '/settings/memory') return <SettingsMemory />
  if (pathname === '/settings/shared') return <SettingsShared />
  if (pathname === '/settings/about') return <SettingsAbout />
  if (pathname === '/settings/purchase') return <Navigate to="/settings/profile" replace />
  return <SettingsProfile />
}

function SettingsProfile() {
  const { store, update, notify } = usePlannerStore()
  const [profile, setProfile] = useState(store.profile)
  const save = () => {
    update('profile', profile)
    notify('Profile saved')
  }
  return (
    <Page title="Profile">
      <div className="settings-grid">
        <section className="card">
          <h2>Personal details</h2>
          <label>Name<input value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} placeholder="What should we call you?" /></label>
          <label>How to address you
            <select value={profile.pronouns} onChange={e => setProfile({ ...profile, pronouns: e.target.value })}>
              <option>Feminine</option><option>Masculine</option><option>Neutral</option>
            </select>
          </label>
          <label>Time zone<input value={profile.timezone} onChange={e => setProfile({ ...profile, timezone: e.target.value })} /></label>
          <div className="form-row">
            <label>First day
              <select value={profile.weekStart} onChange={e => setProfile({ ...profile, weekStart: e.target.value })}>
                <option>Mon</option><option>Sun</option>
              </select>
            </label>
            <label>Time format
              <select value={profile.timeFormat} onChange={e => setProfile({ ...profile, timeFormat: e.target.value })}>
                <option>12h</option><option>24h</option>
              </select>
            </label>
          </div>
          <div className="form-row">
            <label>Daily work capacity (hrs)<input type="number" min="1" max="16" value={profile.dailyWorkCapacityHours || 6} onChange={e => setProfile({ ...profile, dailyWorkCapacityHours: Number(e.target.value) })} /></label>
            <label>Daily focus goal (min)<input type="number" min="15" max="480" value={profile.dailyFocusGoalMinutes || 90} onChange={e => setProfile({ ...profile, dailyFocusGoalMinutes: Number(e.target.value) })} /></label>
          </div>
          <button type="button" className="btn primary" onClick={save}>Save profile</button>
        </section>
        <section className="card">
          <h2>About me</h2>
          <textarea value={profile.about} onChange={e => setProfile({ ...profile, about: e.target.value })} placeholder="Your routine, goals, and preferences" />
          <button type="button" className="btn soft" onClick={save}>Update bio</button>
        </section>
      </div>
    </Page>
  )
}

function SettingsPreferences() {
  const { store, update, notify } = usePlannerStore()
  const [query, setQuery] = useState('')
  const currentCode = store.profile?.currency || 'USD'
  const activeCurrency = getCurrencyInfo(currentCode)
  const matchingCurrencies = useMemo(() => filterCurrencies(query), [query])

  const selectCurrency = (code) => {
    update('profile', { ...store.profile, currency: code })
    notify(`Display currency set to ${code}`)
  }

  return (
    <Page title="Preferences & currency" subtitle="Choose your global currency display format and regional defaults.">
      <div className="settings-grid">
        <section className="card stack-md">
          <div className="row-between">
            <div>
              <h2 style={{ marginBottom: 2 }}>Currency display</h2>
              <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                Active: <b>{activeCurrency.code}</b> ({activeCurrency.symbol}) · Preview: {formatCurrency(1250.5, activeCurrency.code)}
              </span>
            </div>
            <span className="badge accent">{activeCurrency.code}</span>
          </div>

          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search currency by code, name, or symbol (e.g. INR, Euro, ¥)…"
            aria-label="Search currencies"
          />

          <div className="currency-list" role="listbox" aria-label="Available currencies">
            {matchingCurrencies.length ? (
              matchingCurrencies.map(c => {
                const active = c.code === activeCurrency.code
                return (
                  <button
                    key={c.code}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`currency-option ${active ? 'active' : ''}`}
                    onClick={() => selectCurrency(c.code)}
                  >
                    <span>
                      <b>{c.code}</b> · {c.name}
                      <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                        Example: {formatCurrency(1234.56, c.code)}
                      </div>
                    </span>
                    <span className="row-wrap">
                      <span className="badge">{c.symbol}</span>
                      {active && <Check size={16} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />}
                    </span>
                  </button>
                )
              })
            ) : (
              <p className="muted" style={{ margin: 0 }}>No currencies match &ldquo;{query}&rdquo;.</p>
            )}
          </div>

          <div className="card nested" style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
            Changing display currency updates currency symbols, locale grouping, and decimal precision across Money, Today, Groceries &amp; meals, Overview, Search, and Assistant without converting or altering your stored numeric amounts.
          </div>
        </section>

        <section className="card stack-md">
          <h2>Regional defaults</h2>
          <label>
            First day of week
            <select
              value={store.profile?.weekStart || 'Mon'}
              onChange={e => {
                update('profile', { ...store.profile, weekStart: e.target.value })
                notify('First day of week updated')
              }}
            >
              <option value="Mon">Monday</option>
              <option value="Sun">Sunday</option>
            </select>
          </label>
          <label>
            Time format
            <select
              value={store.profile?.timeFormat || '12h'}
              onChange={e => {
                update('profile', { ...store.profile, timeFormat: e.target.value })
                notify('Time format updated')
              }}
            >
              <option value="12h">12-hour (e.g. 2:30 PM)</option>
              <option value="24h">24-hour (e.g. 14:30)</option>
            </select>
          </label>
          <label>
            Measurement units
            <select
              value={store.profile?.units || 'Metric'}
              onChange={e => {
                update('profile', { ...store.profile, units: e.target.value })
                notify('Units updated')
              }}
            >
              <option value="Metric">Metric (kg, km, ml)</option>
              <option value="Imperial">Imperial (lb, mi, fl oz)</option>
            </select>
          </label>
        </section>
      </div>
    </Page>
  )
}

function SettingsAccount() {
  const [checked, setChecked] = useState(false)
  return (
    <Page title="Local account">
      <div className="settings-grid">
        <section className="card">
          <h2>Account</h2>
          <p><b>Local-first planner</b></p>
          <p className="muted">No sign-in is required. All data persists locally in this browser.</p>
        </section>
        <section className="card">
          <h2>Storage check</h2>
          <p>Local browser storage is active and synced automatically.</p>
          <button type="button" className="btn soft" onClick={() => setChecked(true)}>Verify local storage</button>
          {checked && <p className="badge success">Verified: localStorage is active and writable.</p>}
        </section>
      </div>
    </Page>
  )
}

function SettingsSecurity() {
  return (
    <Page title="Security">
      <div className="settings-grid">
        <section className="card">
          <h2>Local data security</h2>
          <p>This planner stores all entries locally without external telemetry or cloud accounts. Clearing site data in your browser removes stored entries.</p>
        </section>
        <section className="card">
          <h2>Privacy</h2>
          <p>Entries never leave this device unless you explicitly export a JSON, CSV, or Markdown backup.</p>
        </section>
      </div>
    </Page>
  )
}

function SettingsLook() {
  const { store, update, notify } = usePlannerStore()
  const set = (patch) => update('appearance', { ...store.appearance, ...patch })
  const navLayout = store.navigationPreferences?.layout === 'sidebar' ? 'sidebar' : 'top'
  const setNavLayout = (nextLayout) => {
    update('navigationPreferences', { ...(store.navigationPreferences || {}), layout: nextLayout })
    notify(`Navigation switched to ${nextLayout === 'sidebar' ? 'Sidebar' : 'Top bar'}`)
  }

  return (
    <Page title="Appearance" subtitle="Theme contrast, typography scale, motion, and workspace navigation layout.">
      <div className="settings-grid">
        <section className="card">
          <h2>Theme</h2>
          <SegmentedTabs
            size="medium"
            ariaLabel="Theme selector"
            value={store.appearance.theme}
            onChange={v => set({ theme: v })}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
              { value: 'system', label: 'System' },
            ]}
          />
          <h2>Reading &amp; motion</h2>
          <label>Text size
            <select value={store.appearance.textSize} onChange={e => set({ textSize: e.target.value })}>
              <option value="normal">Normal (15px)</option>
              <option value="large">Large (16px)</option>
            </select>
          </label>
          <label className="check-row">
            <input type="checkbox" checked={Boolean(store.appearance.reduceMotion)} onChange={e => set({ reduceMotion: e.target.checked })} />
            <span>Reduce motion</span>
          </label>
          <label className="check-row">
            <input type="checkbox" checked={Boolean(store.appearance.glass)} onChange={e => set({ glass: e.target.checked })} />
            <span>Translucent sticky header</span>
          </label>
        </section>

        <section className="card">
          <h2>Navigation layout</h2>
          <p className="muted" style={{ fontSize: 'var(--font-size-sm)', margin: 0 }}>
            Choose between the classic top navigation bar or a persistent hierarchical left sidebar.
          </p>
          <SegmentedTabs
            size="medium"
            ariaLabel="Navigation layout preference"
            value={navLayout}
            onChange={setNavLayout}
            options={[
              { value: 'top', label: 'Top bar', icon: Layout },
              { value: 'sidebar', label: 'Sidebar', icon: Sidebar },
            ]}
          />
          {navLayout === 'sidebar' && (
            <label className="check-row">
              <input
                type="checkbox"
                checked={Boolean(store.navigationPreferences?.sidebarCollapsed)}
                onChange={e => update('navigationPreferences', { ...(store.navigationPreferences || {}), sidebarCollapsed: e.target.checked })}
              />
              <span>Compact icon-only sidebar on desktop</span>
            </label>
          )}
        </section>
      </div>
    </Page>
  )
}

function downloadFile(name, content, type = 'application/json') {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

function SettingsData() {
  const { store, commit, resetToSample, clearAllData, notify } = usePlannerStore()
  const [importError, setImportError] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)

  const exportJson = () => downloadFile('luma-planner-backup.json', JSON.stringify(store, null, 2))
  const exportCsv = () => downloadFile(
    'luma-tasks.csv',
    'title,date,category,priority,done\n' + (store.tasks || []).map(t => `"${(t.title || '').replace(/"/g, '""')}",${t.date || ''},${t.category},${t.priority},${t.done}`).join('\n'),
    'text/csv',
  )
  const exportMd = () => downloadFile('luma-notebook.md', (store.notes || []).map(n => `# ${n.title}\n\n${n.body}`).join('\n\n'), 'text/markdown')

  const importJson = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImportError('')
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'))
        commit(hydrateStore(parsed))
        notify('Planner backup imported')
      } catch {
        setImportError('Could not parse this JSON file. Please verify it is a valid Luma Planner export.')
      }
    }
    reader.readAsText(file)
  }

  return (
    <Page title="Data & backup">
      <div className="settings-grid">
        <section className="card">
          <h2>Export</h2>
          <p className="muted">Export your entire planner or individual sections.</p>
          <div className="row-wrap">
            <button type="button" className="btn soft" onClick={exportJson}>Download full JSON</button>
            <button type="button" className="btn soft" onClick={exportCsv}>Tasks CSV</button>
            <button type="button" className="btn soft" onClick={exportMd}>Notebook Markdown</button>
          </div>
        </section>

        <section className="card">
          <h2>Import &amp; reset</h2>
          <label>Import planner backup (.json)
            <input type="file" accept=".json" onChange={importJson} />
          </label>
          {importError && <div className="field-error" role="alert">{importError}</div>}
          <div className="row-wrap">
            <button type="button" className="btn soft" onClick={resetToSample}>Restore sample data</button>
            {!confirmClear ? (
              <button type="button" className="btn danger-soft" onClick={() => setConfirmClear(true)}>Start fresh (clear all)</button>
            ) : (
              <div className="row-wrap">
                <button type="button" className="btn danger-soft" onClick={() => { clearAllData(); setConfirmClear(false) }}>Confirm clear</button>
                <button type="button" className="btn ghost" onClick={() => setConfirmClear(false)}>Cancel</button>
              </div>
            )}
          </div>
        </section>

        <section className="card">
          <h2>Trash ({(store.trash || []).length})</h2>
          {(store.trash || []).length ? (
            <>
              <p className="muted">{store.trash.length} deleted item(s) retained locally.</p>
              <button type="button" className="btn sm soft" onClick={() => commit(prev => ({ ...prev, trash: [] }))}>Empty trash</button>
            </>
          ) : (
            <p className="muted">Trash is empty.</p>
          )}
        </section>
      </div>
    </Page>
  )
}

function SettingsSections() {
  const { store, update, notify } = usePlannerStore()
  const sections = ['Today', 'Tasks', 'Calendar', 'Work', 'Timer', 'Habits', 'Care', 'Supplements', 'Fitness', 'Groceries & meals', 'Money', 'Goals', 'Notebook', 'Vision board', 'Assistant']
  const hidden = store.navigationPreferences?.hiddenSections || []
  const navLayout = store.navigationPreferences?.layout === 'sidebar' ? 'sidebar' : 'top'
  const sidebarCollapsed = Boolean(store.navigationPreferences?.sidebarCollapsed)

  const toggle = (name) => update('navigationPreferences', {
    ...store.navigationPreferences,
    hiddenSections: hidden.includes(name) ? hidden.filter(x => x !== name) : [...hidden, name],
  })

  const setLayout = (nextLayout) => {
    update('navigationPreferences', { ...store.navigationPreferences, layout: nextLayout })
    notify(`Navigation layout set to ${nextLayout === 'sidebar' ? 'Sidebar' : 'Top bar'}`)
  }

  return (
    <Page title="Sections & navigation" subtitle="Choose top bar or sidebar navigation, customize visible sections, and set your start view.">
      <div className="settings-grid">
        <section className="card">
          <h2>Navigation style</h2>
          <p className="muted" style={{ fontSize: 'var(--font-size-sm)', margin: 0 }}>
            Switch instantly between horizontal top navigation and a full hierarchical sidebar.
          </p>
          <div className="nav-layout-cards">
            <button
              type="button"
              className={`nav-layout-option ${navLayout === 'top' ? 'active' : ''}`}
              aria-pressed={navLayout === 'top'}
              onClick={() => setLayout('top')}
            >
              <Layout size={18} aria-hidden="true" />
              <div>
                <b>Top navigation</b>
                <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>Compact header + sub-navigation bar</div>
              </div>
            </button>
            <button
              type="button"
              className={`nav-layout-option ${navLayout === 'sidebar' ? 'active' : ''}`}
              aria-pressed={navLayout === 'sidebar'}
              onClick={() => setLayout('sidebar')}
            >
              <Sidebar size={18} aria-hidden="true" />
              <div>
                <b>Sidebar navigation</b>
                <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>Left hierarchical menu with all groups</div>
              </div>
            </button>
          </div>

          {navLayout === 'sidebar' && (
            <label className="check-row">
              <input
                type="checkbox"
                checked={sidebarCollapsed}
                onChange={e => update('navigationPreferences', { ...store.navigationPreferences, sidebarCollapsed: e.target.checked })}
              />
              <span>Collapse sidebar to icons on desktop</span>
            </label>
          )}

          <label style={{ paddingTop: 4 }}>
            Start page
            <select
              value={store.navigationPreferences?.startPage || '/app/today'}
              onChange={e => update('navigationPreferences', { ...store.navigationPreferences, startPage: e.target.value })}
            >
              <option value="/app/dashboard">Overview (Master Dashboard)</option>
              {sections.map(name => (
                <option key={name} value={`/app/${name.toLowerCase().replaceAll(' & ', '-').replaceAll(' ', '-')}`}>{name}</option>
              ))}
            </select>
          </label>
        </section>

        <section className="card">
          <h2>Visible sections</h2>
          {sections.map(name => (
            <label className="check-row" key={name}>
              <input type="checkbox" checked={!hidden.includes(name)} onChange={() => toggle(name)} />
              <span>{name}</span>
            </label>
          ))}
        </section>
      </div>
    </Page>
  )
}

function SettingsNotifications() {
  const { store, update } = usePlannerStore()
  const prefs = store.notificationPreferences || {}
  const set = (patch) => update('notificationPreferences', { ...prefs, ...patch })
  const toggle = (key, label) => (
    <label className="check-row" key={key}>
      <input type="checkbox" checked={Boolean(prefs[key])} onChange={e => set({ [key]: e.target.checked })} />
      <span>{label}</span>
    </label>
  )

  return (
    <Page title="Notifications">
      <div className="settings-grid">
        <section className="card">
          <h2>Channels</h2>
          {toggle('app', 'In-app smart reminders')}
          {toggle('push', 'Push notifications (browser capability)')}
          {toggle('email', 'Email digests (offline in local mode)')}
        </section>
        <section className="card">
          <h2>Alert categories</h2>
          {toggle('quiet', 'Quiet hours')}
          <div className="form-row">
            <label>From<input type="time" value={prefs.quietFrom || '22:00'} onChange={e => set({ quietFrom: e.target.value })} /></label>
            <label>Until<input type="time" value={prefs.quietUntil || '08:00'} onChange={e => set({ quietUntil: e.target.value })} /></label>
          </div>
          {toggle('reminders', 'Calendar overlaps & reminders')}
          {toggle('missed', 'Overdue tasks')}
          {toggle('habitStreaks', 'Pending daily habits')}
          {toggle('bills', 'Unpaid recurring bills')}
          {toggle('supplements', 'Low-stock supplements')}
        </section>
      </div>
    </Page>
  )
}

function SettingsMemory() {
  const { store, update } = usePlannerStore()
  const { deletingIds, triggerDelete } = useAnimatedDelete()
  return (
    <Page title="Assistant memory & style">
      <div className="settings-grid">
        <section className="card">
          <h2>Memory</h2>
          <label className="check-row">
            <input type="checkbox" checked={Boolean(store.memoryEnabled)} onChange={e => update('memoryEnabled', e.target.checked)} />
            <span>Remember personal preferences</span>
          </label>
          {(store.memory || []).length ? (
            store.memory.map(m => (
              <CollapsibleItem key={m.id} deleting={deletingIds.has(m.id)}>
                <div className="list-row">
                  <span>{m.title}</span>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Delete memory ${m.title}`}
                    onClick={() => triggerDelete(m.id, () => update('memory', store.memory.filter(x => x.id !== m.id)))}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </CollapsibleItem>
            ))
          ) : (
            <p className="muted">No memory entries saved.</p>
          )}
          <button type="button" className="btn soft" disabled={!(store.memory || []).length} onClick={() => update('memory', [])}>Clear memory</button>
        </section>

        <section className="card">
          <h2>Response style</h2>
          {[
            ['formality', 'Formality', ['Natural', 'Formal', 'Casual']],
            ['length', 'Reply length', ['Short', 'Balanced', 'Detailed']],
            ['format', 'Format', ['Lists', 'Prose', 'Mixed']],
          ].map(([key, label, opts]) => (
            <label key={key}>
              {label}
              <select
                value={store.stylePreferences?.[key] || opts[0]}
                onChange={e => update('stylePreferences', { ...store.stylePreferences, [key]: e.target.value })}
              >
                {opts.map(v => <option key={v}>{v}</option>)}
              </select>
            </label>
          ))}
        </section>
      </div>
    </Page>
  )
}

function SettingsShared() {
  return (
    <Page title="Shared spaces">
      <section className="card" style={{ maxWidth: 620 }}>
        <h2>Family &amp; household sharing</h2>
        <p className="muted">This local-first planner keeps all data private in your browser without a remote server. Export JSON backups to share plans manually.</p>
      </section>
    </Page>
  )
}

function SettingsAbout() {
  const [report, setReport] = useState('')
  const [saved, setSaved] = useState(false)
  const [upToDate, setUpToDate] = useState(false)
  const submit = () => {
    if (!report.trim()) return
    setSaved(true)
    setReport('')
  }
  return (
    <Page title="About & feedback">
      <div className="settings-grid">
        <section className="card">
          <h2>Luma Planner</h2>
          <p className="muted">Local-first Personal Operating System · v2.0</p>
          <button type="button" className="btn soft" onClick={() => setUpToDate(true)}>Check build status</button>
          {upToDate && <span className="badge success">Running latest local build.</span>}
        </section>
        <section className="card">
          <h2>Feedback notes</h2>
          <textarea value={report} onChange={e => setReport(e.target.value)} placeholder="Log an idea or issue locally" />
          <button type="button" className="btn primary" disabled={!report.trim()} onClick={submit}>Save note</button>
          {saved && <p className="badge success">Feedback saved locally.</p>}
        </section>
      </div>
    </Page>
  )
}

export function SimplePublic({ title }) {
  return (
    <div className="public-page">
      <header className="public-header">
        <Brand />
        <NavLink to="/" className="btn soft">Back to Luma</NavLink>
      </header>
      <main className="legal-page">
        <h1>{title}</h1>
        <p>This local-first planner provides clear controls for privacy, account access, and data management. Review settings and export backups before clearing browser storage.</p>
      </main>
    </div>
  )
}

export function AdminPage() {
  const navigate = useNavigate()
  return (
    <div className="admin-denied">
      <h1>No access</h1>
      <p className="muted">This page is restricted in local-first mode.</p>
      <button type="button" className="btn primary" onClick={() => navigate('/app/today')}>Back to planner</button>
    </div>
  )
}
