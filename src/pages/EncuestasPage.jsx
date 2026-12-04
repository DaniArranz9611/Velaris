import { useState } from 'react'
import { BarChart3, Plus, Trash2, X, Lock, LockOpen, Check } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos, useTiempoReal } from '../lib/datos'
import { relativo } from '../lib/formato'
import { Cabecera, Campo, ErrorCarga, Esqueleto, Hoja, Vacio, useConfirmar, useToast } from '../components/ui'

export default function EncuestasPage() {
  const { perfil, puede, esAdmin } = usePerfil()
  const toast = useToast()
  const confirmar = useConfirmar()
  const puedeCrear = puede('encuestas', 'editar')
  const [form, setForm] = useState(null)
  const [votando, setVotando] = useState(null)

  const { datos, cargando, error, recargar } = useDatos(
    () =>
      q(
        supabase
          .from('encuestas')
          .select('*, opciones_encuesta(id, texto, created_at, votos_encuesta(id, integrante_id, perfiles(nombre)))')
          .order('created_at', { ascending: false })
      ),
    []
  )

  useTiempoReal('encuestas', ['encuestas', 'opciones_encuesta', 'votos_encuesta'], recargar)

  async function crear(e) {
    e.preventDefault()
    const opciones = form.opciones.map((o) => o.trim()).filter(Boolean)
    if (opciones.length < 2) return toast.error('Agregá al menos dos opciones.')
    const { data: encuesta, error } = await supabase.from('encuestas').insert({ pregunta: form.pregunta.trim(), creado_por: perfil.id }).select().single()
    if (error) return toast.error(error)
    const { error: e2 } = await supabase.from('opciones_encuesta').insert(opciones.map((texto) => ({ encuesta_id: encuesta.id, texto })))
    if (e2) {
      await supabase.from('encuestas').delete().eq('id', encuesta.id)
      return toast.error(e2)
    }
    toast.ok('Encuesta publicada')
    setForm(null)
    recargar()
  }

  async function votar(encuesta, opcionId) {
    if (encuesta.cerrada) return
    setVotando(opcionId)
    const { error } = await supabase
      .from('votos_encuesta')
      .upsert({ encuesta_id: encuesta.id, opcion_id: opcionId, integrante_id: perfil.id }, { onConflict: 'encuesta_id,integrante_id' })
    setVotando(null)
    if (error) return toast.error(error)
    recargar()
  }

  async function alternarCierre(encuesta) {
    const { error } = await supabase.from('encuestas').update({ cerrada: !encuesta.cerrada }).eq('id', encuesta.id)
    if (error) return toast.error(error)
    toast.ok(encuesta.cerrada ? 'Encuesta reabierta' : 'Encuesta cerrada')
    recargar()
  }

  async function borrar(encuesta) {
    if (!(await confirmar({ titulo: '¿Eliminar esta encuesta?', mensaje: encuesta.pregunta }))) return
    const { error } = await supabase.from('encuestas').delete().eq('id', encuesta.id)
    if (error) return toast.error(error)
    recargar()
  }

  return (
    <div className="pagina">
      <Cabecera
        icono={BarChart3}
        titulo="Encuestas"
        subtitulo="Decidimos juntas"
        accion={
          puedeCrear && (
            <button className="btn btn-primario btn-chico" onClick={() => setForm({ pregunta: '', opciones: ['', ''] })}>
              <Plus size={16} /> Encuesta
            </button>
          )
        }
      />

      {error && <ErrorCarga mensaje={error} onReintentar={recargar} />}

      {cargando ? (
        <Esqueleto filas={2} alto={200} />
      ) : !datos ? null : datos.length === 0 ? (
        <Vacio icono={BarChart3} titulo="Sin encuestas">
          ¿Qué leemos el mes que viene? Preguntale al club.
        </Vacio>
      ) : (
        datos.map((enc) => {
          const opciones = [...enc.opciones_encuesta].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
          const total = opciones.reduce((a, o) => a + o.votos_encuesta.length, 0)
          const miVoto = opciones.find((o) => o.votos_encuesta.some((v) => v.integrante_id === perfil?.id))?.id
          const maximo = Math.max(0, ...opciones.map((o) => o.votos_encuesta.length))
          const esMia = enc.creado_por === perfil?.id || esAdmin
          const mostrarResultados = !!miVoto || enc.cerrada

          return (
            <article key={enc.id} className={`tarjeta encuesta ${enc.cerrada ? 'encuesta-cerrada' : ''}`}>
              <header className="encuesta-cabecera">
                <div className="fila-texto">
                  <h3>{enc.pregunta}</h3>
                  <span className="texto-suave texto-chico">
                    {total} {total === 1 ? 'voto' : 'votos'} · {relativo(enc.created_at)}
                    {enc.cerrada && ' · Cerrada'}
                  </span>
                </div>
                {esMia && (
                  <div className="acciones-chicas">
                    <button className="btn-icono btn-icono-chico" onClick={() => alternarCierre(enc)} aria-label={enc.cerrada ? 'Reabrir' : 'Cerrar votación'} title={enc.cerrada ? 'Reabrir' : 'Cerrar votación'}>
                      {enc.cerrada ? <LockOpen size={15} /> : <Lock size={15} />}
                    </button>
                    <button className="btn-icono btn-icono-chico" onClick={() => borrar(enc)} aria-label="Eliminar">
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </header>

              <div className="opciones">
                {opciones.map((o) => {
                  const votos = o.votos_encuesta.length
                  const pct = total ? Math.round((votos / total) * 100) : 0
                  const ganadora = enc.cerrada && votos === maximo && votos > 0
                  return (
                    <div key={o.id}>
                      <button
                        className={`opcion ${miVoto === o.id ? 'elegida' : ''} ${ganadora ? 'ganadora' : ''}`}
                        onClick={() => votar(enc, o.id)}
                        disabled={enc.cerrada || votando}
                      >
                        {mostrarResultados && <span className="opcion-barra" style={{ width: `${pct}%` }} />}
                        <span className="opcion-texto">
                          {miVoto === o.id && <Check size={15} />} {o.texto}
                        </span>
                        {mostrarResultados && <span className="opcion-pct">{pct}%</span>}
                      </button>
                      {mostrarResultados && votos > 0 && (
                        <span className="opcion-votantes">{o.votos_encuesta.map((v) => v.perfiles?.nombre).filter(Boolean).join(', ')}</span>
                      )}
                    </div>
                  )
                })}
              </div>
              {!mostrarResultados && <p className="texto-suave texto-chico">Votá para ver los resultados.</p>}
            </article>
          )
        })
      )}

      <Hoja abierta={!!form} onCerrar={() => setForm(null)} titulo="Nueva encuesta">
        {form && (
          <form className="form" onSubmit={crear}>
            <Campo etiqueta="Pregunta">
              <input value={form.pregunta} onChange={(e) => setForm({ ...form, pregunta: e.target.value })} required autoFocus maxLength={300} placeholder="¿Qué leemos en enero?" />
            </Campo>
            <span className="campo-etiqueta">Opciones</span>
            {form.opciones.map((o, i) => (
              <div key={i} className="opcion-editar">
                <input
                  value={o}
                  onChange={(e) => setForm({ ...form, opciones: form.opciones.map((x, j) => (j === i ? e.target.value : x)) })}
                  placeholder={`Opción ${i + 1}`}
                  maxLength={200}
                />
                {form.opciones.length > 2 && (
                  <button type="button" className="btn-icono" onClick={() => setForm({ ...form, opciones: form.opciones.filter((_, j) => j !== i) })} aria-label="Quitar opción">
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
            <button type="button" className="btn-texto" onClick={() => setForm({ ...form, opciones: [...form.opciones, ''] })}>
              <Plus size={14} /> Agregar opción
            </button>
            <button className="btn btn-primario btn-grande">Publicar encuesta</button>
          </form>
        )}
      </Hoja>
    </div>
  )
}
