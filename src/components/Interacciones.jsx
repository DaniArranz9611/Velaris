import { useState } from 'react'
import { Heart, MessageCircle, Send, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q } from '../lib/datos'
import { relativo } from '../lib/formato'
import { Avatar, useToast } from './ui'

// Trae reacciones y comentarios de varias publicaciones en 2 consultas.
export async function cargarInteracciones(ids, { reacciones, comentarios, fk }) {
  if (!ids.length) return { reacciones: [], comentarios: [] }
  const [r, c] = await Promise.all([
    q(supabase.from(reacciones).select('id, integrante_id, ' + fk).in(fk, ids)),
    q(supabase.from(comentarios).select('id, integrante_id, comentario, created_at, perfiles(nombre), ' + fk).in(fk, ids).order('created_at', { ascending: true }))
  ])
  return { reacciones: r, comentarios: c }
}

// Corazón + comentarios de una publicación. Actualización optimista: el corazón
// cambia al instante y, si falla, vuelve atrás.
export default function Interacciones({ itemId, tablas, reacciones, comentarios, onCambio }) {
  const { perfil } = usePerfil()
  const toast = useToast()
  const [abiertos, setAbiertos] = useState(false)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [optimista, setOptimista] = useState(null) // null | true | false

  const mia = reacciones.find((r) => r.integrante_id === perfil?.id)
  const reaccione = optimista ?? !!mia
  const total = reacciones.length + (optimista === true && !mia ? 1 : 0) - (optimista === false && mia ? 1 : 0)

  async function reaccionar() {
    const nuevo = !reaccione
    setOptimista(nuevo)
    const { error } = nuevo
      ? await supabase.from(tablas.reacciones).insert({ [tablas.fk]: itemId, integrante_id: perfil.id })
      : await supabase.from(tablas.reacciones).delete().eq(tablas.fk, itemId).eq('integrante_id', perfil.id)
    if (error && !/duplicate/i.test(error.message)) toast.error(error)
    await onCambio()
    setOptimista(null)
  }

  async function comentar(e) {
    e.preventDefault()
    const limpio = texto.trim()
    if (!limpio) return
    setEnviando(true)
    const { error } = await supabase.from(tablas.comentarios).insert({ [tablas.fk]: itemId, integrante_id: perfil.id, comentario: limpio })
    setEnviando(false)
    if (error) return toast.error(error)
    setTexto('')
    onCambio()
  }

  async function borrar(id) {
    const { error } = await supabase.from(tablas.comentarios).delete().eq('id', id)
    if (error) return toast.error(error)
    onCambio()
  }

  return (
    <div className="interacciones">
      <div className="interacciones-botones">
        <button className={`btn-reaccion ${reaccione ? 'activo' : ''}`} onClick={reaccionar} aria-pressed={reaccione} aria-label="Me gusta">
          <Heart size={17} fill={reaccione ? 'currentColor' : 'none'} /> {total > 0 && total}
        </button>
        <button className={`btn-reaccion ${abiertos ? 'activo-suave' : ''}`} onClick={() => setAbiertos(!abiertos)} aria-expanded={abiertos}>
          <MessageCircle size={17} /> {comentarios.length > 0 ? comentarios.length : 'Comentar'}
        </button>
      </div>

      {abiertos && (
        <div className="comentarios">
          {comentarios.map((c) => (
            <div key={c.id} className="comentario">
              <Avatar nombre={c.perfiles?.nombre} size={26} />
              <div className="comentario-burbuja">
                <span className="comentario-autora">
                  {c.perfiles?.nombre ?? 'Alguien'} <span className="texto-suave">· {relativo(c.created_at)}</span>
                </span>
                <p>{c.comentario}</p>
              </div>
              {c.integrante_id === perfil?.id && (
                <button className="btn-icono btn-icono-chico" onClick={() => borrar(c.id)} aria-label="Borrar comentario">
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
          <form className="comentar" onSubmit={comentar}>
            <input placeholder="Escribí un comentario…" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} />
            <button className="btn-icono btn-enviar" disabled={enviando || !texto.trim()} aria-label="Enviar">
              <Send size={17} />
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
