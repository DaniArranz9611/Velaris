import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookOpen, Star, Lock, LogOut, Palette, Gift, EyeOff } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos } from '../lib/datos'
import { relativo } from '../lib/formato'
import { Avatar, ErrorCarga, Esqueleto, Segmentado, Vacio } from '../components/ui'
import { StarRatingDisplay } from '../components/StarRating'
import EditarNombre from '../components/EditarNombre'
import JournalPersonal from '../components/JournalPersonal'
import SelectorTema from '../components/SelectorTema'

export default function MiPerfilPage() {
  const { perfil } = usePerfil()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'lecturas'
  const [temas, setTemas] = useState(false)

  const { datos, cargando, error, recargar } = useDatos(async () => {
    const [resenas, teorias, avances] = await Promise.all([
      q(supabase.from('resenas').select('id, calificacion, comentario, fecha_publicacion, es_publico, libros(id, titulo, autor)').eq('integrante_id', perfil.id).order('fecha_publicacion', { ascending: false })),
      q(supabase.from('teorias').select('id, titulo, contenido, spoiler, es_publico, fecha_publicacion, libros(id, titulo)').eq('integrante_id', perfil.id).order('fecha_publicacion', { ascending: false })),
      q(supabase.from('avance_lectura').select('id, porcentaje, estado_personal, es_publico, libros(id, titulo)').eq('integrante_id', perfil.id))
    ])
    return { resenas, teorias, avances }
  }, [perfil?.id])

  const resenas = datos?.resenas ?? []
  const teorias = datos?.teorias ?? []
  const activas = (datos?.avances ?? []).filter((a) => a.libros && (a.estado_personal === 'leyendo' || a.estado_personal === 'por_leer'))
  const promedio = resenas.length ? (resenas.reduce((a, r) => a + Number(r.calificacion), 0) / resenas.length).toFixed(1) : '—'

  return (
    <div className="pagina">
      <header className="perfil-cabecera">
        <Avatar nombre={perfil?.nombre} size={80} />
        <EditarNombre />
        <div className="estadisticas">
          <div>
            <strong>{resenas.length}</strong>
            <span>reseñas</span>
          </div>
          <div>
            <strong>{promedio}</strong>
            <span>nota media</span>
          </div>
          <div>
            <strong>{teorias.length}</strong>
            <span>teorías</span>
          </div>
        </div>
      </header>

      <Segmentado
        valor={tab}
        onCambiar={(t) => setParams({ tab: t }, { replace: true })}
        opciones={[
          { valor: 'lecturas', etiqueta: 'Club' },
          { valor: 'teorias', etiqueta: 'Teorías' },
          { valor: 'journal', etiqueta: 'Mi journal' }
        ]}
      />

      {error && <ErrorCarga mensaje={error} onReintentar={recargar} />}
      {tab !== 'journal' && cargando && <Esqueleto filas={3} />}

      {tab === 'lecturas' && !cargando && (
        <>
          <section className="tarjeta">
            <div className="tarjeta-etiqueta">
              <BookOpen size={15} /> Leyendo ahora
            </div>
            {activas.length === 0 ? (
              <p className="texto-suave texto-chico">No tenés lecturas en curso. Marcá tu avance desde un libro.</p>
            ) : (
              <ul className="lista-simple">
                {activas.map((a) => (
                  <li key={a.id}>
                    <Link to={`/libros/${a.libros.id}`} className="fila-enlace">
                      <span className="fila-texto">
                        <strong>
                          {a.libros.titulo} {!a.es_publico && <Lock size={12} />}
                        </strong>
                        <div className="barra barra-fina">
                          <div className="barra-relleno" style={{ width: `${a.porcentaje}%` }} />
                        </div>
                      </span>
                      <strong>{a.porcentaje}%</strong>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="tarjeta">
            <div className="tarjeta-etiqueta">
              <Star size={15} /> Mis reseñas
            </div>
            {resenas.length === 0 ? (
              <p className="texto-suave texto-chico">Todavía no escribiste reseñas.</p>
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
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {tab === 'teorias' &&
        !cargando &&
        (teorias.length === 0 ? (
          <Vacio titulo="Todavía no publicaste teorías" />
        ) : (
          <ul className="tarjeta tarjeta-lista">
            {teorias.map((t) => (
              <li key={t.id}>
                <Link to={`/libros/${t.libros?.id}?tab=teorias`} className="resena-mini">
                  <strong>
                    {t.titulo} {t.spoiler && <EyeOff size={12} />} {!t.es_publico && <Lock size={12} />}
                  </strong>
                  <span className="texto-suave texto-chico">
                    {t.libros?.titulo} · {relativo(t.fecha_publicacion)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ))}

      {tab === 'journal' && <JournalPersonal />}

      <section className="tarjeta tarjeta-lista ajustes">
        <button className="fila-enlace" onClick={() => setTemas(!temas)} aria-expanded={temas}>
          <span className="icono-circulo icono-circulo-chico">
            <Palette size={17} />
          </span>
          <span className="fila-texto">
            <strong>Colores de la app</strong>
            <span className="texto-suave texto-chico">Elegí tu cielo</span>
          </span>
        </button>
        {temas && <SelectorTema />}
        <Link to={`/deseados?de=${perfil?.id}`} className="fila-enlace">
          <span className="icono-circulo icono-circulo-chico">
            <Gift size={17} />
          </span>
          <span className="fila-texto">
            <strong>Mi lista de deseados</strong>
          </span>
        </Link>
        <button className="fila-enlace texto-peligro" onClick={() => supabase.auth.signOut()}>
          <span className="icono-circulo icono-circulo-chico">
            <LogOut size={17} />
          </span>
          <span className="fila-texto">
            <strong>Cerrar sesión</strong>
          </span>
        </button>
      </section>
    </div>
  )
}
