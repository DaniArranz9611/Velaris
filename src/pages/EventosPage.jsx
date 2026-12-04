import { useState } from 'react'
import { CalendarDays, MapPin, Plus, Check, X, Trash2, Pencil, Download, ChevronDown } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos, useTiempoReal } from '../lib/datos'
import { diaYMes, fechaLarga, hora, isoALocal, localAISO } from '../lib/formato'
import { subirImagen } from '../lib/imagenes'
import { Avatar, Cabecera, Campo, ErrorCarga, Esqueleto, Hoja, SelectorFoto, Vacio, useConfirmar, useToast } from '../components/ui'

export default function EventosPage() {
  const { perfil, puede } = usePerfil()
  const toast = useToast()
  const confirmar = useConfirmar()
  const puedeEditar = puede('eventos', 'editar')
  const puedeAdministrar = puede('eventos', 'administrar')
  const [form, setForm] = useState(null)
  const [imagen, setImagen] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [verPasados, setVerPasados] = useState(false)

  const { datos, cargando, error, recargar } = useDatos(async () => {
    const [eventos, asistencias, integrantes] = await Promise.all([
      q(supabase.from('eventos').select('*').order('fecha', { ascending: true })),
      q(supabase.from('evento_asistencia').select('evento_id, integrante_id, asistira')),
      q(supabase.from('perfiles').select('id, nombre').order('nombre'))
    ])
    return { eventos, asistencias, integrantes }
  }, [])

  useTiempoReal('eventos', ['eventos', 'evento_asistencia'], recargar)

  async function responder(eventoId, asistira) {
    const { error } = await supabase
      .from('evento_asistencia')
      .upsert({ evento_id: eventoId, integrante_id: perfil.id, asistira }, { onConflict: 'evento_id,integrante_id' })
    if (error) return toast.error(error)
    recargar()
  }

  async function guardar(e) {
    e.preventDefault()
    setGuardando(true)
    try {
      const invitacion_url = imagen ? await subirImagen('invitaciones', imagen, perfil.id, 'evento') : form.invitacion_url ?? null
      const campos = {
        titulo: form.titulo.trim(),
        fecha: localAISO(form.fechaLocal),
        lugar: form.lugar.trim() || null,
        descripcion: form.descripcion.trim() || null,
        invitacion_url
      }
      const { data, error } = form.id
        ? await supabase.from('eventos').update(campos).eq('id', form.id).select('id')
        : await supabase.from('eventos').insert({ ...campos, creado_por: perfil.id }).select('id')
      if (error) throw error
      if (!data?.length) throw new Error('No tenés permiso para modificar este evento.')
      toast.ok(form.id ? 'Evento actualizado' : 'Evento creado 🌙')
      setForm(null)
      setImagen(null)
      recargar()
    } catch (err) {
      toast.error(err)
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar(ev) {
    if (!(await confirmar({ titulo: `¿Eliminar "${ev.titulo}"?`, mensaje: 'Se borran también las respuestas de asistencia.' }))) return
    const { data, error } = await supabase.from('eventos').delete().eq('id', ev.id).select('id')
    if (error) return toast.error(error)
    if (!data?.length) return toast.error('Solo una administradora de eventos puede eliminarlo.')
    toast.ok('Evento eliminado')
    recargar()
  }

  if (cargando) return <div className="pagina"><Cabecera icono={CalendarDays} titulo="Eventos" /><Esqueleto filas={2} alto={180} /></div>

  const { eventos = [], asistencias = [], integrantes = [] } = datos ?? {}
  const inicioHoy = new Date()
  inicioHoy.setHours(0, 0, 0, 0)
  const proximos = eventos.filter((e) => new Date(e.fecha) >= inicioHoy)
  const pasados = eventos.filter((e) => new Date(e.fecha) < inicioHoy).reverse()

  const tarjeta = (ev, pasado) => (
    <TarjetaEvento
      key={ev.id}
      ev={ev}
      pasado={pasado}
      perfil={perfil}
      integrantes={integrantes}
      respuestas={asistencias.filter((a) => a.evento_id === ev.id)}
      puedeEditar={puedeEditar}
      puedeEliminar={puedeAdministrar}
      onResponder={responder}
      onEditar={() => setForm({ ...ev, fechaLocal: isoALocal(ev.fecha), lugar: ev.lugar ?? '', descripcion: ev.descripcion ?? '' })}
      onEliminar={() => eliminar(ev)}
    />
  )

  return (
    <div className="pagina">
      <Cabecera
        icono={CalendarDays}
        titulo="Eventos"
        subtitulo="Juntadas del club"
        accion={
          puedeEditar && (
            <button className="btn btn-primario btn-chico" onClick={() => setForm({ titulo: '', fechaLocal: '', lugar: '', descripcion: '' })}>
              <Plus size={16} /> Evento
            </button>
          )
        }
      />

      {error && <ErrorCarga mensaje={error} onReintentar={recargar} />}

      {proximos.length === 0 ? (
        <Vacio icono={CalendarDays} titulo="No hay juntadas próximas">
          {puedeEditar ? 'Creá la próxima con el botón de arriba.' : 'Cuando se organice una, aparece acá.'}
        </Vacio>
      ) : (
        proximos.map((ev) => tarjeta(ev, false))
      )}

      {pasados.length > 0 && (
        <>
          <button className="btn-texto separador-plegable" onClick={() => setVerPasados(!verPasados)} aria-expanded={verPasados}>
            Juntadas anteriores ({pasados.length}) <ChevronDown size={16} className={verPasados ? 'girado' : ''} />
          </button>
          {verPasados && pasados.map((ev) => tarjeta(ev, true))}
        </>
      )}

      <Hoja abierta={!!form} onCerrar={() => { setForm(null); setImagen(null) }} titulo={form?.id ? 'Editar evento' : 'Nuevo evento'}>
        {form && (
          <form className="form" onSubmit={guardar}>
            <Campo etiqueta="Título">
              <input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} required maxLength={150} placeholder="Juntada de diciembre" />
            </Campo>
            <Campo etiqueta="Fecha y hora">
              <input type="datetime-local" value={form.fechaLocal} onChange={(e) => setForm({ ...form, fechaLocal: e.target.value })} required />
            </Campo>
            <Campo etiqueta="Lugar">
              <input value={form.lugar} onChange={(e) => setForm({ ...form, lugar: e.target.value })} placeholder="Dirección o nombre del lugar" maxLength={200} />
            </Campo>
            <Campo etiqueta="Detalles">
              <textarea rows={4} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} placeholder="Qué vamos a hacer, qué llevar…" maxLength={3000} />
            </Campo>
            <SelectorFoto archivo={imagen} onCambiar={setImagen} actual={form.invitacion_url} etiqueta="Agregar imagen de invitación" />
            <button className="btn btn-primario btn-grande" disabled={guardando}>
              {guardando ? 'Guardando…' : form.id ? 'Guardar cambios' : 'Crear evento'}
            </button>
          </form>
        )}
      </Hoja>
    </div>
  )
}

function TarjetaEvento({ ev, pasado, perfil, integrantes, respuestas, puedeEditar, puedeEliminar, onResponder, onEditar, onEliminar }) {
  const [verLista, setVerLista] = useState(false)
  const { dia, mes } = diaYMes(ev.fecha)
  const mia = respuestas.find((r) => r.integrante_id === perfil?.id)?.asistira
  const nombre = (id) => integrantes.find((i) => i.id === id)?.nombre ?? 'Alguien'
  const van = respuestas.filter((r) => r.asistira === true)
  const noVan = respuestas.filter((r) => r.asistira === false)
  const sinResponder = integrantes.filter((i) => !respuestas.some((r) => r.integrante_id === i.id))

  return (
    <article className={`tarjeta evento ${pasado ? 'evento-pasado' : ''}`}>
      <div className="evento-cabecera">
        <div className="calendario-mini">
          <span>{mes}</span>
          <strong>{dia}</strong>
        </div>
        <div className="fila-texto">
          <h3>{ev.titulo}</h3>
          <span className="texto-suave texto-chico">
            {fechaLarga(ev.fecha)} · {hora(ev.fecha)} h
          </span>
        </div>
        {(puedeEditar || puedeEliminar) && (
          <div className="acciones-chicas">
            {puedeEditar && (
              <button className="btn-icono btn-icono-chico" onClick={onEditar} aria-label="Editar">
                <Pencil size={15} />
              </button>
            )}
            {(puedeEliminar || ev.creado_por === perfil?.id) && (
              <button className="btn-icono btn-icono-chico" onClick={onEliminar} aria-label="Eliminar">
                <Trash2 size={15} />
              </button>
            )}
          </div>
        )}
      </div>

      {ev.lugar && (
        <a className="evento-lugar" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.lugar)}`} target="_blank" rel="noreferrer">
          <MapPin size={15} /> {ev.lugar}
        </a>
      )}
      {ev.descripcion && <p className="publicacion-texto">{ev.descripcion}</p>}

      {ev.invitacion_url && (
        <div className="evento-invitacion">
          <img src={ev.invitacion_url} alt={`Invitación a ${ev.titulo}`} loading="lazy" decoding="async" />
          <a href={ev.invitacion_url} download target="_blank" rel="noreferrer" className="btn btn-secundario btn-chico">
            <Download size={14} /> Descargar invitación
          </a>
        </div>
      )}

      {!pasado && (
        <div className="rsvp">
          <button className={`btn ${mia === true ? 'btn-exito' : 'btn-secundario'}`} onClick={() => onResponder(ev.id, true)}>
            <Check size={16} /> Voy
          </button>
          <button className={`btn ${mia === false ? 'btn-apagado' : 'btn-secundario'}`} onClick={() => onResponder(ev.id, false)}>
            <X size={16} /> No voy
          </button>
        </div>
      )}

      <button className="asistencia-resumen" onClick={() => setVerLista(!verLista)} aria-expanded={verLista}>
        <span className="pila-avatares">
          {van.slice(0, 5).map((r) => (
            <Avatar key={r.integrante_id} nombre={nombre(r.integrante_id)} size={26} />
          ))}
        </span>
        <span className="texto-chico">
          <strong className="positivo">{van.length} van</strong> · {noVan.length} no · {sinResponder.length} sin responder
        </span>
        <ChevronDown size={16} className={verLista ? 'girado' : ''} />
      </button>

      {verLista && (
        <div className="asistencia-detalle texto-chico">
          <p><strong className="positivo">Van:</strong> {van.map((r) => nombre(r.integrante_id)).join(', ') || '—'}</p>
          <p><strong className="negativo">No van:</strong> {noVan.map((r) => nombre(r.integrante_id)).join(', ') || '—'}</p>
          {sinResponder.length > 0 && <p><strong>Sin responder:</strong> {sinResponder.map((i) => i.nombre).join(', ')}</p>}
        </div>
      )}
    </article>
  )
}
