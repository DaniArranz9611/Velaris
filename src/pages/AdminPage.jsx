import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { ShieldCheck, UserPlus, Trash2, Mail, ChevronDown, Crown } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos, useTiempoReal } from '../lib/datos'
import { relativo } from '../lib/formato'
import { Avatar, Cabecera, Campo, ErrorCarga, Esqueleto, Hoja, Interruptor, useConfirmar, useToast } from '../components/ui'

// "notificaciones" existe en la base pero no tiene ninguna función todavía: no se muestra.
const MODULOS = [
  { clave: 'lecturas', etiqueta: 'Libros' },
  { clave: 'eventos', etiqueta: 'Eventos' },
  { clave: 'contabilidad', etiqueta: 'Cuentas' },
  { clave: 'encuestas', etiqueta: 'Encuestas' }
]
const NIVELES = [
  { valor: 'ninguno', etiqueta: 'Sin acceso' },
  { valor: 'ver', etiqueta: 'Ver' },
  { valor: 'editar', etiqueta: 'Crear y editar' },
  { valor: 'administrar', etiqueta: 'Administrar' }
]
const INVITACION_VACIA = { email: '', es_admin_global: false, lecturas: 'ver', eventos: 'ver', contabilidad: 'ver', encuestas: 'ver' }

export default function AdminPage() {
  const { perfil, esAdmin } = usePerfil()
  const toast = useToast()
  const confirmar = useConfirmar()
  const [invitacion, setInvitacion] = useState(null)
  const [abierta, setAbierta] = useState(null)

  const { datos, cargando, error, recargar } = useDatos(async () => {
    const [integrantes, permisos, invitaciones] = await Promise.all([
      q(supabase.from('perfiles').select('*').order('nombre')),
      q(supabase.from('permisos_modulo').select('*')),
      q(supabase.from('invitaciones').select('*').order('created_at', { ascending: false }))
    ])
    return { integrantes, permisos, invitaciones }
  }, [])

  useTiempoReal('admin', ['perfiles', 'permisos_modulo', 'invitaciones'], recargar)

  if (!esAdmin) return <Navigate to="/dashboard" replace />

  const nivelDe = (id, modulo) => datos?.permisos.find((p) => p.integrante_id === id && p.modulo === modulo)?.nivel ?? 'ver'

  async function cambiarNivel(id, modulo, nivel) {
    const { error } = await supabase.from('permisos_modulo').upsert({ integrante_id: id, modulo, nivel }, { onConflict: 'integrante_id,modulo' })
    if (error) return toast.error(error)
    toast.ok('Permiso actualizado')
    recargar()
  }

  async function cambiarAdmin(m, valor) {
    const ok = await confirmar({
      titulo: valor ? `¿Hacer administradora a ${m.nombre}?` : `¿Quitarle la administración a ${m.nombre}?`,
      mensaje: valor ? 'Va a tener control total sobre todo el club, incluidas las cuentas y los permisos.' : undefined,
      aceptar: valor ? 'Hacer admin' : 'Quitar',
      peligro: !valor
    })
    if (!ok) return
    const { error } = await supabase.from('perfiles').update({ es_admin_global: valor }).eq('id', m.id)
    if (error) return toast.error(error)
    recargar()
  }

  async function eliminar(m) {
    const ok = await confirmar({
      titulo: `¿Quitar a ${m.nombre} del club?`,
      mensaje: 'Pierde el acceso a la app y se borran sus reseñas, teorías, avances, lista de deseados y su historial de pagos de cuotas. Los movimientos de la caja (y el saldo) no cambian. Si la volvés a invitar, entra con un perfil nuevo.'
    })
    if (!ok) return
    const { data, error } = await supabase.from('perfiles').delete().eq('id', m.id).select('id')
    if (error) return toast.error(error)
    if (!data?.length) return toast.error('No se pudo quitar (sin permiso).')
    toast.ok(`${m.nombre} ya no forma parte del club`)
    recargar()
  }

  async function invitar(e) {
    e.preventDefault()
    const inv = invitacion
    const { error } = await supabase.from('invitaciones').upsert(
      {
        email: inv.email.trim().toLowerCase(),
        es_admin_global: inv.es_admin_global,
        nivel_lecturas: inv.lecturas,
        nivel_eventos: inv.eventos,
        nivel_contabilidad: inv.contabilidad,
        nivel_encuestas: inv.encuestas,
        nivel_notificaciones: 'ver',
        invitado_por: perfil.id
      },
      { onConflict: 'email' }
    )
    if (error) return toast.error(error)
    toast.ok('Invitación guardada. Avisale que entre a la app con ese email.')
    setInvitacion(null)
    recargar()
  }

  async function cancelarInvitacion(email) {
    const { error } = await supabase.from('invitaciones').delete().eq('email', email)
    if (error) return toast.error(error)
    recargar()
  }

  return (
    <div className="pagina">
      <Cabecera
        icono={ShieldCheck}
        titulo="Administración"
        subtitulo="Integrantes y permisos"
        accion={
          <button className="btn btn-primario btn-chico" onClick={() => setInvitacion({ ...INVITACION_VACIA })}>
            <UserPlus size={16} /> Invitar
          </button>
        }
      />

      {error && <ErrorCarga mensaje={error} onReintentar={recargar} />}

      {cargando ? (
        <Esqueleto filas={4} alto={60} />
      ) : !datos ? null : (
        <>
          {datos.invitaciones.length > 0 && (
            <section className="tarjeta">
              <div className="tarjeta-etiqueta">
                <Mail size={15} /> Invitaciones pendientes
              </div>
              <ul className="lista-simple">
                {datos.invitaciones.map((inv) => (
                  <li key={inv.email} className="fila-enlace">
                    <span className="fila-texto">
                      <strong>{inv.email}</strong>
                      <span className="texto-suave texto-chico">
                        {inv.es_admin_global ? 'Administradora' : 'Integrante'} · {relativo(inv.created_at)}
                      </span>
                    </span>
                    <button className="btn btn-chico btn-secundario" onClick={() => cancelarInvitacion(inv.email)}>
                      Cancelar
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <ul className="tarjeta tarjeta-lista">
            {datos.integrantes.map((m) => {
              const yo = m.id === perfil.id
              return (
                <li key={m.id}>
                  <button className="fila-enlace" onClick={() => setAbierta(abierta === m.id ? null : m.id)} aria-expanded={abierta === m.id}>
                    <Avatar nombre={m.nombre} size={38} />
                    <span className="fila-texto">
                      <strong>
                        {m.nombre} {yo && <span className="texto-suave">(vos)</span>}
                      </strong>
                      <span className="texto-suave texto-chico">
                        {m.es_admin_global ? (
                          <>
                            <Crown size={11} /> Administradora
                          </>
                        ) : (
                          MODULOS.map((mod) => `${mod.etiqueta}: ${NIVELES.find((n) => n.valor === nivelDe(m.id, mod.clave))?.etiqueta}`).join(' · ')
                        )}
                      </span>
                    </span>
                    <ChevronDown size={16} className={`texto-suave ${abierta === m.id ? 'girado' : ''}`} />
                  </button>

                  {abierta === m.id && (
                    <div className="admin-detalle">
                      <Interruptor activo={m.es_admin_global} onCambiar={(v) => !yo && cambiarAdmin(m, v)}>
                        Administradora (control total){yo && ' — no podés quitártelo a vos misma'}
                      </Interruptor>
                      {!m.es_admin_global && (
                        <div className="permisos-grilla">
                          {MODULOS.map((mod) => (
                            <Campo key={mod.clave} etiqueta={mod.etiqueta}>
                              <select value={nivelDe(m.id, mod.clave)} onChange={(e) => cambiarNivel(m.id, mod.clave, e.target.value)}>
                                {NIVELES.map((n) => (
                                  <option key={n.valor} value={n.valor}>
                                    {n.etiqueta}
                                  </option>
                                ))}
                              </select>
                            </Campo>
                          ))}
                        </div>
                      )}
                      {!yo && (
                        <button className="btn btn-peligro-suave btn-chico" onClick={() => eliminar(m)}>
                          <Trash2 size={15} /> Quitar del club
                        </button>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}

      <Hoja abierta={!!invitacion} onCerrar={() => setInvitacion(null)} titulo="Invitar al club">
        {invitacion && (
          <form className="form" onSubmit={invitar}>
            <p className="texto-suave texto-chico">Solo pueden entrar los emails invitados. Cuando entre por primera vez, recibe estos permisos.</p>
            <Campo etiqueta="Email">
              <input type="email" inputMode="email" value={invitacion.email} onChange={(e) => setInvitacion({ ...invitacion, email: e.target.value })} required autoFocus />
            </Campo>
            <Interruptor activo={invitacion.es_admin_global} onCambiar={(v) => setInvitacion({ ...invitacion, es_admin_global: v })}>
              Administradora (control total)
            </Interruptor>
            {!invitacion.es_admin_global && (
              <div className="permisos-grilla">
                {MODULOS.map((mod) => (
                  <Campo key={mod.clave} etiqueta={mod.etiqueta}>
                    <select value={invitacion[mod.clave]} onChange={(e) => setInvitacion({ ...invitacion, [mod.clave]: e.target.value })}>
                      {NIVELES.map((n) => (
                        <option key={n.valor} value={n.valor}>
                          {n.etiqueta}
                        </option>
                      ))}
                    </select>
                  </Campo>
                ))}
              </div>
            )}
            <button className="btn btn-primario btn-grande">
              <UserPlus size={18} /> Guardar invitación
            </button>
          </form>
        )}
      </Hoja>
    </div>
  )
}
