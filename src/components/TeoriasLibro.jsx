import { useState } from 'react'
import { Sparkles, EyeOff, Eye, Trash2, Pencil, Lock, Plus, Search } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos, useTiempoReal } from '../lib/datos'
import { hoyISO, normalizar, relativo } from '../lib/formato'
import { subirImagen } from '../lib/imagenes'
import { Avatar, Campo, ErrorCarga, Esqueleto, Hoja, Interruptor, SelectorFoto, Vacio, useConfirmar, useToast } from './ui'
import Interacciones, { cargarInteracciones } from './Interacciones'

const TABLAS = { reacciones: 'teoria_reacciones', comentarios: 'teoria_comentarios', fk: 'teoria_id' }
const VACIA = { titulo: '', contenido: '', spoiler: true, es_publico: true, fecha_publicacion: hoyISO() }

export default function TeoriasLibro({ libroId }) {
  const { perfil, esAdmin } = usePerfil()
  const toast = useToast()
  const confirmar = useConfirmar()
  const [form, setForm] = useState(null) // null | { ...teoria, id? }
  const [foto, setFoto] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [busqueda, setBusqueda] = useState('')

  const { datos, cargando, error, recargar } = useDatos(async () => {
    const teorias = await q(
      supabase
        .from('teorias')
        .select('*, perfiles(nombre)')
        .eq('libro_id', libroId)
        .order('fecha_publicacion', { ascending: false })
        .order('created_at', { ascending: false })
    )
    const extra = await cargarInteracciones(teorias.map((t) => t.id), TABLAS)
    return { teorias, ...extra }
  }, [libroId])

  useTiempoReal(`teorias-${libroId}`, ['teorias', 'teoria_reacciones', 'teoria_comentarios'], recargar)

  async function guardar(e) {
    e.preventDefault()
    setGuardando(true)
    try {
      const foto_url = foto ? await subirImagen('resenas', foto, perfil.id, `teoria-${libroId}`) : form.foto_url ?? null
      const campos = {
        titulo: form.titulo.trim(),
        contenido: form.contenido.trim(),
        spoiler: form.spoiler,
        es_publico: form.es_publico,
        fecha_publicacion: form.fecha_publicacion,
        foto_url
      }
      const { data, error } = form.id
        ? await supabase.from('teorias').update(campos).eq('id', form.id).select('id')
        : await supabase.from('teorias').insert({ ...campos, libro_id: libroId, integrante_id: perfil.id }).select('id')
      if (error) throw error
      if (!data?.length) throw new Error('Solo la autora puede editar esta teoría.')
      toast.ok(form.id ? 'Teoría actualizada' : 'Teoría publicada ✨')
      setForm(null)
      setFoto(null)
      recargar()
    } catch (err) {
      toast.error(err)
    } finally {
      setGuardando(false)
    }
  }

  async function borrar(t) {
    if (!(await confirmar({ titulo: '¿Eliminar esta teoría?', mensaje: t.titulo }))) return
    const { error } = await supabase.from('teorias').delete().eq('id', t.id)
    if (error) return toast.error(error)
    toast.ok('Teoría eliminada')
    recargar()
  }

  if (cargando) return <Esqueleto filas={3} />
  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />

  const { teorias, reacciones, comentarios } = datos
  const visibles = teorias.filter(
    (t) => !busqueda || normalizar(`${t.titulo} ${t.contenido} ${t.perfiles?.nombre}`).includes(normalizar(busqueda))
  )

  return (
    <div className="pila">
      <button className="btn btn-primario btn-ancho" onClick={() => setForm({ ...VACIA })}>
        <Plus size={18} /> Compartir una teoría
      </button>

      {teorias.length > 4 && (
        <label className="buscador">
          <Search size={16} />
          <input type="search" placeholder="Buscar teorías" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </label>
      )}

      {visibles.length === 0 ? (
        <Vacio icono={Sparkles} titulo={teorias.length ? 'Sin resultados' : 'Todavía no hay teorías'}>
          {teorias.length ? '' : '¿Qué creés que va a pasar? Sé la primera en contarlo.'}
        </Vacio>
      ) : (
        visibles.map((t) => (
          <TarjetaTeoria
            key={t.id}
            t={t}
            puedeEditar={t.integrante_id === perfil?.id || esAdmin}
            onEditar={() => setForm({ ...t })}
            onBorrar={() => borrar(t)}
            reacciones={reacciones.filter((r) => r.teoria_id === t.id)}
            comentarios={comentarios.filter((c) => c.teoria_id === t.id)}
            onCambio={recargar}
          />
        ))
      )}

      <Hoja abierta={!!form} onCerrar={() => { setForm(null); setFoto(null) }} titulo={form?.id ? 'Editar teoría' : 'Nueva teoría'}>
        {form && (
          <form className="form" onSubmit={guardar}>
            <Campo etiqueta="Título">
              <input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} required maxLength={200} />
            </Campo>
            <Campo etiqueta="Tu teoría">
              <textarea rows={5} value={form.contenido} onChange={(e) => setForm({ ...form, contenido: e.target.value })} required maxLength={5000} />
            </Campo>
            <Interruptor activo={form.spoiler} onCambiar={(v) => setForm({ ...form, spoiler: v })}>
              Tiene spoilers (se oculta hasta que la toquen)
            </Interruptor>
            <Interruptor activo={form.es_publico} onCambiar={(v) => setForm({ ...form, es_publico: v })}>
              Visible para el club
            </Interruptor>
            <Campo etiqueta="Fecha">
              <input type="date" value={form.fecha_publicacion} onChange={(e) => setForm({ ...form, fecha_publicacion: e.target.value })} />
            </Campo>
            <SelectorFoto archivo={foto} onCambiar={setFoto} actual={form.foto_url} />
            <button className="btn btn-primario btn-grande" disabled={guardando}>
              {guardando ? 'Guardando…' : form.id ? 'Guardar cambios' : 'Publicar teoría'}
            </button>
          </form>
        )}
      </Hoja>
    </div>
  )
}

function TarjetaTeoria({ t, puedeEditar, onEditar, onBorrar, reacciones, comentarios, onCambio }) {
  const [mostrar, setMostrar] = useState(!t.spoiler)

  return (
    <article className="tarjeta publicacion">
      <header className="publicacion-cabecera">
        <Avatar nombre={t.perfiles?.nombre} size={34} />
        <div className="fila-texto">
          <strong>{t.perfiles?.nombre ?? 'Alguien'}</strong>
          <span className="texto-suave texto-chico">
            {relativo(t.fecha_publicacion)}
            {!t.es_publico && (
              <>
                {' '}· <Lock size={11} /> Privada
              </>
            )}
          </span>
        </div>
        {puedeEditar && (
          <div className="acciones-chicas">
            <button className="btn-icono btn-icono-chico" onClick={onEditar} aria-label="Editar">
              <Pencil size={15} />
            </button>
            <button className="btn-icono btn-icono-chico" onClick={onBorrar} aria-label="Eliminar">
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </header>

      <h3 className="publicacion-titulo">
        {t.titulo}
        {t.spoiler && (
          <span className="etiqueta etiqueta-spoiler">
            <EyeOff size={11} /> Spoiler
          </span>
        )}
      </h3>

      {mostrar ? (
        <>
          <p className="publicacion-texto">{t.contenido}</p>
          {t.foto_url && <img src={t.foto_url} alt="" className="publicacion-foto" loading="lazy" decoding="async" />}
        </>
      ) : (
        <button className="velo-spoiler" onClick={() => setMostrar(true)}>
          <Eye size={16} /> Tocá para ver el spoiler
        </button>
      )}

      {t.es_publico && <Interacciones itemId={t.id} tablas={TABLAS} reacciones={reacciones} comentarios={comentarios} onCambio={onCambio} />}
    </article>
  )
}
