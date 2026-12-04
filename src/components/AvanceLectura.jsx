import { useEffect, useRef, useState } from 'react'
import { Lock, Globe, FlagOff, Check } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos, useTiempoReal } from '../lib/datos'
import { Avatar, ErrorCarga, Esqueleto, Vacio, useToast } from './ui'

const ESTADOS = [
  { valor: 'por_leer', etiqueta: 'Por empezar' },
  { valor: 'leyendo', etiqueta: 'Leyendo' },
  { valor: 'leido', etiqueta: 'Terminado' },
  { valor: 'abandonada', etiqueta: 'Abandonado' }
]

export default function AvanceLectura({ libroId }) {
  const { perfil } = usePerfil()
  const toast = useToast()
  const [mio, setMio] = useState({ porcentaje: 0, estado_personal: 'leyendo', es_publico: true })
  const [guardado, setGuardado] = useState(false)
  const timer = useRef()

  const { datos, cargando, error, recargar } = useDatos(
    () =>
      q(
        supabase
          .from('avance_lectura')
          .select('id, integrante_id, porcentaje, estado_personal, es_publico, perfiles(nombre)')
          .eq('libro_id', libroId)
          .order('porcentaje', { ascending: false })
      ),
    [libroId]
  )

  useEffect(() => {
    const propio = datos?.find((a) => a.integrante_id === perfil?.id)
    if (propio) setMio({ porcentaje: propio.porcentaje, estado_personal: propio.estado_personal, es_publico: propio.es_publico })
  }, [datos, perfil?.id])

  useTiempoReal(`avance-${libroId}`, ['avance_lectura'], recargar)
  useEffect(() => () => clearTimeout(timer.current), [])

  async function guardar(cambios, inmediato = true) {
    const nuevo = { ...mio, ...cambios }
    if (cambios.porcentaje === 100 && nuevo.estado_personal === 'leyendo') nuevo.estado_personal = 'leido'
    if (cambios.estado_personal === 'leido') nuevo.porcentaje = 100
    setMio(nuevo)
    clearTimeout(timer.current)
    const enviar = async () => {
      const { error } = await supabase
        .from('avance_lectura')
        .upsert({ libro_id: libroId, integrante_id: perfil.id, ...nuevo }, { onConflict: 'libro_id,integrante_id' })
      if (error) return toast.error(error)
      setGuardado(true)
      setTimeout(() => setGuardado(false), 1500)
      recargar()
    }
    if (inmediato) enviar()
    else timer.current = setTimeout(enviar, 700)
  }

  if (cargando) return <Esqueleto filas={2} />
  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />

  const otras = (datos ?? []).filter((a) => a.integrante_id !== perfil?.id)

  return (
    <div className="pila">
      <section className="tarjeta">
        <div className="tarjeta-etiqueta">
          Mi lectura {guardado && <span className="guardado"><Check size={13} /> Guardado</span>}
        </div>

        <div className="chips">
          {ESTADOS.map((e) => (
            <button
              key={e.valor}
              className={`chip ${mio.estado_personal === e.valor ? 'activo' : ''}`}
              onClick={() => guardar({ estado_personal: e.valor })}
            >
              {e.etiqueta}
            </button>
          ))}
        </div>

        {mio.estado_personal === 'abandonada' ? (
          <p className="texto-suave texto-chico">
            <FlagOff size={13} /> Marcaste este libro como abandonado. No cuenta para el promedio del club.
          </p>
        ) : (
          <div className="deslizador">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={mio.porcentaje}
              aria-label="Mi progreso"
              style={{ '--valor': `${mio.porcentaje}%` }}
              onChange={(e) => guardar({ porcentaje: Number(e.target.value) }, false)}
            />
            <strong className="deslizador-valor">{mio.porcentaje}%</strong>
          </div>
        )}

        <button className="btn-texto" onClick={() => guardar({ es_publico: !mio.es_publico })}>
          {mio.es_publico ? <Globe size={14} /> : <Lock size={14} />}
          {mio.es_publico ? 'Visible para el club' : 'Solo yo lo veo'}
        </button>
      </section>

      <section className="tarjeta">
        <div className="tarjeta-etiqueta">El club</div>
        {otras.length === 0 ? (
          <Vacio>Nadie más marcó su avance todavía.</Vacio>
        ) : (
          <ul className="lista-avances">
            {otras.map((a) => (
              <li key={a.id}>
                <Avatar nombre={a.perfiles?.nombre} size={32} />
                <div className="avance-info">
                  <span>{a.perfiles?.nombre ?? 'Sin nombre'}</span>
                  {a.estado_personal === 'abandonada' ? (
                    <span className="texto-suave texto-chico">
                      <FlagOff size={12} /> Lo abandonó
                    </span>
                  ) : (
                    <div className="barra barra-fina">
                      <div className="barra-relleno" style={{ width: `${a.porcentaje}%` }} />
                    </div>
                  )}
                </div>
                <strong className="avance-pct">{a.estado_personal === 'abandonada' ? '' : `${a.porcentaje}%`}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
