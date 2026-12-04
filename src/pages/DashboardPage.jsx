import { Link } from 'react-router-dom'
import { BookOpen, CalendarDays, Wallet2, MessagesSquare, MapPin, Check, X, BarChart3, ChevronRight, EyeOff } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos, useTiempoReal } from '../lib/datos'
import { dinero, diaYMes, fechaLarga, hora, relativo } from '../lib/formato'
import { Avatar, ErrorCarga, Esqueleto, useToast } from '../components/ui'

function saludo() {
  const h = new Date().getHours()
  if (h < 6) return 'Buenas noches'
  if (h < 13) return 'Buen día'
  if (h < 20) return 'Buenas tardes'
  return 'Buenas noches'
}

export default function DashboardPage() {
  const { perfil, puede } = usePerfil()
  const toast = useToast()
  const veLecturas = puede('lecturas', 'ver')
  const veEventos = puede('eventos', 'ver')
  const veCuentas = puede('contabilidad', 'ver')
  const veEncuestas = puede('encuestas', 'ver')

  const { datos, cargando, error, recargar } = useDatos(async () => {
    const inicioHoy = new Date()
    inicioHoy.setHours(0, 0, 0, 0)

    const [libros, eventos, movimientos, encuestas] = await Promise.all([
      veLecturas
        ? q(supabase.from('libros').select('id, titulo, autor').eq('es_lectura_del_mes', true).order('created_at', { ascending: false }).limit(1))
        : [],
      veEventos
        ? q(
            supabase
              .from('eventos')
              .select('id, titulo, fecha, lugar, evento_asistencia(integrante_id, asistira)')
              .gte('fecha', inicioHoy.toISOString())
              .order('fecha', { ascending: true })
              .limit(1)
          )
        : [],
      veCuentas ? q(supabase.from('movimientos').select('tipo, monto')) : null,
      veEncuestas
        ? q(supabase.from('encuestas').select('id, pregunta, cerrada, votos_encuesta(integrante_id)').order('created_at', { ascending: false }).limit(5))
        : []
    ])

    const libro = libros[0] ?? null
    let avances = []
    let teorias = []
    if (libro) {
      ;[avances, teorias] = await Promise.all([
        q(supabase.from('avance_lectura').select('id, integrante_id, porcentaje, estado_personal, perfiles(nombre)').eq('libro_id', libro.id)),
        q(
          supabase
            .from('teorias')
            .select('id, titulo, spoiler, fecha_publicacion, perfiles(nombre)')
            .eq('libro_id', libro.id)
            .order('fecha_publicacion', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(3)
        )
      ])
    }

    const saldo = movimientos?.reduce((acc, m) => acc + (m.tipo === 'ingreso' ? 1 : -1) * Number(m.monto), 0) ?? null
    const encuestaPendiente = encuestas.find((e) => !e.cerrada && !e.votos_encuesta?.some((v) => v.integrante_id === perfil?.id)) ?? null

    return { libro, avances, teorias, evento: eventos[0] ?? null, saldo, encuestaPendiente }
  }, [perfil?.id, veLecturas, veEventos, veCuentas, veEncuestas])

  useTiempoReal('inicio', ['avance_lectura', 'teorias', 'eventos', 'evento_asistencia', 'libros'], recargar)

  async function responder(asistira) {
    const { error } = await supabase
      .from('evento_asistencia')
      .upsert({ evento_id: datos.evento.id, integrante_id: perfil.id, asistira }, { onConflict: 'evento_id,integrante_id' })
    if (error) return toast.error(error)
    toast.ok(asistira ? '¡Genial, te esperamos!' : 'Anotado, la próxima será.')
    recargar()
  }

  const nombre = perfil?.nombre?.split(' ')[0] ?? ''

  return (
    <div className="pagina">
      <section className="saludo">
        <p className="saludo-hola">{saludo()},</p>
        <h1 className="saludo-nombre">{nombre}</h1>
        <p className="lema">A las estrellas que escuchan y los sueños que se hacen realidad</p>
      </section>

      {error && <ErrorCarga mensaje={error} onReintentar={recargar} />}
      {cargando ? (
        <Esqueleto filas={3} alto={120} />
      ) : (
        datos && <Contenido datos={datos} perfil={perfil} responder={responder} veLecturas={veLecturas} veEventos={veEventos} />
      )}
    </div>
  )
}

function Contenido({ datos, perfil, responder, veLecturas, veEventos }) {
  const { libro, avances, teorias, evento, saldo, encuestaPendiente } = datos
  const activos = avances.filter((a) => a.estado_personal !== 'abandonada')
  const promedio = activos.length ? Math.round(activos.reduce((acc, a) => acc + a.porcentaje, 0) / activos.length) : 0
  const mio = avances.find((a) => a.integrante_id === perfil?.id)
  const miRespuesta = evento?.evento_asistencia?.find((a) => a.integrante_id === perfil?.id)?.asistira
  const van = evento?.evento_asistencia?.filter((a) => a.asistira === true).length ?? 0

  return (
    <>
      {veLecturas && (
        <section className="tarjeta tarjeta-destacada">
          <div className="tarjeta-etiqueta">
            <BookOpen size={15} /> Leyendo ahora
          </div>
          {libro ? (
            <>
              <Link to={`/libros/${libro.id}`} className="libro-actual">
                <h2 className="titulo-libro">{libro.titulo}</h2>
                {libro.autor && <p className="texto-suave">{libro.autor}</p>}
              </Link>

              <div className="progreso-club">
                <div className="progreso-fila">
                  <span>Promedio del club</span>
                  <strong>{promedio}%</strong>
                </div>
                <div className="barra">
                  <div className="barra-relleno" style={{ width: `${promedio}%` }} />
                </div>
              </div>

              {avances.length > 0 && (
                <ul className="mini-lectoras">
                  {avances.map((a) => (
                    <li key={a.id} className={a.estado_personal === 'abandonada' ? 'abandono' : ''} title={a.perfiles?.nombre}>
                      <Avatar nombre={a.perfiles?.nombre} size={28} />
                      <span>{a.estado_personal === 'abandonada' ? '—' : `${a.porcentaje}%`}</span>
                    </li>
                  ))}
                </ul>
              )}

              <Link to={`/libros/${libro.id}`} className="btn btn-secundario btn-ancho">
                {mio ? `Mi avance: ${mio.estado_personal === 'abandonada' ? 'abandonado' : mio.porcentaje + '%'} · Actualizar` : 'Marcar mi avance'}
                <ChevronRight size={16} />
              </Link>
            </>
          ) : (
            <p className="texto-suave">Todavía no hay un libro marcado como lectura del club.</p>
          )}
        </section>
      )}

      {encuestaPendiente && (
        <Link to="/encuestas" className="tarjeta tarjeta-aviso">
          <BarChart3 size={20} />
          <div>
            <strong>Tu voto cuenta</strong>
            <span>{encuestaPendiente.pregunta}</span>
          </div>
          <ChevronRight size={18} />
        </Link>
      )}

      {veEventos && (
        <section className="tarjeta">
          <div className="tarjeta-etiqueta">
            <CalendarDays size={15} /> Próxima juntada
          </div>
          {evento ? (
            <>
              <Link to="/eventos" className="evento-resumen">
                <div className="calendario-mini">
                  <span>{diaYMes(evento.fecha).mes}</span>
                  <strong>{diaYMes(evento.fecha).dia}</strong>
                </div>
                <div>
                  <h3>{evento.titulo}</h3>
                  <p className="texto-suave">
                    {fechaLarga(evento.fecha)} · {hora(evento.fecha)} h
                  </p>
                  {evento.lugar && (
                    <p className="texto-suave texto-chico">
                      <MapPin size={12} /> {evento.lugar}
                    </p>
                  )}
                </div>
              </Link>
              <div className="rsvp">
                <button className={`btn ${miRespuesta === true ? 'btn-exito' : 'btn-secundario'}`} onClick={() => responder(true)}>
                  <Check size={16} /> Voy
                </button>
                <button className={`btn ${miRespuesta === false ? 'btn-apagado' : 'btn-secundario'}`} onClick={() => responder(false)}>
                  <X size={16} /> No voy
                </button>
                <span className="texto-suave texto-chico">{van} confirmadas</span>
              </div>
            </>
          ) : (
            <p className="texto-suave">No hay juntadas programadas.</p>
          )}
        </section>
      )}

      {saldo !== null && (
        <Link to="/contabilidad" className="tarjeta tarjeta-fila">
          <span className="icono-circulo">
            <Wallet2 size={20} />
          </span>
          <div>
            <span className="texto-suave texto-chico">Saldo del club</span>
            <strong className={`monto-grande ${saldo >= 0 ? 'positivo' : 'negativo'}`}>{dinero(saldo)}</strong>
          </div>
          <ChevronRight size={18} className="texto-suave" />
        </Link>
      )}

      {teorias.length > 0 && (
        <section className="tarjeta">
          <div className="tarjeta-etiqueta">
            <MessagesSquare size={15} /> Últimas teorías
          </div>
          <ul className="lista-simple">
            {teorias.map((t) => (
              <li key={t.id}>
                <Link to={`/libros/${libro.id}?tab=teorias`} className="fila-enlace">
                  <Avatar nombre={t.perfiles?.nombre} size={30} />
                  <div className="fila-texto">
                    <strong>{t.titulo}</strong>
                    <span className="texto-suave texto-chico">
                      {t.perfiles?.nombre ?? 'Alguien'} · {relativo(t.fecha_publicacion)}
                    </span>
                  </div>
                  {t.spoiler && (
                    <span className="etiqueta etiqueta-spoiler">
                      <EyeOff size={11} /> Spoiler
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
