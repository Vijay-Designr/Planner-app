import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { toDateKey } from '../utils/dates.js'
import { createEmptyData, createSeedData, hydrateStore } from '../utils/seedData.js'

const STORAGE_KEY = 'luma-planner-v1'
const StoreContext = createContext(null)

export function uid(prefix = 'item') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

export function StoreProvider({ children }) {
  const [store, setStore] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return saved ? hydrateStore(JSON.parse(saved)) : createSeedData()
    } catch {
      return createSeedData()
    }
  })
  const [past, setPast] = useState([])
  const [future, setFuture] = useState([])
  const [toasts, setToasts] = useState([])
  const [activeTimerTaskId, setActiveTimerTaskId] = useState(null)
  const storeRef = useRef(store)
  storeRef.current = store

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
    } catch {
      // ignore storage quota errors
    }
  }, [store])

  useEffect(() => {
    const theme = store.appearance?.theme || 'light'
    const resolved =
      theme === 'dark'
        ? 'dark'
        : theme === 'light'
          ? 'light'
          : window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
    document.documentElement.dataset.theme = resolved
    document.documentElement.dataset.textSize = store.appearance?.textSize || 'normal'
    document.documentElement.dataset.motion = store.appearance?.reduceMotion ? 'reduced' : 'normal'
  }, [store.appearance])

  const notify = useCallback((message, action = null) => {
    const id = uid('toast')
    setToasts(prev => [...prev.slice(-3), { id, message, action }])
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id))
    }, 4200)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  const commit = useCallback((updater, recordHistory = true) => {
    setStore(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      if (recordHistory) {
        setPast(p => [...p.slice(-24), prev])
        setFuture([])
      }
      return next
    })
  }, [])

  const update = useCallback((key, value, recordHistory = true) => {
    commit(prev => ({
      ...prev,
      [key]: typeof value === 'function' ? value(prev[key]) : value,
    }), recordHistory)
  }, [commit])

  const undo = useCallback(() => {
    setPast(p => {
      if (!p.length) return p
      const previous = p[p.length - 1]
      setFuture(f => [storeRef.current, ...f.slice(0, 24)])
      setStore(previous)
      notify('Undid last change')
      return p.slice(0, -1)
    })
  }, [notify])

  const redo = useCallback(() => {
    setFuture(f => {
      if (!f.length) return f
      const next = f[0]
      setPast(p => [...p.slice(-24), storeRef.current])
      setStore(next)
      notify('Redid change')
      return f.slice(1)
    })
  }, [notify])

  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo])

  const applyProposal = useCallback((proposal) => {
    if (!proposal?.items?.length) return 0
    const selected = proposal.items.filter(i => i.selected !== false)
    if (!selected.length) return 0

    commit(prev => {
      let next = { ...prev }
      const today = toDateKey()
      for (const item of selected) {
        const p = item.payload || {}
        if (item.kind === 'Task') {
          const newTask = {
            id: uid('task'),
            title: p.title || 'New task',
            date: p.date || today,
            time: p.time || '',
            category: p.category || 'Personal',
            priority: p.priority || 'Medium',
            done: false,
            status: 'Active',
            repeat: 'None',
            estimatedMinutes: p.estimatedMinutes || 30,
            actualMinutes: 0,
            focusLevel: p.focusLevel || 'Light',
            goalId: p.goalId || '',
            tags: p.tags || [],
            subtasks: [],
            blockedBy: [],
          }
          next = { ...next, tasks: [newTask, ...(next.tasks || [])] }
          if (newTask.category === 'Work') {
            next = { ...next, work: [{ ...newTask, project: 'Core' }, ...(next.work || [])] }
          }
        } else if (item.kind === 'RescheduleTask' && p.taskId) {
          next = {
            ...next,
            tasks: (next.tasks || []).map(t => (t.id === p.taskId ? { ...t, date: p.date || today } : t)),
          }
        } else if (item.kind === 'Event') {
          next = {
            ...next,
            events: [
              ...(next.events || []),
              {
                id: uid('event'),
                title: p.title || 'Focus block',
                date: p.date || today,
                time: p.time || '09:00',
                durationMinutes: Number(p.durationMinutes || 45),
                bufferMinutes: 0,
                category: p.category || 'Focus',
                repeat: 'None',
                notes: 'Scheduled via Assistant',
              },
            ],
          }
        } else if (item.kind === 'Habit') {
          next = {
            ...next,
            habits: [
              ...(next.habits || []),
              {
                id: uid('habit'),
                title: p.title || 'New habit',
                category: p.category || 'Wellness',
                difficulty: p.difficulty || 'Easy',
                cue: '',
                plannedWeekdays: p.plannedWeekdays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                done: {},
                skipped: {},
                goalId: '',
              },
            ],
          }
        } else if (item.kind === 'Grocery') {
          next = {
            ...next,
            groceries: [
              ...(next.groceries || []),
              {
                id: uid('grocery'),
                title: p.title || 'Item',
                done: false,
                date: p.date || today,
                kind: 'list',
                quantity: '1',
                category: p.category || 'Produce',
                estimatedCost: 0,
                list: 'Groceries',
              },
            ],
          }
        } else if (item.kind === 'Expense') {
          next = {
            ...next,
            expenses: [
              {
                id: uid('expense'),
                title: p.title || 'Expense',
                amount: Number(p.amount || 0),
                category: p.category || 'Other',
                date: p.date || today,
                person: 'You',
              },
              ...(next.expenses || []),
            ],
          }
        } else if (item.kind === 'Goal') {
          next = {
            ...next,
            goals: [
              ...(next.goals || []),
              {
                id: uid('goal'),
                title: p.title || 'New goal',
                category: p.category || 'Personal',
                priority: 'Medium',
                done: false,
                dueDate: '',
                color: p.color || 'Cobalt',
                manualProgress: 0,
                progressMode: 'auto',
                linkedTaskIds: [],
                linkedHabitIds: [],
                steps: [],
                journal: [],
                note: '',
              },
            ],
          }
        } else if (item.kind === 'Note') {
          next = {
            ...next,
            notes: [
              {
                id: uid('note'),
                title: p.title || 'Untitled Note',
                body: p.body || '',
                folder: p.folder || 'Journal',
                tags: p.tags || [],
                pinned: false,
                favorite: false,
                mode: 'Text',
                dayNoteDate: p.dayNoteDate || null,
                updatedAt: new Date().toISOString(),
              },
              ...(next.notes || []),
            ],
          }
        }
      }
      return next
    })

    notify(`Applied ${selected.length} change${selected.length === 1 ? '' : 's'}`)
    return selected.length
  }, [commit, notify])

  const resetToSample = useCallback(() => {
    commit(createSeedData())
    notify('Sample planner data restored')
  }, [commit, notify])

  const clearAllData = useCallback(() => {
    commit(createEmptyData())
    notify('All planner data cleared')
  }, [commit, notify])

  return (
    <StoreContext.Provider
      value={{
        store,
        update,
        commit,
        undo,
        redo,
        canUndo: past.length > 0,
        canRedo: future.length > 0,
        toasts,
        notify,
        dismissToast,
        applyProposal,
        activeTimerTaskId,
        setActiveTimerTaskId,
        resetToSample,
        clearAllData,
      }}
    >
      {children}
    </StoreContext.Provider>
  )
}

export function usePlannerStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('usePlannerStore must be used inside StoreProvider')
  return ctx
}
