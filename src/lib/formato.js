// Fechas y dinero, siempre en hora LOCAL del teléfono (antes se usaba UTC y
// después de las 21 h la app creía que ya era "mañana").

const pad = (n) => String(n).padStart(2, '0')

export function hoyISO() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function mesActualISO() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`
}

export function sumarMeses(mesISO, delta) {
  const [a, m] = mesISO.split('-').map(Number)
  const d = new Date(a, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export function nombreMes(mesISO) {
  const [a, m] = mesISO.split('-')
  return `${MESES[Number(m) - 1]} ${a}`
}

// Acepta "2026-12-04" (fecha sola) o un timestamp con zona horaria.
export function aFecha(valor) {
  if (!valor) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [a, m, d] = valor.split('-').map(Number)
    return new Date(a, m - 1, d)
  }
  const d = new Date(valor)
  return Number.isNaN(d.getTime()) ? null : d
}

export function fechaCorta(valor) {
  const d = aFecha(valor)
  return d ? d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined }) : ''
}

export function fechaLarga(valor) {
  const d = aFecha(valor)
  return d ? d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }) : ''
}

export function hora(valor) {
  const d = aFecha(valor)
  return d ? d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) : ''
}

export function diaYMes(valor) {
  const d = aFecha(valor)
  if (!d) return { dia: '', mes: '' }
  return { dia: d.getDate(), mes: MESES[d.getMonth()].slice(0, 3) }
}

// Hace cuánto: "hoy", "ayer", "hace 3 días", o la fecha.
export function relativo(valor) {
  const d = aFecha(valor)
  if (!d) return ''
  const hoy = aFecha(hoyISO())
  const dia = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const diff = Math.round((hoy - dia) / 86400000)
  if (diff === 0) return 'hoy'
  if (diff === 1) return 'ayer'
  if (diff > 1 && diff < 7) return `hace ${diff} días`
  if (diff === -1) return 'mañana'
  if (diff < -1 && diff > -7) return `en ${-diff} días`
  return fechaCorta(valor)
}

// <input type="datetime-local"> da "2026-12-13T19:00" SIN zona horaria; la base
// lo guardaba como si fuera UTC (3 h corrido en Argentina). Lo convertimos a ISO real.
export function localAISO(valorLocal) {
  if (!valorLocal) return null
  const d = new Date(valorLocal)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

export function isoALocal(iso) {
  const d = aFecha(iso)
  if (!d) return ''
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const fmtDinero = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 2 })

export function dinero(n) {
  return fmtDinero.format(Number(n) || 0)
}

export function normalizar(texto) {
  return (texto ?? '').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export function iniciales(nombre) {
  const partes = (nombre ?? '?').trim().split(/\s+/)
  return ((partes[0]?.[0] ?? '?') + (partes[1]?.[0] ?? '')).toUpperCase()
}
