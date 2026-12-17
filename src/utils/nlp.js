import { addDays, toDateKey } from './dates.js'

const CATEGORY_MAP = {
  work: 'Work',
  personal: 'Personal',
  health: 'Health',
  home: 'Home',
  finance: 'Home',
  study: 'Work',
}

export function parseNaturalTaskInput(raw, referenceDate = new Date()) {
  const input = (raw || '').trim()
  if (!input) {
    return {
      title: '',
      date: toDateKey(referenceDate),
      time: '',
      priority: 'Medium',
      category: 'Personal',
      estimatedMinutes: 30,
      focusLevel: 'Light',
      tags: [],
    }
  }

  let working = input
  const todayKey = toDateKey(referenceDate)
  let date = todayKey
  let time = ''
  let priority = 'Medium'
  let category = 'Personal'
  let estimatedMinutes = 30
  let focusLevel = 'Light'
  const tags = []

  // Extract priority markers: !high, !med, !medium, !low, or words urgent/asap
  working = working.replace(/!(high|medium|med|low)\b/gi, (_, p) => {
    const low = p.toLowerCase()
    priority = low === 'high' ? 'High' : low === 'low' ? 'Low' : 'Medium'
    return ' '
  })

  if (/\b(urgent|asap|critical)\b/i.test(working)) {
    priority = 'High'
  }

  // Extract hashtags for category or tags: #work, #health, #home, #personal, #deep
  working = working.replace(/#([a-z0-9_-]+)/gi, (_, tag) => {
    const lower = tag.toLowerCase()
    if (CATEGORY_MAP[lower]) {
      category = CATEGORY_MAP[lower]
    } else if (lower === 'deep') {
      focusLevel = 'Deep'
    } else if (lower === 'quick') {
      focusLevel = 'Quick'
    } else {
      tags.push(lower)
    }
    return ' '
  })

  // Extract duration like 45m, 1.5h, 2h, 30min
  working = working.replace(/\b(\d+(?:\.\d+)?)\s*(min|mins|m|hr|hrs|h)\b/gi, (_, num, unit) => {
    const val = Number(num)
    if (!Number.isNaN(val) && val > 0) {
      estimatedMinutes = unit.toLowerCase().startsWith('h') ? Math.round(val * 60) : Math.round(val)
      if (estimatedMinutes >= 45) focusLevel = 'Deep'
      else if (estimatedMinutes <= 15) focusLevel = 'Quick'
    }
    return ' '
  })

  // Extract relative date: today, tomorrow, next week, or weekday names
  if (/\btomorrow\b/i.test(working)) {
    date = addDays(todayKey, 1)
    working = working.replace(/\btomorrow\b/gi, ' ')
  } else if (/\btoday\b/i.test(working)) {
    date = todayKey
    working = working.replace(/\btoday\b/gi, ' ')
  } else if (/\bnext week\b/i.test(working)) {
    date = addDays(todayKey, 7)
    working = working.replace(/\bnext week\b/gi, ' ')
  } else {
    const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
    const dayRegex = new RegExp(`\\b(?:on\\s+)?(${weekdays.join('|')})\\b`, 'i')
    const match = working.match(dayRegex)
    if (match) {
      const targetIdx = weekdays.indexOf(match[1].toLowerCase())
      const ref = new Date(`${todayKey}T12:00:00`)
      const currentIdx = ref.getDay()
      let delta = targetIdx - currentIdx
      if (delta <= 0) delta += 7
      date = addDays(todayKey, delta)
      working = working.replace(dayRegex, ' ')
    }
  }

  // Extract time: "at 3pm", "at 14:30", "3:30pm", "9am"
  working = working.replace(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i, (_, hStr, mStr, ap) => {
    let h = Number(hStr)
    const m = Number(mStr || '0')
    if (ap.toLowerCase() === 'pm' && h < 12) h += 12
    if (ap.toLowerCase() === 'am' && h === 12) h = 0
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
    }
    return ' '
  })

  if (!time) {
    working = working.replace(/\bat\s+(\d{1,2}):(\d{2})\b/i, (_, hStr, mStr) => {
      const h = Number(hStr)
      const m = Number(mStr)
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      }
      return ' '
    })
  }

  const cleanedTitle = working.replace(/\s+/g, ' ').replace(/^[\s,-]+|[\s,-]+$/g, '').trim()

  return {
    title: cleanedTitle || input,
    date,
    time,
    priority,
    category,
    estimatedMinutes,
    focusLevel,
    tags,
  }
}
