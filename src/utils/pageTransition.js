export const PAGE_TRANSITION_TIMING = {
  mainSwapMs: 530,
  mainTotalMs: 1260,
  mainLayerCount: 3,
  mainStaggerMs: 65,
  subExitMs: 130,
  subEnterMs: 220,
}

const PRIMARY_SECTION_PREFIXES = [
  { key: 'overview', prefixes: ['/app/dashboard'] },
  { key: 'day', prefixes: ['/app/today', '/app/tasks', '/app/calendar', '/app/work', '/app/timer'] },
  { key: 'health', prefixes: ['/app/habits', '/app/care', '/app/supplements', '/app/fitness'] },
  { key: 'home-money', prefixes: ['/app/groceries', '/app/money', '/app/goals'] },
  { key: 'notes', prefixes: ['/app/notebook', '/app/vision', '/app/assistant'] },
  { key: 'settings', prefixes: ['/settings'] },
]

export function isPathActive(currentPathname, targetPath) {
  if (!currentPathname || !targetPath) return false
  return currentPathname === targetPath || currentPathname.startsWith(`${targetPath}/`)
}

export function getPrimarySection(pathname) {
  if (!pathname) return null
  if (pathname === '/') return 'root'
  for (const section of PRIMARY_SECTION_PREFIXES) {
    if (section.prefixes.some(prefix => isPathActive(pathname, prefix))) {
      return section.key
    }
  }
  if (pathname.startsWith('/app/')) return 'day'
  return 'public'
}

/**
 * Classifies a route change into Level 1 ('main'), Level 2 ('sub'), or 'none'.
 * - Level 1 ('main'): Switching between primary navigation sections or entering/exiting Settings.
 * - Level 2 ('sub'): Navigating between sub-pages within the same section or inside Settings.
 */
export function classifyNavigationTransition({
  currentPathname,
  nextPathname,
  reduceMotion = false,
  isInitial = false,
}) {
  if (reduceMotion || isInitial) return 'none'
  if (!nextPathname || !currentPathname) return 'none'
  if (currentPathname === '/' || nextPathname === '/') return 'none'
  if (currentPathname === nextPathname) return 'none'

  const fromSection = getPrimarySection(currentPathname)
  const toSection = getPrimarySection(nextPathname)

  if (!fromSection || !toSection || fromSection === 'root' || toSection === 'root') {
    return 'none'
  }

  return fromSection === toSection ? 'sub' : 'main'
}

/**
 * Pure decision helper determining whether the Level 1 layered rectangular transition
 * should run for a route change.
 */
export function shouldTriggerPageTransition(args) {
  return classifyNavigationTransition(args) === 'main'
}

export function prefersReducedMotion(storeReduceMotion = false) {
  if (storeReduceMotion) return true
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  return false
}
