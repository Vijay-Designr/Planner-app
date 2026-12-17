export function toDateKey(date = new Date()) {
  const d = typeof date === 'string' ? new Date(date + (date.length === 10 ? 'T00:00:00' : '')) : new Date(date)
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(dateKey, delta) {
  const d = new Date(`${dateKey}T12:00:00`)
  d.setDate(d.getDate() + delta)
  return toDateKey(d)
}

export function getWeekdayShort(dateKey) {
  const d = new Date(`${dateKey}T12:00:00`)
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return names[d.getDay()]
}

export function getWeekDays(anchorDate = new Date(), weekStart = 'Mon') {
  const anchor = new Date(anchorDate)
  const day = anchor.getDay()
  const diff = weekStart === 'Sun' ? -day : (day === 0 ? -6 : 1 - day)
  const start = new Date(anchor)
  start.setDate(anchor.getDate() + diff)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return {
      date: d,
      key: toDateKey(d),
      weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()],
      dayNum: d.getDate(),
    }
  })
}

export function timeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null
  const match = timeStr.match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (h < 0 || h > 23 || m < 0 || m > 59) return null
  return h * 60 + m
}

export function minutesToTime(totalMinutes) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)))
  const h = Math.floor(clamped / 60)
  const m = clamped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatTimeDisplay(timeStr, format = '12h') {
  const mins = timeToMinutes(timeStr)
  if (mins === null) return timeStr || ''
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (format === '24h') return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  const period = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 || 12
  return `${h12}:${String(m).padStart(2, '0')} ${period}`
}

export function detectConflicts(events = [], dateKey = null) {
  const dayEvents = (dateKey ? events.filter(e => e.date === dateKey) : events)
    .map(e => {
      const start = timeToMinutes(e.time)
      if (start === null) return null
      const duration = Number(e.durationMinutes || 60)
      const buffer = Number(e.bufferMinutes || 0)
      return { ...e, start, end: start + duration + buffer }
    })
    .filter(Boolean)
    .sort((a, b) => a.start - b.start)

  const conflicts = []
  for (let i = 0; i < dayEvents.length; i++) {
    for (let j = i + 1; j < dayEvents.length; j++) {
      if (dayEvents[j].date !== dayEvents[i].date) continue
      if (dayEvents[j].start < dayEvents[i].end) {
        conflicts.push({
          date: dayEvents[i].date,
          first: dayEvents[i],
          second: dayEvents[j],
          overlapMinutes: Math.min(dayEvents[i].end, dayEvents[j].end) - dayEvents[j].start,
        })
      }
    }
  }
  return conflicts
}

export function findFreeSlots(events = [], dateKey, options = {}) {
  const dayStart = timeToMinutes(options.dayStart || '08:00') ?? 480
  const dayEnd = timeToMinutes(options.dayEnd || '20:00') ?? 1200
  const minMinutes = Number(options.minMinutes || 30)

  const busy = events
    .filter(e => e.date === dateKey)
    .map(e => {
      const start = timeToMinutes(e.time)
      if (start === null) return null
      const dur = Number(e.durationMinutes || 60)
      const buf = Number(e.bufferMinutes || 0)
      return [Math.max(dayStart, start), Math.min(dayEnd, start + dur + buf)]
    })
    .filter(Boolean)
    .sort((a, b) => a[0] - b[0])

  const merged = []
  for (const interval of busy) {
    if (!merged.length || interval[0] > merged[merged.length - 1][1]) {
      merged.push([...interval])
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], interval[1])
    }
  }

  const slots = []
  let cursor = dayStart
  for (const [start, end] of merged) {
    if (start - cursor >= minMinutes) {
      slots.push({
        start: minutesToTime(cursor),
        end: minutesToTime(start),
        durationMinutes: start - cursor,
      })
    }
    cursor = Math.max(cursor, end)
  }
  if (dayEnd - cursor >= minMinutes) {
    slots.push({
      start: minutesToTime(cursor),
      end: minutesToTime(dayEnd),
      durationMinutes: dayEnd - cursor,
    })
  }
  return slots
}

export function daysBetween(fromKey, toKey) {
  const a = new Date(`${fromKey}T12:00:00`)
  const b = new Date(`${toKey}T12:00:00`)
  return Math.round((b.getTime() - a.getTime()) / 86400000)
}
