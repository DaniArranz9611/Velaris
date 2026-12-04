import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Wallet2, Plus, Receipt, TrendingUp, TrendingDown, Trash2, Image as ImageIcon } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { q, useDatos, useTiempoReal } from '../lib/datos'
import { dinero, fechaCorta, hoyISO, mesActualISO, nombreMes } from '../lib/formato'
import { subirImagen, urlVisible } from '../lib/imagenes'
import { Cabecera, Campo, ErrorCarga, Esqueleto, Hoja, Segmentado, SelectorFoto, Vacio, useConfirmar, useToast } from '../components/ui'
import CuotasMensuales from '../components/CuotasMensuales'
import ListasCompras from '../components/ListasCompras'

export default function ContabilidadPage() {
  const { perfil, puede } = usePerfil()
  const toast = useToast()
  const confirmar = useConfirmar()
  const puedeEditar = puede('contabilidad', 'editar')
  const puedeEliminar = puede('contabilidad', 'administrar')
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'movimientos'
  const [form, setForm] = useState(null)
  const [ticket, setTicket] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [verTicket, setVerTicket] = useState(null)

  const { datos, cargando, error, recargar } = useDatos(async () => {
    const [movimientos, eventos] = await Promise.all([
      q(supabase.from('movimientos').select('*, eventos(titulo)').order('fecha', { ascending: false }).order('created_at', { ascending: false })),
      q(supabase.from('eventos').select('id, titulo, fecha').order('fecha', { ascending: false }))
    ])
    return { movimientos, eventos }
  }, [])

  useTiempoReal('movimientos', ['movimientos'], recargar)

  const movimientos = datos?.movimientos ?? []
  const eventos = datos?.eventos ?? []
  const mes = mesActualISO().slice(0, 7)
  const signo = (m) => (m.tipo === 'ingreso' ? 1 : -1) * Number(m.monto)
  const saldo = movimientos.reduce((acc, m) => acc + signo(m), 0)
  const delMes = movimientos.filter((m) => m.fecha.slice(0, 7) === mes)
  const ingresosMes = delMes.filter((m) => m.tipo === 'ingreso').reduce((a, m) => a + Number(m.monto), 0)
  const gastosMes = delMes.filter((m) => m.tipo === 'egreso').reduce((a, m) => a + Number(m.monto), 0)

  const porMes = movimientos.reduce((acc, m) => {
    ;(acc[m.fecha.slice(0, 7)] ??= []).push(m)
    return acc
  }, {})
  for (const lista of Object.values(porMes)) lista.sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.created_at).localeCompare(String(a.created_at)))

  function nuevo() {
    setForm({ tipo: 'egreso', descripcion: '', categoria: '', monto: '', fecha: hoyISO(), evento_id: '' })
  }

  async function guardar(e) {
    e.preventDefault()
    const monto = Number(String(form.monto).replace(',', '.'))
    if (!(monto > 0)) return toast.error('El monto tiene que ser mayor a 0.')
    setGuardando(true)
    try {
      const ticket_url = ticket ? await subirImagen('tickets', ticket, perfil.id, 'ticket') : form.ticket_url ?? null
      const campos = {
        tipo: form.tipo,
        descripcion: form.descripcion.trim(),
        categoria: form.categoria.trim() || null,
        monto,
        fecha: form.fecha,
        evento_id: form.evento_id || null,
        ticket_url
      }
      const { data, error } = form.id
        ? await supabase.from('movimientos').update(campos).eq('id', form.id).select('id')
        : await supabase.from('movimientos').insert({ ...campos, creado_por: perfil.id }).select('id')
      if (error) throw error
      if (!data?.length) throw new Error('No tenés permiso para modificar movimientos.')
      toast.ok(form.id ? 'Movimiento actualizado' : 'Movimiento registrado')
      setForm(null)
      setTicket(null)
      recargar()
    } catch (err) {
      toast.error(err)
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar() {
    if (!(await confirmar({ titulo: '¿Eliminar este movimiento?', mensaje: `${form.descripcion} · ${dinero(form.monto)}. El saldo se recalcula.` }))) return
    const { data, error } = await supabase.from('movimientos').delete().eq('id', form.id).select('id')
    if (error) return toast.error(error)
    if (!data?.length) return toast.error('Solo una administradora de contabilidad puede eliminar movimientos.')
    toast.ok('Movimiento eliminado')
    setForm(null)
    recargar()
  }

  async function abrirTicket(url) {
    setVerTicket({ cargando: true })
    setVerTicket({ url: await urlVisible(url) })
  }

  return (
    <div className="pagina">
      <Cabecera
        icono={Wallet2}
        titulo="Cuentas"
        subtitulo="Caja del club"
        accion={
          puedeEditar && tab === 'movimientos' && (
            <button className="btn btn-primario btn-chico" onClick={nuevo}>
              <Plus size={16} /> Movimiento
            </button>
          )
        }
      />

      <section className="tarjeta tarjeta-destacada saldo-tarjeta">
        <span className="texto-suave texto-chico">Saldo actual</span>
        {cargando ? <div className="esqueleto" style={{ height: 40, width: 160 }} /> : <strong className={`monto-enorme ${saldo >= 0 ? '' : 'negativo'}`}>{dinero(saldo)}</strong>}
        <div className="saldo-mes">
          <span>
            <TrendingUp size={14} className="positivo" /> {dinero(ingresosMes)} <span className="texto-suave">entró este mes</span>
          </span>
          <span>
            <TrendingDown size={14} className="negativo" /> {dinero(gastosMes)} <span className="texto-suave">salió</span>
          </span>
        </div>
      </section>

      <Segmentado
        valor={tab}
        onCambiar={(t) => setParams({ tab: t }, { replace: true })}
        opciones={[
          { valor: 'movimientos', etiqueta: 'Movimientos' },
          { valor: 'cuotas', etiqueta: 'Cuotas' },
          { valor: 'compras', etiqueta: 'Compras' }
        ]}
      />

      {error && <ErrorCarga mensaje={error} onReintentar={recargar} />}

      {tab === 'cuotas' && <CuotasMensuales />}
      {tab === 'compras' && <ListasCompras eventos={eventos} />}

      {tab === 'movimientos' &&
        (cargando ? (
          <Esqueleto filas={4} alto={56} />
        ) : movimientos.length === 0 ? (
          <Vacio icono={Receipt} titulo="Sin movimientos">
            Registrá ingresos (cuotas) y gastos (meriendas, libros…).
          </Vacio>
        ) : (
          Object.entries(porMes)
            .sort(([a], [b]) => b.localeCompare(a))
            .map(([clave, lista]) => {
            const neto = lista.reduce((a, m) => a + signo(m), 0)
            return (
              <section key={clave} className="tarjeta tarjeta-lista">
                <div className="lista-titulo">
                  <span>{nombreMes(clave + '-01')}</span>
                  <span className={neto >= 0 ? 'positivo' : 'negativo'}>
                    {neto >= 0 ? '+' : ''}
                    {dinero(neto)}
                  </span>
                </div>
                <ul className="movimientos">
                  {lista.map((m) => (
                    <li key={m.id}>
                      <button
                        className="movimiento"
                        onClick={() => (puedeEditar ? setForm({ ...m, categoria: m.categoria ?? '', evento_id: m.evento_id ?? '', monto: String(m.monto) }) : m.ticket_url && abrirTicket(m.ticket_url))}
                        disabled={!puedeEditar && !m.ticket_url}
                      >
                        <span className={`movimiento-icono ${m.tipo}`}>{m.tipo === 'ingreso' ? <TrendingUp size={16} /> : <TrendingDown size={16} />}</span>
                        <span className="fila-texto">
                          <strong>{m.descripcion}</strong>
                          <span className="texto-suave texto-chico">
                            {fechaCorta(m.fecha)}
                            {m.categoria && ` · ${m.categoria}`}
                            {m.eventos && ` · ${m.eventos.titulo}`}
                            {m.ticket_url && ' · 🧾'}
                          </span>
                        </span>
                        <span className={`movimiento-monto ${m.tipo === 'ingreso' ? 'positivo' : 'negativo'}`}>
                          {m.tipo === 'ingreso' ? '+' : '−'}
                          {dinero(m.monto)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })
        ))}

      <Hoja abierta={!!form} onCerrar={() => { setForm(null); setTicket(null) }} titulo={form?.id ? 'Editar movimiento' : 'Nuevo movimiento'}>
        {form && (
          <form className="form" onSubmit={guardar}>
            <Segmentado
              valor={form.tipo}
              onCambiar={(tipo) => setForm({ ...form, tipo })}
              opciones={[
                { valor: 'egreso', etiqueta: 'Gasto' },
                { valor: 'ingreso', etiqueta: 'Ingreso' }
              ]}
            />
            <Campo etiqueta="Monto">
              <input inputMode="decimal" value={form.monto} onChange={(e) => setForm({ ...form, monto: e.target.value.replace(/[^\d.,]/g, '') })} required placeholder="0" className="input-monto" />
            </Campo>
            <Campo etiqueta="Descripción">
              <input value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} required maxLength={200} placeholder={form.tipo === 'ingreso' ? 'Cuotas de diciembre' : 'Merienda de la juntada'} />
            </Campo>
            <div className="dos-columnas">
              <Campo etiqueta="Fecha">
                <input type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} required />
              </Campo>
              <Campo etiqueta="Categoría">
                <input value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} placeholder="comida, libro…" maxLength={60} />
              </Campo>
            </div>
            <Campo etiqueta="Evento (opcional)">
              <select value={form.evento_id} onChange={(e) => setForm({ ...form, evento_id: e.target.value })}>
                <option value="">Ninguno</option>
                {eventos.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.titulo}
                  </option>
                ))}
              </select>
            </Campo>
            <SelectorFoto archivo={ticket} onCambiar={setTicket} etiqueta="Adjuntar ticket o recibo" />
            {form.ticket_url && !ticket && (
              <button type="button" className="btn-texto" onClick={() => abrirTicket(form.ticket_url)}>
                <ImageIcon size={14} /> Ver ticket guardado
              </button>
            )}
            <button className="btn btn-primario btn-grande" disabled={guardando}>
              {guardando ? 'Guardando…' : form.id ? 'Guardar cambios' : 'Registrar'}
            </button>
            {form.id && puedeEliminar && (
              <button type="button" className="btn btn-peligro-suave" onClick={eliminar}>
                <Trash2 size={16} /> Eliminar movimiento
              </button>
            )}
          </form>
        )}
      </Hoja>

      <Hoja abierta={!!verTicket} onCerrar={() => setVerTicket(null)} titulo="Ticket">
        {verTicket?.url ? <img src={verTicket.url} alt="Ticket" className="ticket-imagen" /> : <Esqueleto filas={1} alto={300} />}
      </Hoja>
    </div>
  )
}
