import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Star, Trash2, MoreHorizontal } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos } from '../lib/datos'
import { Campo, ErrorCarga, Esqueleto, Hoja, Segmentado, Vacio, useConfirmar, useToast } from '../components/ui'
import AvanceLectura from '../components/AvanceLectura'
import TeoriasLibro from '../components/TeoriasLibro'
import ResenasLibro from '../components/ResenasLibro'

const ETIQUETA_ESTADO = { por_leer: 'Por leer', leyendo: 'Leyendo', leido: 'Leído' }

export default function LibroDetallePage() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { puede } = usePerfil()
  const toast = useToast()
  const confirmar = useConfirmar()
  const puedeEditar = puede('lecturas', 'editar')
  const [opciones, setOpciones] = useState(false)
  const tab = params.get('tab') ?? 'avance'

  const { datos: libro, setDatos, cargando, error, recargar } = useDatos(
    () => q(supabase.from('libros').select('*').eq('id', id).maybeSingle()),
    [id]
  )

  async function cambiarEstado(estado) {
    const { error } = await supabase.from('libros').update({ estado }).eq('id', id)
    if (error) return toast.error(error)
    setDatos({ ...libro, estado })
    toast.ok('Estado actualizado')
  }

  async function marcarDelClub() {
    const { error: e1 } = await supabase.from('libros').update({ es_lectura_del_mes: false }).eq('es_lectura_del_mes', true).neq('id', id)
    if (e1) return toast.error(e1)
    const { error } = await supabase.from('libros').update({ es_lectura_del_mes: true, estado: 'leyendo' }).eq('id', id)
    if (error) return toast.error(error)
    setDatos({ ...libro, es_lectura_del_mes: true, estado: 'leyendo' })
    setOpciones(false)
    toast.ok('Ahora es la lectura del club ✨')
  }

  async function eliminar() {
    setOpciones(false)
    const ok = await confirmar({
      titulo: `¿Eliminar "${libro.titulo}"?`,
      mensaje: 'Se borran también todas sus reseñas, teorías y avances. Esto no se puede deshacer.'
    })
    if (!ok) return
    const { data, error } = await supabase.from('libros').delete().eq('id', id).select('id')
    if (error) return toast.error(error)
    if (!data?.length) return toast.error('No tenés permiso para eliminar este libro.')
    toast.ok('Libro eliminado')
    navigate('/libros', { replace: true })
  }

  if (cargando) return <div className="pagina"><Esqueleto filas={3} alto={100} /></div>
  if (error) return <div className="pagina"><ErrorCarga mensaje={error} onReintentar={recargar} /></div>
  if (!libro) {
    return (
      <div className="pagina">
        <Vacio titulo="Este libro ya no existe">
          <Link to="/libros" className="btn btn-secundario">Volver a Libros</Link>
        </Vacio>
      </div>
    )
  }

  return (
    <div className="pagina">
      <div className="detalle-barra">
        <button className="btn-icono" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/libros'))} aria-label="Volver">
          <ArrowLeft size={22} />
        </button>
        {puedeEditar && (
          <button className="btn-icono" onClick={() => setOpciones(true)} aria-label="Opciones del libro">
            <MoreHorizontal size={22} />
          </button>
        )}
      </div>

      <header className="libro-cabecera">
        {libro.es_lectura_del_mes && (
          <span className="etiqueta etiqueta-acento">
            <Star size={11} /> Lectura del club
          </span>
        )}
        <h1 className="titulo-libro">{libro.titulo}</h1>
        {libro.autor && <p className="texto-suave">{libro.autor}</p>}
        <span className="etiqueta">{ETIQUETA_ESTADO[libro.estado]}</span>
      </header>

      <Segmentado
        valor={tab}
        onCambiar={(t) => setParams({ tab: t }, { replace: true })}
        opciones={[
          { valor: 'avance', etiqueta: 'Avance' },
          { valor: 'teorias', etiqueta: 'Teorías' },
          { valor: 'resenas', etiqueta: 'Reseñas' }
        ]}
      />

      {tab === 'avance' && <AvanceLectura libroId={id} />}
      {tab === 'teorias' && <TeoriasLibro libroId={id} />}
      {tab === 'resenas' && <ResenasLibro libroId={id} />}

      <Hoja abierta={opciones} onCerrar={() => setOpciones(false)} titulo="Opciones del libro">
        <div className="form">
          <Campo etiqueta="Estado en el club">
            <select value={libro.estado} onChange={(e) => cambiarEstado(e.target.value)}>
              <option value="por_leer">Por leer</option>
              <option value="leyendo">Leyendo ahora</option>
              <option value="leido">Leído</option>
            </select>
          </Campo>
          {!libro.es_lectura_del_mes && (
            <button className="btn btn-secundario" onClick={marcarDelClub}>
              <Star size={16} /> Marcar como lectura del club
            </button>
          )}
          <button className="btn btn-peligro-suave" onClick={eliminar}>
            <Trash2 size={16} /> Eliminar libro
          </button>
        </div>
      </Hoja>
    </div>
  )
}
