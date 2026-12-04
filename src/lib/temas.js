// Temas de color. Los nombres son los mismos de antes para que cada una
// conserve el que ya tenía elegido.
export const TEMAS = [
  { nombre: 'Dorado', etiqueta: 'Velaris', noche: '#0d1b3e', acento: '#d4af6a' },
  { nombre: 'Rosa nocturno', noche: '#3b1730', acento: '#e08fb0' },
  { nombre: 'Esmeralda', noche: '#0f2f24', acento: '#4fbf8b' },
  { nombre: 'Violeta', noche: '#251a3d', acento: '#b083e0' },
  { nombre: 'Océano', noche: '#0b2942', acento: '#5eb8d9' },
  { nombre: 'Negro elegante', noche: '#121212', acento: '#d4af37' },
  { nombre: 'Vino tinto', noche: '#3a0f1f', acento: '#d68fa5' },
  { nombre: 'Bosque profundo', noche: '#10241a', acento: '#7bc79e' },
  { nombre: 'Grafito', noche: '#202225', acento: '#9fb4c7' },
  { nombre: 'Atardecer', noche: '#3a1a0d', acento: '#e8975a' }
]

const CLAVE = 'velaris-tema'

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const aHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
const mezclar = (a, b, t) => aHex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t))
const alfa = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`

export function aplicarTema(tema) {
  const r = document.documentElement.style
  const fondo = mezclar(tema.noche, '#000000', 0.5)
  r.setProperty('--noche', tema.noche)
  r.setProperty('--fondo', fondo)
  r.setProperty('--superficie', mezclar(tema.noche, '#ffffff', 0.055))
  r.setProperty('--superficie-2', mezclar(tema.noche, '#ffffff', 0.1))
  r.setProperty('--superficie-3', mezclar(tema.noche, '#ffffff', 0.16))
  r.setProperty('--acento', tema.acento)
  r.setProperty('--acento-claro', mezclar(tema.acento, '#ffffff', 0.35))
  r.setProperty('--acento-suave', alfa(tema.acento, 0.14))
  r.setProperty('--acento-borde', alfa(tema.acento, 0.35))
  r.setProperty('--sobre-acento', mezclar(tema.noche, '#000000', 0.55))
  r.setProperty('--barra', alfa(mezclar(tema.noche, '#000000', 0.35), 0.86))
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fondo)
}

export function temaGuardado() {
  try {
    return TEMAS.find((t) => t.nombre === localStorage.getItem(CLAVE)) ?? TEMAS[0]
  } catch {
    return TEMAS[0]
  }
}

export function guardarTema(tema) {
  aplicarTema(tema)
  try {
    localStorage.setItem(CLAVE, tema.nombre)
  } catch {
    /* modo privado: no pasa nada */
  }
}
