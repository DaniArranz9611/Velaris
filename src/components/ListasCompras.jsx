import { useState } from 'react'
import { ShoppingBasket, Plus, Trash2, X, Check } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos, useTiempoReal } from '../lib/datos'
import { Campo, ErrorCarga, Esqueleto, Hoja, Vacio, useConfirmar, useToast } from './ui'

export default function ListasCompras({ eventos }) {
  const { perfil, puede } = usePerfil()
  const toast = useToast()
  const confirmar = useConfirmar()
  const puedeEditar = puede('contabilidad', 'editar')
  const puedeEliminar = puede('contabilidad', 'administrar')
  const [nueva, setNueva] = useState(null)
  const [items, setItems] = useState({})

  const { datos, setDatos, cargando, error, recargar } = useDatos(
    () => q(supabase.from('listas_compras').select('*, eventos(titulo), items_lista_compra(*)').order('created_at', { ascending: false })),
    []
  )

  useTiempoReal('compras', ['listas_compras', 'items_lista_compra'], recargar)

  async function crear(e) {
    e.preventDefault()
    const { error } = await supabase.from('listas_compras').insert({ titulo: nueva.titulo.trim(), evento_id: nueva.evento_id || null, creado_por: perfil.id })
    if (error) return toast.error(error)
    setNueva(null)
    recargar()
  }

  async function agregarItem(e, listaId) {
    e.preventDefault()
    const texto = items[listaId]?.trim()
    if (!texto) return
    const { error } = await supabase.from('items_lista_compra').insert({ lista_id: listaId, descripcion: texto })
    if (error) return toast.error(error)
    setItems({ ...items, [listaId]: '' })
    recargar()
  }

  async function alternar(item) {
    // Optimista: se tacha al instante
    setDatos((ls) => ls.map((l) => ({ ...l, items_lista_compra: l.items_lista_compra.map((i) => (i.id === item.id ? { ...i, comprado: !i.comprado } : i)) })))
    const { error } = await supabase
      .from('items_lista_compra')
      .update({ comprado: !item.comprado, comprado_por: !item.comprado ? perfil.id : null })
      .eq('id', item.id)
    if (error) toast.error(error)
    recargar()
  }

  async function borrarItem(id) {
    const { error } = await supabase.from('items_lista_compra').delete().eq('id', id)
    if (error) return toast.error(error)
    recargar()
  }

  async function borrarLista(l) {
    if (!(await confirmar({ titulo: `¿Eliminar "${l.titulo}"?`, mensaje: 'Se borra la lista con todos sus ítems.' }))) return
    const { data, error } = await supabase.from('listas_compras').delete().eq('id', l.id).select('id')
    if (error) return toast.error(error)
    if (!data?.length) return toast.error('Solo una administradora de contabilidad puede eliminar listas.')
    recargar()
  }

  if (cargando) return <Esqueleto filas={2} alto={140} />
  if (error) return <ErrorCarga mensaje={error} onReintentar={recargar} />

  return (
    <div className="pila">
      {puedeEditar && (
        <button className="btn btn-primario btn-ancho" onClick={() => setNueva({ titulo: '', evento_id: '' })}>
          <Plus size={18} /> Nueva lista de compras
        </button>
      )}

      {datos.length === 0 ? (
        <Vacio icono={ShoppingBasket} titulo="Sin listas de compras">
          Armá la lista para la próxima juntada.
        </Vacio>
      ) : (
        datos.map((l) => {
          const lista = [...(l.items_lista_compra ?? [])].sort((a, b) => Number(a.comprado) - Number(b.comprado))
          const hechos = lista.filter((i) => i.comprado).length
          return (
            <section key={l.id} className="tarjeta">
              <div className="lista-titulo">
                <div className="fila-texto">
                  <strong>{l.titulo}</strong>
                  <span className="texto-suave texto-chico">
                    {hechos}/{lista.length} comprados{l.eventos && ` · ${l.eventos.titulo}`}
                  </span>
                </div>
                {puedeEliminar && (
                  <button className="btn-icono btn-icono-chico" onClick={() => borrarLista(l)} aria-label="Eliminar lista">
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
              <ul className="checklist">
                {lista.map((i) => (
                  <li key={i.id} className={i.comprado ? 'hecho' : ''}>
                    <button className="check" onClick={() => alternar(i)} aria-pressed={i.comprado} disabled={!puedeEditar}>
                      <span className="check-caja">{i.comprado && <Check size={14} />}</span>
                      {i.descripcion}
                    </button>
                    {puedeEditar && (
                      <button className="btn-icono btn-icono-chico" onClick={() => borrarItem(i.id)} aria-label="Quitar ítem">
                        <X size={14} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {puedeEditar && (
                <form className="comentar" onSubmit={(e) => agregarItem(e, l.id)}>
                  <input placeholder="Agregar ítem…" value={items[l.id] ?? ''} onChange={(e) => setItems({ ...items, [l.id]: e.target.value })} maxLength={150} />
                  <button className="btn-icono btn-enviar" aria-label="Agregar" disabled={!items[l.id]?.trim()}>
                    <Plus size={18} />
                  </button>
                </form>
              )}
            </section>
          )
        })
      )}

      <Hoja abierta={!!nueva} onCerrar={() => setNueva(null)} titulo="Nueva lista" chica>
        {nueva && (
          <form className="form" onSubmit={crear}>
            <Campo etiqueta="Nombre">
              <input value={nueva.titulo} onChange={(e) => setNueva({ ...nueva, titulo: e.target.value })} required autoFocus placeholder="Merienda de diciembre" maxLength={150} />
            </Campo>
            <Campo etiqueta="Evento (opcional)">
              <select value={nueva.evento_id} onChange={(e) => setNueva({ ...nueva, evento_id: e.target.value })}>
                <option value="">Ninguno</option>
                {eventos.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.titulo}
                  </option>
                ))}
              </select>
            </Campo>
            <button className="btn btn-primario btn-grande">Crear lista</button>
          </form>
        )}
      </Hoja>
    </div>
  )
}
