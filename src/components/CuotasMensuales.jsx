import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2, ChevronDown, Target } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos, useTiempoReal } from '../lib/datos'
import { dinero, fechaCorta, hoyISO, mesActualISO, nombreMes, sumarMeses } from '../lib/formato'
import { Avatar, Campo, ErrorCarga, Esqueleto, Hoja, useConfirmar, useToast } from './ui'

// Estado de cada integrante (misma regla de siempre):
// - 'completo': alcanzó la meta, o pagó algo y no hay meta cargada
// - 'parcial': hay meta, pagó algo pero todavía no llega
// - 'pendiente': no pagó nada este mes
function estadoDe(esperado, acumulado) {
  if (acumulado <= 0) return 'pendiente'
  if (esperado > 0 && acumulado < esperado) return 'parcial'
  return 'completo'
}

export default function CuotasMensuales() {
  const { perfil, puede } = usePerfil()
  const toast = useToast()
  const confirmar = useConfirmar()
  const puedeEditar = puede('contabilidad', 'editar')
  const [mes, setMes] = useState(mesActualISO())
  const [abierta, setAbierta] = useState(null)
  const [pago, setPago] = useState(null) // formulario de pago
  const [meta, setMeta] = useState(null) // formulario de meta

  const { datos, cargando, error, recargar } = useDatos(async () => {
    const [integrantes, cuotas, pagos] = await Promise.all([
      q(supabase.from('perfiles').select('id, nombre').order('nombre')),
      q(supabase.from('cuotas_mensuales').select('*').eq('mes', mes)),
      q(supabase.from('pagos_integrante').select('*').eq('mes', mes).order('fecha', { ascending: false }))
    ])
    return { integrantes, cuotas, pagos }
  }, [mes])

  useTiempoReal('cuotas', ['cuotas_mensuales', 'pagos_integrante'], recargar)

  async function guardarPago(e) {
    e.preventDefault()
    const monto = Number(String(pago.monto).replace(',', '.'))
    if (!(monto > 0)) return toast.error('El monto tiene que ser mayor a 0.')
    const campos = { monto, fecha: pago.fecha, nota: pago.nota.trim() || null }
    const { error } = pago.id
      ? await supabase.from('pagos_integrante').update(campos).eq('id', pago.id)
      : await supabase.from('pagos_integrante').insert({ ...campos, mes, integrante_id: pago.integrante_id, creado_por: perfil.id })
    if (error) return toast.error(error)
    toast.ok(pago.id ? 'Pago actualizado' : 'Pago registrado')
    setPago(null)
    recargar()
  }

  async function eliminarPago(p, nombre) {
    if (!(await confirmar({ titulo: '¿Eliminar este pago?', mensaje: `${dinero(p.monto)} de ${nombre}` }))) return
    const { error } = await supabase.from('pagos_integrante').delete().eq('id', p.id)
    if (error) return toast.error(error)
    toast.ok('Pago eliminado')
    setPago(null)
    recargar()
  }

  async function guardarMeta(e) {
    e.preventDefault()
    const valor = Number(String(meta.valor || 0).replace(',', '.'))
    if (valor < 0) return toast.error('La meta no puede ser negativa.')
    const ids = meta.todas ? datos.integrantes.map((i) => i.id) : [meta.integrante_id]
    const { error } = await supabase
      .from('cuotas_mensuales')
      .upsert(ids.map((integrante_id) => ({ mes, integrante_id, monto_esperado: valor })), { onConflict: 'mes,integrante_id' })
    if (error) return toast.error(error)
    toast.ok('Meta guardada')
    setMeta(null)
    recargar()
  }

  const cabecera = (
    <div className="selector-mes">
      <button className="btn-icono" onClick={() => setMes(sumarMeses(mes, -1))} aria-label="Mes anterior">
        <ChevronLeft size={20} />
      </button>
      <strong>{nombreMes(mes)}</strong>
      <button className="btn-icono" onClick={() => setMes(sumarMeses(mes, 1))} disabled={mes >= mesActualISO()} aria-label="Mes siguiente">
        <ChevronRight size={20} />
      </button>
    </div>
  )

  if (cargando) return <div className="pila">{cabecera}<Esqueleto filas={4} alto={60} /></div>
  if (error) return <div className="pila">{cabecera}<ErrorCarga mensaje={error} onReintentar={recargar} /></div>

  const { integrantes, cuotas, pagos } = datos
  const filas = integrantes.map((i) => {
    const esperado = Number(cuotas.find((c) => c.integrante_id === i.id)?.monto_esperado ?? 0)
    const misPagos = pagos.filter((p) => p.integrante_id === i.id)
    const acumulado = misPagos.reduce((a, p) => a + Number(p.monto), 0)
    return { ...i, esperado, misPagos, acumulado, estado: estadoDe(esperado, acumulado) }
  })
  const total = filas.reduce((a, f) => a + f.acumulado, 0)
  const cuenta = (e) => filas.filter((f) => f.estado === e).length
  const ETIQUETA = { completo: 'Pagó', parcial: 'Parcial', pendiente: 'Pendiente' }

  return (
    <div className="pila">
      {cabecera}

      <section className="tarjeta cuotas-resumen">
        <div>
          <span className="texto-suave texto-chico">Recaudado en cuotas</span>
          <strong className="monto-grande">{dinero(total)}</strong>
        </div>
        <div className="cuotas-contadores">
          <span className="punto punto-ok">{cuenta('completo')} pagaron</span>
          {cuenta('parcial') > 0 && <span className="punto punto-parcial">{cuenta('parcial')} parcial</span>}
          <span className="punto punto-pendiente">{cuenta('pendiente')} faltan</span>
        </div>
        {puedeEditar && (
          <button className="btn-texto" onClick={() => setMeta({ todas: true, valor: '' })}>
            <Target size={14} /> Definir la misma meta para todas
          </button>
        )}
      </section>

      <ul className="tarjeta tarjeta-lista cuotas">
        {filas.map((f) => (
          <li key={f.id} className={abierta === f.id ? 'abierta' : ''}>
            <button className="cuota-fila" onClick={() => setAbierta(abierta === f.id ? null : f.id)} aria-expanded={abierta === f.id}>
              <Avatar nombre={f.nombre} size={34} />
              <span className="fila-texto">
                <strong>{f.nombre}</strong>
                <span className="texto-suave texto-chico">
                  {dinero(f.acumulado)}
                  {f.esperado > 0 && ` de ${dinero(f.esperado)}`}
                </span>
              </span>
              <span className={`estado estado-${f.estado}`}>
                {f.estado === 'parcial' ? `Faltan ${dinero(f.esperado - f.acumulado)}` : ETIQUETA[f.estado]}
              </span>
              <ChevronDown size={16} className={`texto-suave ${abierta === f.id ? 'girado' : ''}`} />
            </button>

            {f.esperado > 0 && (
              <div className="barra barra-fina cuota-barra">
                <div className="barra-relleno" style={{ width: `${Math.min(100, (f.acumulado / f.esperado) * 100)}%` }} />
              </div>
            )}

            {abierta === f.id && (
              <div className="cuota-detalle">
                {f.misPagos.length === 0 ? (
                  <p className="texto-suave texto-chico">Sin pagos este mes.</p>
                ) : (
                  <ul className="pagos">
                    {f.misPagos.map((p) => (
                      <li key={p.id}>
                        <strong className="positivo">{dinero(p.monto)}</strong>
                        <span className="texto-suave texto-chico">
                          {fechaCorta(p.fecha)}
                          {p.nota && ` · ${p.nota}`}
                        </span>
                        {puedeEditar && (
                          <span className="acciones-chicas">
                            <button className="btn-icono btn-icono-chico" onClick={() => setPago({ ...p, monto: String(p.monto), nota: p.nota ?? '', nombre: f.nombre })} aria-label="Editar pago">
                              <Pencil size={14} />
                            </button>
                            <button className="btn-icono btn-icono-chico" onClick={() => eliminarPago(p, f.nombre)} aria-label="Eliminar pago">
                              <Trash2 size={14} />
                            </button>
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {puedeEditar && (
                  <div className="fila-botones">
                    <button className="btn btn-primario btn-chico" onClick={() => setPago({ integrante_id: f.id, nombre: f.nombre, monto: '', fecha: hoyISO(), nota: '' })}>
                      <Plus size={15} /> Registrar pago
                    </button>
                    <button className="btn btn-secundario btn-chico" onClick={() => setMeta({ integrante_id: f.id, nombre: f.nombre, valor: f.esperado > 0 ? String(f.esperado) : '' })}>
                      <Target size={15} /> {f.esperado > 0 ? 'Cambiar meta' : 'Definir meta'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      <Hoja abierta={!!pago} onCerrar={() => setPago(null)} titulo={pago?.id ? `Editar pago de ${pago?.nombre}` : `Pago de ${pago?.nombre}`} chica>
        {pago && (
          <form className="form" onSubmit={guardarPago}>
            <Campo etiqueta="Monto">
              <input inputMode="decimal" className="input-monto" value={pago.monto} onChange={(e) => setPago({ ...pago, monto: e.target.value.replace(/[^\d.,]/g, '') })} required autoFocus placeholder="0" />
            </Campo>
            <div className="dos-columnas">
              <Campo etiqueta="Fecha">
                <input type="date" value={pago.fecha} onChange={(e) => setPago({ ...pago, fecha: e.target.value })} required />
              </Campo>
              <Campo etiqueta="Nota">
                <input value={pago.nota} onChange={(e) => setPago({ ...pago, nota: e.target.value })} placeholder="Opcional" maxLength={100} />
              </Campo>
            </div>
            <button className="btn btn-primario btn-grande">{pago.id ? 'Guardar cambios' : 'Registrar pago'}</button>
          </form>
        )}
      </Hoja>

      <Hoja abierta={!!meta} onCerrar={() => setMeta(null)} titulo={meta?.todas ? `Meta de ${nombreMes(mes)} para todas` : `Meta de ${meta?.nombre}`} chica>
        {meta && (
          <form className="form" onSubmit={guardarMeta}>
            <Campo etiqueta="Cuota esperada del mes" ayuda="Dejala en 0 si no hay un monto fijo.">
              <input inputMode="decimal" className="input-monto" value={meta.valor} onChange={(e) => setMeta({ ...meta, valor: e.target.value.replace(/[^\d.,]/g, '') })} autoFocus placeholder="0" />
            </Campo>
            <button className="btn btn-primario btn-grande">Guardar meta</button>
          </form>
        )}
      </Hoja>
    </div>
  )
}
