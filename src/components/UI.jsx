import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Feather, Plus, Trash2, X } from './FeatherIcon.jsx'

export function Brand({ small = false }) {
  return (
    <span className={`brand ${small ? 'small' : ''}`}>
      <span className="brand-mark" aria-hidden="true">
        <Feather size={small ? 14 : 17} />
      </span>
      <span className="brand-label">Luma Planner</span>
    </span>
  )
}

export function Page({ title, subtitle, actions, children }) {
  return (
    <div className="page">
      <header className="page-heading">
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </header>
      {children}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, text, action, onAction }) {
  return (
    <div className="empty-state">
      {Icon && <Icon size={26} aria-hidden="true" />}
      <h3>{title}</h3>
      <p>{text}</p>
      {action && onAction && (
        <button type="button" className="btn primary" onClick={onAction}>
          <Plus size={15} aria-hidden="true" />
          {action}
        </button>
      )}
    </div>
  )
}

export function ProgressBar({ value = 0, tone = 'accent', label }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div
      className="progress-track"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label || 'Progress'}
    >
      <div className={`progress-fill ${tone}`} style={{ width: `${clamped}%` }} />
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Sliding Active Indicator Hook & SegmentedTabs                              */
/* -------------------------------------------------------------------------- */
export function useSlidingIndicator(containerRef, watchKey, selector = '.active') {
  const [pill, setPill] = useState({ left: 0, top: 0, width: 0, height: 0, visible: false })

  const measure = useCallback(() => {
    const container = containerRef.current
    if (!container) return
    const activeEl = container.querySelector(selector)
    if (!activeEl) {
      setPill(prev => (prev.visible ? { ...prev, visible: false } : prev))
      return
    }
    const left = activeEl.offsetLeft
    const top = activeEl.offsetTop
    const width = activeEl.offsetWidth
    const height = activeEl.offsetHeight
    setPill(prev => {
      if (
        prev.visible &&
        prev.left === left &&
        prev.top === top &&
        prev.width === width &&
        prev.height === height
      ) {
        return prev
      }
      return { left, top, width, height, visible: width > 0 && height > 0 }
    })
  }, [containerRef, selector])

  useLayoutEffect(() => {
    measure()
    let rafId = 0
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(() => measure())
    }
    return () => {
      if (rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId)
      }
    }
  }, [measure, watchKey])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined
    let ro = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measure())
      ro.observe(container)
      Array.from(container.children).forEach(child => ro.observe(child))
    }
    let cancelled = false
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) measure()
      })
    }
    window.addEventListener('resize', measure)
    return () => {
      cancelled = true
      ro?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [containerRef, measure, watchKey])

  return pill
}

export function SegmentedTabs({
  options = [],
  value,
  onChange,
  size = 'small',
  role = 'tablist',
  ariaLabel,
  className = '',
}) {
  const containerRef = useRef(null)
  const pill = useSlidingIndicator(containerRef, `${value}-${options.length}`)

  return (
    <div
      ref={containerRef}
      className={`segmented sliding-segmented ${size === 'small' ? 'small' : ''} ${className}`.trim()}
      role={role}
      aria-label={ariaLabel}
    >
      {pill.visible && (
        <span
          className="segmented-indicator"
          aria-hidden="true"
          style={{
            width: `${pill.width}px`,
            height: `${pill.height}px`,
            transform: `translate3d(${pill.left}px, ${pill.top}px, 0)`,
          }}
        />
      )}
      {options.map(opt => {
        const item = typeof opt === 'string' ? { value: opt, label: opt } : opt
        const isActive = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            role={role === 'tablist' ? 'tab' : undefined}
            aria-selected={role === 'tablist' ? isActive : undefined}
            aria-pressed={role !== 'tablist' ? isActive : undefined}
            className={isActive ? 'active' : ''}
            onClick={() => onChange(item.value)}
          >
            {item.icon && <item.icon size={14} aria-hidden="true" />}
            <span>{item.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Animated Checkmark & Collapsible Deletion Helpers                          */
/* -------------------------------------------------------------------------- */
export function AnimatedCheck({ checked = false, onToggle, ariaLabel, className = '' }) {
  return (
    <button
      type="button"
      className={`check ${checked ? 'done' : ''} ${className}`.trim()}
      aria-label={ariaLabel}
      aria-pressed={Boolean(checked)}
      onClick={onToggle}
    >
      <svg
        className={`check-svg ${checked ? 'checked' : ''}`}
        viewBox="0 0 24 24"
        width="13"
        height="13"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polyline points="20 6 9 17 4 12" />
      </svg>
    </button>
  )
}

export function useAnimatedDelete(delayMs = 190) {
  const [deletingIds, setDeletingIds] = useState(() => new Set())
  const timersRef = useRef(new Map())

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach(t => clearTimeout(t))
      timers.clear()
    }
  }, [])

  const triggerDelete = useCallback((id, callback) => {
    const reduced = typeof document !== 'undefined' && (
      document.documentElement.dataset.motion === 'reduced' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    )
    if (reduced) {
      callback()
      return
    }
    setDeletingIds(prev => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
    const timer = setTimeout(() => {
      timersRef.current.delete(id)
      callback()
      setDeletingIds(prev => {
        if (!prev.has(id)) return prev
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }, delayMs)
    timersRef.current.set(id, timer)
  }, [delayMs])

  return { deletingIds, triggerDelete }
}

export function CollapsibleItem({ deleting = false, className = '', children }) {
  return (
    <div className={`collapsible-row ${deleting ? 'is-deleting' : ''} ${className}`.trim()}>
      <div className="collapsible-row-inner">
        {children}
      </div>
    </div>
  )
}

export function TaskLine({ task, onToggle, onDelete, onSelect, selected, onSelectToggle, extraMeta, rightSlot }) {
  const [deleting, setDeleting] = useState(false)
  const timerRef = useRef(null)

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  const handleDelete = () => {
    if (!onDelete || deleting) return
    const reduced = typeof document !== 'undefined' && (
      document.documentElement.dataset.motion === 'reduced' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    )
    if (reduced) {
      onDelete()
      return
    }
    setDeleting(true)
    timerRef.current = setTimeout(() => {
      onDelete()
    }, 185)
  }

  return (
    <CollapsibleItem deleting={deleting}>
      <div className={`task-line ${task.done ? 'is-done' : ''}`}>
        {onSelectToggle && (
          <input
            type="checkbox"
            aria-label={`Select ${task.title}`}
            checked={Boolean(selected)}
            onChange={onSelectToggle}
            style={{ width: 16, height: 16, minHeight: 16, accentColor: 'var(--color-accent)', flexShrink: 0 }}
          />
        )}
        {onToggle && (
          <AnimatedCheck
            checked={Boolean(task.done)}
            ariaLabel={task.done ? `Mark "${task.title}" incomplete` : `Complete "${task.title}"`}
            onToggle={onToggle}
          />
        )}
        <button type="button" className="task-title" onClick={onSelect}>
          <b className={task.done ? 'strike' : ''}>{task.title}</b>
          {(task.date || task.priority || extraMeta) && (
            <span>
              {[task.date, task.time, task.priority, task.category, extraMeta].filter(Boolean).join(' · ')}
            </span>
          )}
        </button>
        {rightSlot}
        {onDelete && (
          <button
            type="button"
            className="icon-btn danger"
            aria-label={`Delete "${task.title}"`}
            onClick={handleDelete}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        )}
      </div>
    </CollapsibleItem>
  )
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <section className="dialog-card">
        <div className="dialog-heading">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label={`Close ${title}`} onClick={onClose}>
            <X size={17} aria-hidden="true" />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}

export function SurfaceCard({ variant = 'standard', className = '', as: Component = 'section', children, ...props }) {
  const variantClass = variant === 'standard' ? '' : variant
  return (
    <Component className={`card ${variantClass} ${className}`.trim()} {...props}>
      {children}
    </Component>
  )
}

export function TransitionPanel({ transitionKey, direction = 'forward', className = '', children }) {
  return (
    <div className="transition-shell">
      <div
        key={transitionKey}
        className={`motion-view ${className}`.trim()}
        data-dir={direction}
      >
        {children}
      </div>
    </div>
  )
}

export function ToastRegion({ toasts, onDismiss }) {
  if (!toasts.length) return null
  return (
    <div className="toast-region" aria-live="polite" aria-atomic="true">
      {toasts.map(t => (
        <div className="toast-item" key={t.id} role="status">
          <span>{t.message}</span>
          <button
            type="button"
            className="icon-btn"
            style={{ color: 'inherit', width: 26, height: 26 }}
            aria-label="Dismiss notification"
            onClick={() => onDismiss(t.id)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  )
}
