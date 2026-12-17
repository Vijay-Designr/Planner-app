import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { usePlannerStore } from '../context/StoreContext.jsx'
import {
  PAGE_TRANSITION_TIMING,
  classifyNavigationTransition,
  prefersReducedMotion,
} from '../utils/pageTransition.js'
import { Feather } from './FeatherIcon.jsx'

const PageTransitionContext = createContext(null)

export function PageTransitionProvider({ children }) {
  const actualLocation = useLocation()
  const { store } = usePlannerStore()
  const [displayLocation, setDisplayLocation] = useState(actualLocation)
  // { level: 'main' | 'sub', phase: 'active' | 'exiting' | 'entering', id: number } | null
  const [transitionState, setTransitionState] = useState(null)

  const stateRef = useRef(null)
  const swappedRef = useRef(false)
  const transitionIdRef = useRef(0)
  const displayPathRef = useRef(actualLocation.pathname)
  const latestLocationRef = useRef(actualLocation)
  const queuedLocationRef = useRef(null)
  const timersRef = useRef([])

  const reduceMotion = prefersReducedMotion(Boolean(store.appearance?.reduceMotion))
  latestLocationRef.current = actualLocation

  const clearTimers = () => {
    timersRef.current.forEach(t => clearTimeout(t))
    timersRef.current = []
  }

  useEffect(() => clearTimers, [])

  useEffect(() => {
    const startMainCycle = (targetLoc) => {
      clearTimers()
      queuedLocationRef.current = null
      swappedRef.current = false
      const nextId = transitionIdRef.current + 1
      transitionIdRef.current = nextId
      const nextState = { level: 'main', phase: 'active', id: nextId }
      stateRef.current = nextState
      setTransitionState(nextState)

      const swapTimer = setTimeout(() => {
        swappedRef.current = true
        const commitLoc = latestLocationRef.current || targetLoc
        displayPathRef.current = commitLoc.pathname
        setDisplayLocation(commitLoc)
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
        }
      }, PAGE_TRANSITION_TIMING.mainSwapMs)

      const doneTimer = setTimeout(() => {
        stateRef.current = null
        swappedRef.current = false
        setTransitionState(null)
        const queued = queuedLocationRef.current
        if (queued && queued.pathname !== displayPathRef.current) {
          queuedLocationRef.current = null
          dispatchRouteTransition(queued)
        }
      }, PAGE_TRANSITION_TIMING.mainTotalMs)

      timersRef.current.push(swapTimer, doneTimer)
    }

    const startSubCycle = (targetLoc) => {
      clearTimers()
      queuedLocationRef.current = null
      swappedRef.current = false
      const nextId = transitionIdRef.current + 1
      transitionIdRef.current = nextId
      const exitState = { level: 'sub', phase: 'exiting', id: nextId }
      stateRef.current = exitState
      setTransitionState(exitState)

      const swapTimer = setTimeout(() => {
        swappedRef.current = true
        const commitLoc = latestLocationRef.current || targetLoc
        displayPathRef.current = commitLoc.pathname
        setDisplayLocation(commitLoc)
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
        }
        const enterState = { level: 'sub', phase: 'entering', id: nextId }
        stateRef.current = enterState
        setTransitionState(enterState)

        const doneTimer = setTimeout(() => {
          stateRef.current = null
          swappedRef.current = false
          setTransitionState(null)
          const queued = queuedLocationRef.current
          if (queued && queued.pathname !== displayPathRef.current) {
            queuedLocationRef.current = null
            dispatchRouteTransition(queued)
          }
        }, PAGE_TRANSITION_TIMING.subEnterMs)

        timersRef.current.push(doneTimer)
      }, PAGE_TRANSITION_TIMING.subExitMs)

      timersRef.current.push(swapTimer)
    }

    const dispatchRouteTransition = (loc) => {
      const currentPathname = displayPathRef.current
      const nextPathname = loc.pathname
      const level = classifyNavigationTransition({
        currentPathname,
        nextPathname,
        reduceMotion,
        isInitial: false,
      })

      if (level === 'main') {
        startMainCycle(loc)
      } else if (level === 'sub') {
        startSubCycle(loc)
      } else {
        clearTimers()
        queuedLocationRef.current = null
        stateRef.current = null
        swappedRef.current = false
        setTransitionState(null)
        displayPathRef.current = nextPathname
        setDisplayLocation(loc)
      }
    }

    const currentPathname = displayPathRef.current
    const nextPathname = actualLocation.pathname

    if (currentPathname === nextPathname) {
      if (!stateRef.current) {
        setDisplayLocation(actualLocation)
      }
      return
    }

    const level = classifyNavigationTransition({
      currentPathname,
      nextPathname,
      reduceMotion,
      isInitial: false,
    })

    if (level === 'none') {
      clearTimers()
      queuedLocationRef.current = null
      stateRef.current = null
      swappedRef.current = false
      setTransitionState(null)
      displayPathRef.current = nextPathname
      setDisplayLocation(actualLocation)
      return
    }

    if (stateRef.current) {
      // Escalate to Level 1 main transition immediately if a sub-transition was in progress and user clicked a primary nav item
      if (stateRef.current.level === 'sub' && level === 'main') {
        startMainCycle(actualLocation)
        return
      }
      if (!swappedRef.current) {
        // Coalesce rapid clicks before the swap moment
        return
      }
      // Queue one follow-up transition cleanly if triggered during the exit reveal
      queuedLocationRef.current = actualLocation
      return
    }

    dispatchRouteTransition(actualLocation)
  }, [actualLocation, reduceMotion])

  return (
    <PageTransitionContext.Provider
      value={{
        actualLocation,
        displayLocation,
        transitionState,
        isTransitioning: Boolean(transitionState),
      }}
    >
      {children}
    </PageTransitionContext.Provider>
  )
}

export function usePageTransition() {
  const ctx = useContext(PageTransitionContext)
  const fallbackLocation = useLocation()
  return ctx || {
    actualLocation: fallbackLocation,
    displayLocation: fallbackLocation,
    transitionState: null,
    isTransitioning: false,
  }
}

export function PageTransitionStage({ hasSubNav = false, isSettings = false, children }) {
  const { transitionState } = usePageTransition()
  const showMainOverlay = transitionState?.level === 'main'
  const subPhase = transitionState?.level === 'sub' ? transitionState.phase : 'idle'

  return (
    <div
      className={`page-transition-stage ${hasSubNav ? 'has-sub-nav' : ''}`.trim()}
      data-transition-level={transitionState?.level || 'none'}
      data-testid="page-transition-stage"
    >
      <div
        className={`page-transition-content ${isSettings ? 'is-settings-view' : ''} ${subPhase !== 'idle' ? `sub-${subPhase}` : ''}`.trim()}
        data-sub-phase={subPhase}
        data-testid="page-transition-content"
      >
        {children}
      </div>
      {showMainOverlay && <MainRectTransitionOverlay key={transitionState.id} />}
    </div>
  )
}

function MainRectTransitionOverlay() {
  return (
    <div
      className="page-transition-stage-overlay"
      aria-hidden="true"
      data-testid="page-transition-overlay"
    >
      <div className="page-rect-layer rect-lead" data-testid="page-transition-layer" />
      <div className="page-rect-layer rect-trail" data-testid="page-transition-layer" />
      <div className="page-rect-layer rect-main" data-testid="page-transition-main-rect">
        <div className="page-rect-brand" data-testid="page-transition-brand">
          <span className="page-transition-mark">
            <Feather size={22} />
          </span>
          <span className="page-transition-wordmark">Luma Planner</span>
        </div>
      </div>
    </div>
  )
}
