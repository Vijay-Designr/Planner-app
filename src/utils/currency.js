export const CURRENCIES = [
  { code: 'USD', name: 'US Dollar', symbol: '$', locale: 'en-US', decimals: 2 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', locale: 'en-IN', decimals: 2 },
  { code: 'EUR', name: 'Euro', symbol: '€', locale: 'de-DE', decimals: 2 },
  { code: 'GBP', name: 'British Pound', symbol: '£', locale: 'en-GB', decimals: 2 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', locale: 'ja-JP', decimals: 0 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', locale: 'en-AE', decimals: 2 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', locale: 'en-CA', decimals: 2 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', locale: 'en-AU', decimals: 2 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', locale: 'en-SG', decimals: 2 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', locale: 'de-CH', decimals: 2 },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$', locale: 'en-NZ', decimals: 2 },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩', locale: 'ko-KR', decimals: 0 },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr', locale: 'sv-SE', decimals: 2 },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$', locale: 'pt-BR', decimals: 2 },
  { code: 'MXN', name: 'Mexican Peso', symbol: 'MX$', locale: 'es-MX', decimals: 2 },
]

export function getCurrencyInfo(code = 'USD') {
  const upper = String(code || 'USD').toUpperCase()
  return CURRENCIES.find(c => c.code === upper) || CURRENCIES[0]
}

export function formatCurrency(amount, currencyCode = 'USD', options = {}) {
  const info = getCurrencyInfo(currencyCode)
  const numeric = Number(amount || 0)
  const safeVal = Number.isFinite(numeric) ? numeric : 0
  const decimals = options.decimals !== undefined ? options.decimals : info.decimals
  const absVal = Math.abs(safeVal)

  let formatted = ''
  try {
    formatted = new Intl.NumberFormat(info.locale, {
      style: 'currency',
      currency: info.code,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(options.signed ? absVal : safeVal)
  } catch {
    formatted = `${info.symbol}${(options.signed ? absVal : safeVal).toFixed(decimals)}`
  }

  if (options.signed) {
    if (safeVal > 0) return `+${formatted}`
    if (safeVal < 0) return `-${formatted}`
  }
  return formatted
}

export function filterCurrencies(query = '') {
  const q = query.trim().toLowerCase()
  if (!q) return CURRENCIES
  return CURRENCIES.filter(c =>
    c.code.toLowerCase().includes(q) ||
    c.name.toLowerCase().includes(q) ||
    c.symbol.toLowerCase().includes(q),
  )
}
