import { useState } from 'react'
import { Plus, Pencil, Trash2, Lock, Globe2, NotebookPen } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos } from '../lib/datos'
import { fechaCorta, hoyISO } from '../lib/formato'
import { subirImagen } from '../lib/imagenes'
import { Campo, ErrorCarga, Esqueleto, Hoja, Interruptor, SelectorFoto, Vacio, useConfirmar, useToast } from './ui'
import { StarRatingDisplay, StarRatingInput } from './StarRating'

// Libros que cada una lee por su cuenta, fuera del club.
export default function JournalPersonal() {
  const { perfil } = usePerfil()
  const toast = useToast()
  const confirmar = useConfirmar()
  const [form, setForm] = useState(null)
  const [foto, setFoto] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const { datos, cargando, error, recargar } = useDatos(
    () =>
      q(
        supabase
          .from('libro_journal_personal')
          .select('*')
          .eq('integrante_id', perfil.id)
          .order('fecha_publicacion', { ascending: false })
      ),
    [perfil?.id]
  )

  async function guardar(e) {
    e.preventDefault()
    setGuardando(true)
    try {
      const foto_url = foto ? await subirImagen('resenas', foto, perfil.id, 'journal') : form.foto_url ?? null
      const campos = {
        titulo: form.titulo.trim(),
        autor: form.autor.trim() || null,
        calificacion: Math.round(form.calificacion * 10) / 10,
        comentario: form.comentario.trim() || null,
        fecha_publicacion: form.fecha_publicacion,
        es_publico: form.es_publico,
        foto_url
      }
      const { error } = form.id
        ? await supabase.from('libro_journal_personal').update(campos).eq('id', form.id)
        : await supabase.from('libro_journal_personal').insert({ ...campos, integrante_id: perfil.id })
      if (error) throw error
      toast.ok(form.id ? 'Guardado' : 'Agregado a tu journal')
      setForm(null)
      setFoto(null)
      recargar()
    } catch (err) {
      toast.error(err)
    } finally {
      setGuardando(false)
    }
  }

  async function borrar(l) {
    if (!(await confirmar({ titulo: `¿Quitar "${l.titulo}" de tu journal?` }))) return
    const { error } = await supabase.from('libro_journal_personal').delete().eq('id', l.id)
    if (error) return toast.error(error)
    recargar()
  }

  if (cargando) return <Esqueleto filas={2} />
  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />

  return (
    <div className="pila">
      <p className="texto-suave texto-chico">Libros que leíste por tu cuenta, fuera del club. Por defecto solo los ves vos.</p>
      <button
        className="btn btn-primario btn-ancho"
        onClick={() => setForm({ titulo: '', autor: '', calificacion: 4, comentario: '', fecha_publicacion: hoyISO(), es_publico: false })}
      >
        <Plus size={18} /> Agregar lectura
      </button>

      {datos.length === 0 ? (
        <Vacio icono={NotebookPen} titulo="Tu journal está vacío" />
      ) : (
        datos.map((l) => (
          <article key={l.id} className="tarjeta publicacion">
            <header className="publicacion-cabecera">
              <div className="fila-texto">
                <strong className="titulo-libro-chico">{l.titulo}</strong>
                <span className="texto-suave texto-chico">
                  {l.autor && `${l.autor} · `}
                  {fechaCorta(l.fecha_publicacion)} · {l.es_publico ? <><Globe2 size={11} /> Pública</> : <><Lock size={11} /> Privada</>}
                </span>
              </div>
              <div className="acciones-chicas">
                <button
                  className="btn-icono btn-icono-chico"
                  onClick={() => setForm({ ...l, autor: l.autor ?? '', comentario: l.comentario ?? '', calificacion: Number(l.calificacion) || 4 })}
                  aria-label="Editar"
                >
                  <Pencil size={15} />
                </button>
                <button className="btn-icono btn-icono-chico" onClick={() => borrar(l)} aria-label="Eliminar">
                  <Trash2 size={15} />
                </button>
              </div>
            </header>
            {l.calificacion && <StarRatingDisplay valor={Number(l.calificacion)} size={14} />}
            {l.comentario && <p className="publicacion-texto">{l.comentario}</p>}
            {l.foto_url && <img src={l.foto_url} alt="" className="publicacion-foto" loading="lazy" decoding="async" />}
          </article>
        ))
      )}

      <Hoja abierta={!!form} onCerrar={() => { setForm(null); setFoto(null) }} titulo={form?.id ? 'Editar lectura' : 'Nueva lectura'}>
        {form && (
          <form className="form" onSubmit={guardar}>
            <Campo etiqueta="Título">
              <input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} required autoFocus maxLength={200} />
            </Campo>
            <Campo etiqueta="Autor/a">
              <input value={form.autor} onChange={(e) => setForm({ ...form, autor: e.target.value })} placeholder="Opcional" maxLength={200} />
            </Campo>
            <Campo etiqueta="Mi calificación">
              <StarRatingInput valor={form.calificacion} onChange={(v) => setForm({ ...form, calificacion: v })} />
            </Campo>
            <Campo etiqueta="¿Qué te pareció?">
              <textarea rows={3} value={form.comentario} onChange={(e) => setForm({ ...form, comentario: e.target.value })} maxLength={5000} />
            </Campo>
            <Campo etiqueta="Fecha">
              <input type="date" value={form.fecha_publicacion} onChange={(e) => setForm({ ...form, fecha_publicacion: e.target.value })} />
            </Campo>
            <Interruptor activo={form.es_publico} onCambiar={(v) => setForm({ ...form, es_publico: v })}>
              {form.es_publico ? 'Visible para el club' : 'Solo yo la veo'}
            </Interruptor>
            <SelectorFoto archivo={foto} onCambiar={setFoto} actual={form.foto_url} />
            <button className="btn btn-primario btn-grande" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
          </form>
        )}
      </Hoja>
    </div>
  )
}
