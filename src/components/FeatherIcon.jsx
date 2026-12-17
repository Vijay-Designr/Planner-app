import { icons } from 'feather-icons'
import { createElement } from 'react'

const PARSED_CACHE = new Map()

const ATTR_MAP = {
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  class: 'className',
}

function parseFeatherContents(name) {
  if (PARSED_CACHE.has(name)) return PARSED_CACHE.get(name)
  const icon = icons[name]
  if (!icon || !icon.contents) return []

  const nodes = []
  const tagRe = /<(path|circle|rect|line|polyline|polygon|ellipse)\b([^>]*?)(?:\/>|><\/\1>)/g
  let match
  let idx = 0
  while ((match = tagRe.exec(icon.contents)) !== null) {
    const tag = match[1]
    const rawAttrs = match[2] || ''
    const props = { key: `${name}-${idx++}` }
    const attrRe = /([a-zA-Z0-9-]+)="([^"]*)"/g
    let attrMatch
    while ((attrMatch = attrRe.exec(rawAttrs)) !== null) {
      const attrName = ATTR_MAP[attrMatch[1]] || attrMatch[1]
      props[attrName] = attrMatch[2]
    }
    nodes.push(createElement(tag, props))
  }
  PARSED_CACHE.set(name, nodes)
  return nodes
}

export function FeatherIcon({
  name,
  size = 16,
  strokeWidth = 1.65,
  className = '',
  style,
  'aria-hidden': ariaHidden = true,
  ...rest
}) {
  const children = parseFeatherContents(name)
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`feather feather-${name} ${className}`.trim()}
      style={style}
      aria-hidden={ariaHidden}
      {...rest}
    >
      {children}
    </svg>
  )
}

function makeIcon(name) {
  return function IconComponent(props) {
    return <FeatherIcon name={name} {...props} />
  }
}

export const Activity = makeIcon('activity')
export const AlertCircle = makeIcon('alert-circle')
export const AlertTriangle = makeIcon('alert-triangle')
export const ArrowDown = makeIcon('arrow-down')
export const ArrowUp = makeIcon('arrow-up')
export const ArrowUpRight = makeIcon('arrow-up-right')
export const Award = makeIcon('award')
export const BarChart2 = makeIcon('bar-chart-2')
export const Bell = makeIcon('bell')
export const BookOpen = makeIcon('book-open')
export const Bookmark = makeIcon('bookmark')
export const Briefcase = makeIcon('briefcase')
export const Calendar = makeIcon('calendar')
export const Check = makeIcon('check')
export const CheckCircle = makeIcon('check-circle')
export const CheckSquare = makeIcon('check-square')
export const ChevronLeft = makeIcon('chevron-left')
export const ChevronRight = makeIcon('chevron-right')
export const ChevronsLeft = makeIcon('chevrons-left')
export const ChevronsRight = makeIcon('chevrons-right')
export const Clock = makeIcon('clock')
export const Compass = makeIcon('compass')
export const DollarSign = makeIcon('dollar-sign')
export const Edit3 = makeIcon('edit-3')
export const Eye = makeIcon('eye')
export const EyeOff = makeIcon('eye-off')
export const Feather = makeIcon('feather')
export const FileText = makeIcon('file-text')
export const Globe = makeIcon('globe')
export const Grid = makeIcon('grid')
export const Heart = makeIcon('heart')
export const Home = makeIcon('home')
export const ImageIcon = makeIcon('image')
export const Layout = makeIcon('layout')
export const Link2 = makeIcon('link-2')
export const Maximize2 = makeIcon('maximize-2')
export const Menu = makeIcon('menu')
export const MessageCircle = makeIcon('message-circle')
export const Pause = makeIcon('pause')
export const Play = makeIcon('play')
export const Plus = makeIcon('plus')
export const RefreshCw = makeIcon('refresh-cw')
export const RotateCcw = makeIcon('rotate-ccw')
export const RotateCw = makeIcon('rotate-cw')
export const Search = makeIcon('search')
export const Settings = makeIcon('settings')
export const Shield = makeIcon('shield')
export const ShoppingBag = makeIcon('shopping-bag')
export const ShoppingCart = makeIcon('shopping-cart')
export const Sidebar = makeIcon('sidebar')
export const Sliders = makeIcon('sliders')
export const Star = makeIcon('star')
export const Sun = makeIcon('sun')
export const Target = makeIcon('target')
export const Trash2 = makeIcon('trash-2')
export const TrendingUp = makeIcon('trending-up')
export const User = makeIcon('user')
export const X = makeIcon('x')
export const Zap = makeIcon('zap')
