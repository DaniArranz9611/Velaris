import { Link, useNavigate, useParams } from 'react-router-dom'
import { Users, ArrowLeft, ChevronRight, Gift, BookOpen, Star, Lock } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos } from '../lib/datos'
import { relativo } from '../lib/formato'
import { Avatar, Cabecera, ErrorCarga, Esqueleto, Vacio } from '../components/ui'
import { StarRatingDisplay } from '../components/StarRating'

export default function MiembrosPage() {
  const { id } = useParams()
  return id ? <PerfilDeMiembro id={id} /> : <ListaMiembros />
}

function ListaMiembros() {
  const { perfil } = usePerfil()
  const { datos, cargando, error, recargar } = useDatos(
    () => q(supabase.from('perfiles').select('id, nombre, es_admin_global').order('nombre')),
    []
  )

  return (
    <div className="pagina">
      <Cabecera icono={Users} titulo="Miembros" subtitulo={datos ? `${datos.length} en el club` : ''} />
      {error && <ErrorCarga mensaje={error} onReintentar={recargar} />}
      {cargando ? (
        <Esqueleto filas={5} alto={56} />
      ) : !datos ? null : (
        <ul className="tarjeta tarjeta-lista">
          {datos.map((m) => (
            <li key={m.id}>
              <Link to={m.id === perfil?.id ? '/perfil' : `/miembros/${m.id}`} className="fila-enlace">
                <Avatar nombre={m.nombre} size={40} />
                <span className="fila-texto">
                  <strong>
                    {m.nombre} {m.id === perfil?.id && <span className="texto-suave">(vos)</span>}
                  </strong>
                  {m.es_admin_global && <span className="texto-suave texto-chico">Administradora</span>}
                </span>
                <ChevronRight size={18} className="texto-suave" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function PerfilDeMiembro({ id }) {
  const navigate = useNavigate()
  const { datos, cargando, error, recargar } = useDatos(async () => {
    const [miembro, resenas, avances] = await Promise.all([
      q(supabase.from('perfiles').select('id, nombre, es_admin_global').eq('id', id).maybeSingle()),
      q(supabase.from('resenas').select('id, calificacion, comentario, fecha_publicacion, es_publico, libros(id, titulo, autor)').eq('integrante_id', id).order('fecha_publicacion', { ascending: false })),
      q(supabase.from('avance_lectura').select('id, porcentaje, estado_personal, es_publico, libros(id, titulo)').eq('integrante_id', id))
    ])
    return { miembro, resenas, avances }
  }, [id])

  if (cargando) return <div className="pagina"><Esqueleto filas={3} alto={100} /></div>
  if (error) return <div className="pagina"><ErrorCarga mensaje={error} onReintentar={recargar} /></div>
  if (!datos?.miembro) return <div className="pagina"><Vacio icono={Users} titulo="Esta persona ya no forma parte del club" /></div>

  const { miembro, resenas, avances } = datos
  const leyendo = avances.filter((a) => a.estado_personal === 'leyendo' && a.libros)
  const promedio = resenas.length ? resenas.reduce((a, r) => a + Number(r.calificacion), 0) / resenas.length : null

  return (
    <div className="pagina">
      <div className="detalle-barra">
        <button className="btn-icono" onClick={() => navigate(-1)} aria-label="Volver">
          <ArrowLeft size={22} />
        </button>
      </div>

      <header className="perfil-cabecera">
        <Avatar nombre={miembro.nombre} size={80} />
        <h1>{miembro.nombre}</h1>
        {miembro.es_admin_global && <span className="etiqueta">Administradora</span>}
        <div className="estadisticas">
          <div>
            <strong>{resenas.length}</strong>
            <span>reseñas</span>
          </div>
          <div>
            <strong>{promedio ? promedio.toFixed(1) : '—'}</strong>
            <span>nota media</span>
          </div>
          <div>
            <strong>{leyendo.length}</strong>
            <span>leyendo</span>
          </div>
        </div>
        <Link to={`/deseados?de=${miembro.id}`} className="btn btn-secundario btn-chico">
          <Gift size={15} /> Ver su lista de deseados
        </Link>
      </header>

      {leyendo.length > 0 && (
        <section className="tarjeta">
          <div className="tarjeta-etiqueta">
            <BookOpen size={15} /> Está leyendo
          </div>
          <ul className="lista-simple">
            {leyendo.map((a) => (
              <li key={a.id}>
                <Link to={`/libros/${a.libros.id}`} className="fila-enlace">
                  <span className="fila-texto">
                    <strong>{a.libros.titulo}</strong>
                    <div className="barra barra-fina">
                      <div className="barra-relleno" style={{ width: `${a.porcentaje}%` }} />
                    </div>
                  </span>
                  <strong>{a.porcentaje}%</strong>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="tarjeta">
        <div className="tarjeta-etiqueta">
          <Star size={15} /> Reseñas
        </div>
        {resenas.length === 0 ? (
          <p className="texto-suave">Todavía no escribió reseñas.</p>
        ) : (
          <ul className="lista-simple">
            {resenas.map((r) => (
              <li key={r.id}>
                <Link to={`/libros/${r.libros?.id}?tab=resenas`} className="resena-mini">
                  <strong>
                    {r.libros?.titulo ?? 'Libro eliminado'} {!r.es_publico && <Lock size={12} />}
                  </strong>
                  <StarRatingDisplay valor={Number(r.calificacion)} size={14} />
                  {r.comentario && <p className="texto-suave texto-chico recorte-2">{r.comentario}</p>}
                  <span className="texto-suave texto-chico">{relativo(r.fecha_publicacion)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
