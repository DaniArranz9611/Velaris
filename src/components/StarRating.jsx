import { Star } from 'lucide-react'

// 5 estrellas con relleno parcial (soporta decimales tipo 4.1, 4.5...).
export function StarRatingDisplay({ valor, size = 16, mostrarNumero = true }) {
  const v = Number(valor) || 0
  return (
    <span className="estrellas" aria-label={`${v.toFixed(1)} de 5 estrellas`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className="estrella" style={{ width: size, height: size }}>
          <Star size={size} className="estrella-base" />
          <span className="estrella-relleno" style={{ width: `${Math.max(0, Math.min(100, (v - i) * 100))}%` }}>
            <Star size={size} fill="currentColor" />
          </span>
        </span>
      ))}
      {mostrarNumero && <span className="estrellas-numero">{v.toFixed(1)}</span>}
    </span>
  )
}

// Calificación de 0.5 a 5 con un decimal.
export function StarRatingInput({ valor, onChange }) {
  return (
    <div className="estrellas-input">
      <StarRatingDisplay valor={valor} size={26} />
      <input
        type="range"
        min={0.5}
        max={5}
        step={0.1}
        value={valor}
        aria-label="Calificación"
        style={{ '--valor': `${((valor - 0.5) / 4.5) * 100}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
}
