import { useState } from 'react'
import { Lock, Pencil, PenLine, Star } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos, useTiempoReal } from '../lib/datos'
import { hoyISO, relativo } from '../lib/formato'
import { subirImagen } from '../lib/imagenes'
import { Avatar, Campo, ErrorCarga, Esqueleto, Hoja, Interruptor, SelectorFoto, Vacio, useToast } from './ui'
import { StarRatingDisplay, StarRatingInput } from './StarRating'
import Interacciones, { cargarInteracciones } from './Interacciones'

const TABLAS = { reacciones: 'resena_reacciones', comentarios: 'resena_comentarios', fk: 'resena_id' }

export default function ResenasLibro({ libroId }) {
  const { perfil } = usePerfil()
  const toast = useToast()
  const [form, setForm] = useState(null)
  const [foto, setFoto] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const { datos, cargando, error, recargar } = useDatos(async () => {
    const resenas = await q(
      supabase.from('resenas').select('*, perfiles(nombre)').eq('libro_id', libroId).order('fecha_publicacion', { ascending: false })
    )
    const extra = await cargarInteracciones(resenas.map((r) => r.id), TABLAS)
    return { resenas, ...extra }
  }, [libroId])

  useTiempoReal(`resenas-${libroId}`, ['resenas', 'resena_reacciones', 'resena_comentarios'], recargar)

  if (cargando) return <Esqueleto filas={3} />
  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />

  const { resenas, reacciones, comentarios } = datos
  const mia = resenas.find((r) => r.integrante_id === perfil?.id)
  const promedio = resenas.length ? resenas.reduce((a, r) => a + Number(r.calificacion), 0) / resenas.length : null

  function abrirForm() {
    setForm({
      calificacion: Number(mia?.calificacion ?? 4),
      comentario: mia?.comentario ?? '',
      fecha_publicacion: mia?.fecha_publicacion ?? hoyISO(),
      es_publico: mia?.es_publico ?? true,
      foto_url: mia?.foto_url ?? null
    })
  }

  async function guardar(e) {
    e.preventDefault()
    setGuardando(true)
    try {
      const foto_url = foto ? await subirImagen('resenas', foto, perfil.id, `resena-${libroId}`) : form.foto_url
      const { error } = await supabase.from('resenas').upsert(
        {
          libro_id: libroId,
          integrante_id: perfil.id,
          calificacion: Math.round(form.calificacion * 10) / 10,
          comentario: form.comentario.trim() || null,
          fecha_publicacion: form.fecha_publicacion,
          es_publico: form.es_publico,
          foto_url
        },
        { onConflict: 'libro_id,integrante_id' }
      )
      if (error) throw error
      toast.ok(mia ? 'Reseña actualizada' : 'Reseña publicada ✨')
      setForm(null)
      setFoto(null)
      recargar()
    } catch (err) {
      toast.error(err)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="pila">
      {promedio != null && (
        <section className="tarjeta resumen-resenas">
          <strong className="promedio-grande">{promedio.toFixed(1)}</strong>
          <div>
            <StarRatingDisplay valor={promedio} size={18} mostrarNumero={false} />
            <span className="texto-suave texto-chico">
              {resenas.length} {resenas.length === 1 ? 'reseña' : 'reseñas'}
            </span>
          </div>
        </section>
      )}

      <button className={`btn ${mia ? 'btn-secundario' : 'btn-primario'} btn-ancho`} onClick={abrirForm}>
        {mia ? <Pencil size={16} /> : <PenLine size={18} />} {mia ? 'Editar mi reseña' : 'Escribir mi reseña'}
      </button>

      {resenas.length === 0 ? (
        <Vacio icono={Star} titulo="Todavía no hay reseñas">
          Cuando termines el libro, contale al club qué te pareció.
        </Vacio>
      ) : (
        resenas.map((r) => (
          <article key={r.id} className="tarjeta publicacion">
            <header className="publicacion-cabecera">
              <Avatar nombre={r.perfiles?.nombre} size={34} />
              <div className="fila-texto">
                <strong>{r.perfiles?.nombre ?? 'Alguien'}</strong>
                <span className="texto-suave texto-chico">
                  {relativo(r.fecha_publicacion)}
                  {!r.es_publico && (
                    <>
                      {' '}· <Lock size={11} /> Privada
                    </>
                  )}
                </span>
              </div>
            </header>
            <StarRatingDisplay valor={Number(r.calificacion)} />
            {r.comentario && <p className="publicacion-texto">{r.comentario}</p>}
            {r.foto_url && <img src={r.foto_url} alt="" className="publicacion-foto" loading="lazy" decoding="async" />}
            {r.es_publico && (
              <Interacciones
                itemId={r.id}
                tablas={TABLAS}
                reacciones={reacciones.filter((x) => x.resena_id === r.id)}
                comentarios={comentarios.filter((x) => x.resena_id === r.id)}
                onCambio={recargar}
              />
            )}
          </article>
        ))
      )}

      <Hoja abierta={!!form} onCerrar={() => { setForm(null); setFoto(null) }} titulo={mia ? 'Mi reseña' : 'Nueva reseña'}>
        {form && (
          <form className="form" onSubmit={guardar}>
            <Campo etiqueta="Mi calificación">
              <StarRatingInput valor={form.calificacion} onChange={(v) => setForm({ ...form, calificacion: v })} />
            </Campo>
            <Campo etiqueta="¿Qué te pareció?">
              <textarea rows={5} value={form.comentario} onChange={(e) => setForm({ ...form, comentario: e.target.value })} maxLength={5000} />
            </Campo>
            <Interruptor activo={form.es_publico} onCambiar={(v) => setForm({ ...form, es_publico: v })}>
              {form.es_publico ? 'Pública: el club la ve y puede comentar' : 'Privada: solo vos la ves'}
            </Interruptor>
            <Campo etiqueta="Fecha">
              <input type="date" value={form.fecha_publicacion} onChange={(e) => setForm({ ...form, fecha_publicacion: e.target.value })} />
            </Campo>
            <SelectorFoto archivo={foto} onCambiar={setFoto} actual={form.foto_url} />
            <button className="btn btn-primario btn-grande" disabled={guardando}>
              {guardando ? 'Guardando…' : mia ? 'Guardar cambios' : 'Publicar reseña'}
            </button>
          </form>
        )}
      </Hoja>
    </div>
  )
}
