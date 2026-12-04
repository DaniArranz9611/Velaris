import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Gift, Plus, Pencil, Trash2, Sparkles } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos, useTiempoReal } from '../lib/datos'
import { subirImagen } from '../lib/imagenes'
import { Avatar, Cabecera, Campo, ErrorCarga, Esqueleto, Hoja, SelectorFoto, Vacio, useConfirmar, useToast } from '../components/ui'

export default function DeseadosPage() {
  const { perfil } = usePerfil()
  const toast = useToast()
  const confirmar = useConfirmar()
  const [params] = useSearchParams()
  const [elegida, setElegida] = useState(params.get('de'))
  const [form, setForm] = useState(null)
  const [portada, setPortada] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const { datos, cargando, error, recargar } = useDatos(async () => {
    const [integrantes, deseados] = await Promise.all([
      q(supabase.from('perfiles').select('id, nombre').order('nombre')),
      q(supabase.from('libros_deseados').select('*').order('created_at', { ascending: false }))
    ])
    return { integrantes, deseados }
  }, [])

  useTiempoReal('deseados', ['libros_deseados'], recargar)

  const seleccionada = elegida ?? perfil?.id
  const esPropia = seleccionada === perfil?.id

  async function guardar(e) {
    e.preventDefault()
    setGuardando(true)
    try {
      const portada_url = portada ? await subirImagen('deseados', portada, perfil.id, 'portada') : form.portada_url ?? null
      const campos = { titulo: form.titulo.trim(), autor: form.autor.trim() || null, nota: form.nota.trim() || null, portada_url }
      const { error } = form.id
        ? await supabase.from('libros_deseados').update(campos).eq('id', form.id)
        : await supabase.from('libros_deseados').insert({ ...campos, integrante_id: perfil.id })
      if (error) throw error
      toast.ok(form.id ? 'Guardado' : 'Agregado a tu lista ✨')
      setForm(null)
      setPortada(null)
      recargar()
    } catch (err) {
      toast.error(err)
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar(d) {
    if (!(await confirmar({ titulo: `¿Quitar "${d.titulo}"?`, aceptar: 'Quitar' }))) return
    const { error } = await supabase.from('libros_deseados').delete().eq('id', d.id)
    if (error) return toast.error(error)
    recargar()
  }

  const integrantes = datos?.integrantes ?? []
  const deseados = datos?.deseados ?? []
  const lista = deseados.filter((d) => d.integrante_id === seleccionada)
  const nombre = integrantes.find((i) => i.id === seleccionada)?.nombre

  return (
    <div className="pagina">
      <Cabecera
        icono={Gift}
        titulo="Deseados"
        subtitulo="Ideas de regalo para cada una"
        accion={
          esPropia && (
            <button className="btn btn-primario btn-chico" onClick={() => setForm({ titulo: '', autor: '', nota: '' })}>
              <Plus size={16} /> Deseo
            </button>
          )
        }
      />

      {error && <ErrorCarga mensaje={error} onReintentar={recargar} />}

      {cargando ? (
        <Esqueleto filas={2} alto={160} />
      ) : (
        <>
          <div className="carrusel-personas" role="tablist">
            {integrantes.map((i) => {
              const cuenta = deseados.filter((d) => d.integrante_id === i.id).length
              return (
                <button key={i.id} role="tab" aria-selected={i.id === seleccionada} className={`persona ${i.id === seleccionada ? 'activa' : ''}`} onClick={() => setElegida(i.id)}>
                  <Avatar nombre={i.nombre} size={48} />
                  <span>{i.id === perfil?.id ? 'Yo' : i.nombre.split(' ')[0]}</span>
                  {cuenta > 0 && <span className="persona-cuenta">{cuenta}</span>}
                </button>
              )
            })}
          </div>

          {lista.length === 0 ? (
            <Vacio icono={Gift} titulo={esPropia ? 'Tu lista está vacía' : `${nombre ?? 'Esta persona'} no agregó deseos todavía`}>
              {esPropia && 'Agregá los libros que te encantaría recibir.'}
            </Vacio>
          ) : (
            <div className="grilla-portadas">
              {lista.map((d) => (
                <article key={d.id} className="portada-tarjeta">
                  {d.portada_url ? (
                    <img src={d.portada_url} alt="" className="portada" loading="lazy" decoding="async" />
                  ) : (
                    <div className="portada portada-vacia">
                      <Sparkles size={22} />
                      <span>{d.titulo}</span>
                    </div>
                  )}
                  <strong className="portada-titulo">{d.titulo}</strong>
                  {d.autor && <span className="texto-suave texto-chico">{d.autor}</span>}
                  {d.nota && <span className="texto-chico portada-nota">{d.nota}</span>}
                  {esPropia && (
                    <div className="acciones-chicas">
                      <button className="btn-icono btn-icono-chico" onClick={() => setForm({ ...d, autor: d.autor ?? '', nota: d.nota ?? '' })} aria-label="Editar">
                        <Pencil size={14} />
                      </button>
                      <button className="btn-icono btn-icono-chico" onClick={() => eliminar(d)} aria-label="Quitar">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      <Hoja abierta={!!form} onCerrar={() => { setForm(null); setPortada(null) }} titulo={form?.id ? 'Editar deseo' : 'Nuevo deseo'}>
        {form && (
          <form className="form" onSubmit={guardar}>
            <Campo etiqueta="Título">
              <input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} required autoFocus maxLength={200} />
            </Campo>
            <Campo etiqueta="Autor/a">
              <input value={form.autor} onChange={(e) => setForm({ ...form, autor: e.target.value })} placeholder="Opcional" maxLength={200} />
            </Campo>
            <Campo etiqueta="Nota">
              <textarea rows={2} value={form.nota} onChange={(e) => setForm({ ...form, nota: e.target.value })} placeholder="Edición, dónde conseguirlo…" maxLength={500} />
            </Campo>
            <SelectorFoto archivo={portada} onCambiar={setPortada} actual={form.portada_url} etiqueta="Agregar portada" />
            <button className="btn btn-primario btn-grande" disabled={guardando}>
              {guardando ? 'Guardando…' : form.id ? 'Guardar cambios' : 'Agregar a mi lista'}
            </button>
          </form>
        )}
      </Hoja>
    </div>
  )
}
