import { useState } from 'react'
import { Check } from 'lucide-react'
import { TEMAS, guardarTema, temaGuardado } from '../lib/temas'

export default function SelectorTema() {
  const [activo, setActivo] = useState(() => temaGuardado().nombre)

  return (
    <div className="temas">
      {TEMAS.map((t) => (
        <button
          key={t.nombre}
          className={`tema ${activo === t.nombre ? 'activo' : ''}`}
          style={{ '--t-noche': t.noche, '--t-acento': t.acento }}
          onClick={() => {
            guardarTema(t)
            setActivo(t.nombre)
          }}
          aria-pressed={activo === t.nombre}
        >
          <span className="tema-muestra">{activo === t.nombre && <Check size={14} />}</span>
          <span className="tema-nombre">{t.etiqueta ?? t.nombre}</span>
        </button>
      ))}
    </div>
  )
}
