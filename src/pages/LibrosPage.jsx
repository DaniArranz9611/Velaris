import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Plus, Star, Search, ChevronRight } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos, useTiempoReal } from '../lib/datos'
import { normalizar } from '../lib/formato'
import { Cabecera, Campo, ErrorCarga, Esqueleto, Hoja, Segmentado, Vacio, useToast } from '../components/ui'
import { StarRatingDisplay } from '../components/StarRating'

const ESTADOS = [
  { valor: 'leyendo', etiqueta: 'Leyendo' },
  { valor: 'por_leer', etiqueta: 'Por leer' },
  { valor: 'leido', etiqueta: 'Leídos' }
]

export default function LibrosPage() {
  const { perfil, puede } = usePerfil()
  const toast = useToast()
  const puedeEditar = puede('lecturas', 'editar')
  const [filtro, setFiltro] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [autor, setAutor] = useState('')
  const [guardando, setGuardando] = useState(false)

  const { datos, cargando, error, recargar } = useDatos(async () => {
    const [libros, resenas] = await Promise.all([
      q(supabase.from('libros').select('id, titulo, autor, estado, es_lectura_del_mes, created_at').order('created_at', { ascending: false })),
      q(supabase.from('resenas').select('libro_id, calificacion'))
    ])
    const notas = {}
    for (const r of resenas) (notas[r.libro_id] ??= []).push(Number(r.calificacion))
    return libros.map((l) => ({
      ...l,
      promedio: notas[l.id] ? notas[l.id].reduce((a, b) => a + b, 0) / notas[l.id].length : null,
      cantResenas: notas[l.id]?.length ?? 0
    }))
  }, [])

  useTiempoReal('libros', ['libros'], recargar)

  const libros = datos ?? []
  const cuentas = useMemo(() => Object.fromEntries(ESTADOS.map((e) => [e.valor, libros.filter((l) => l.estado === e.valor).length])), [libros])
  const filtroActivo = filtro ?? (cuentas.leyendo ? 'leyendo' : 'todos')

  const visibles = libros
    .filter((l) => filtroActivo === 'todos' || l.estado === filtroActivo)
    .filter((l) => !busqueda || normalizar(`${l.titulo} ${l.autor}`).includes(normalizar(busqueda)))
    .sort((a, b) => Number(b.es_lectura_del_mes) - Number(a.es_lectura_del_mes))

  async function agregar(e) {
    e.preventDefault()
    setGuardando(true)
    const { error } = await supabase.from('libros').insert({ titulo: titulo.trim(), autor: autor.trim() || null, creado_por: perfil?.id })
    setGuardando(false)
    if (error) return toast.error(error)
    toast.ok('Libro agregado')
    setTitulo('')
    setAutor('')
    setNuevo(false)
    setFiltro('por_leer')
    recargar()
  }

  return (
    <div className="pagina">
      <Cabecera
        icono={BookOpen}
        titulo="Libros"
        subtitulo={`${libros.length} en la biblioteca del club`}
        accion={
          puedeEditar && (
            <button className="btn btn-primario btn-chico" onClick={() => setNuevo(true)}>
              <Plus size={16} /> Libro
            </button>
          )
        }
      />

      <Segmentado
        valor={filtroActivo}
        onCambiar={setFiltro}
        opciones={[...ESTADOS.map((e) => ({ ...e, cuenta: cuentas[e.valor] })), { valor: 'todos', etiqueta: 'Todos' }]}
      />

      {libros.length > 6 && (
        <label className="buscador">
          <Search size={16} />
          <input type="search" placeholder="Buscar por título o autor" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </label>
      )}

      {error && <ErrorCarga mensaje={error} onReintentar={recargar} />}

      {cargando ? (
        <Esqueleto filas={4} />
      ) : visibles.length === 0 ? (
        <Vacio icono={BookOpen} titulo={busqueda ? 'Sin resultados' : 'Nada por acá todavía'}>
          {busqueda ? 'Probá con otra palabra.' : puedeEditar ? 'Agregá un libro con el botón de arriba.' : ''}
        </Vacio>
      ) : (
        <ul className="lista-tarjetas">
          {visibles.map((l) => (
            <li key={l.id}>
              <Link to={`/libros/${l.id}`} className={`tarjeta libro-item ${l.es_lectura_del_mes ? 'libro-del-mes' : ''}`}>
                <div className="libro-lomo" aria-hidden="true">
                  {l.titulo.slice(0, 1)}
                </div>
                <div className="libro-item-texto">
                  {l.es_lectura_del_mes && (
                    <span className="etiqueta etiqueta-acento">
                      <Star size={11} /> Lectura del club
                    </span>
                  )}
                  <strong className="titulo-libro-chico">{l.titulo}</strong>
                  {l.autor && <span className="texto-suave texto-chico">{l.autor}</span>}
                  {l.promedio != null && (
                    <span className="libro-nota">
                      <StarRatingDisplay valor={l.promedio} size={13} /> <span className="texto-suave texto-chico">({l.cantResenas})</span>
                    </span>
                  )}
                </div>
                <ChevronRight size={18} className="texto-suave" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Hoja abierta={nuevo} onCerrar={() => setNuevo(false)} titulo="Nuevo libro">
        <form onSubmit={agregar} className="form">
          <Campo etiqueta="Título">
            <input value={titulo} onChange={(e) => setTitulo(e.target.value)} required autoFocus maxLength={200} />
          </Campo>
          <Campo etiqueta="Autor/a (opcional)">
            <input value={autor} onChange={(e) => setAutor(e.target.value)} maxLength={200} />
          </Campo>
          <button className="btn btn-primario btn-grande" disabled={guardando || !titulo.trim()}>
            {guardando ? 'Guardando…' : 'Agregar a la biblioteca'}
          </button>
        </form>
      </Hoja>
    </div>
  )
}
