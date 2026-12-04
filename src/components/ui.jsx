import { Component, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X, CheckCircle2, AlertTriangle, Info } from 'lucide-react'
import { iniciales } from '../lib/formato'

/* ------------------------------------------------------------------ */
/* Avisos flotantes (toasts)                                           */
/* ------------------------------------------------------------------ */
const ToastCtx = createContext(null)

export function ToastProvider({ children }) {
  const [avisos, setAvisos] = useState([])

  const cerrar = useCallback((id) => setAvisos((a) => a.filter((x) => x.id !== id)), [])
  const mostrar = useCallback(
    (tipo, texto, ms = tipo === 'error' ? 5000 : 2600) => {
      const id = Math.random()
      setAvisos((a) => [...a.slice(-2), { id, tipo, texto }])
      setTimeout(() => cerrar(id), ms)
    },
    [cerrar]
  )

  const api = useRef(null)
  if (!api.current) api.current = {}
  api.current.ok = (t) => mostrar('ok', t)
  api.current.error = (t) => mostrar('error', typeof t === 'string' ? t : t?.message ?? 'Algo salió mal.')
  api.current.info = (t) => mostrar('info', t)

  const Icono = { ok: CheckCircle2, error: AlertTriangle, info: Info }
  return (
    <ToastCtx.Provider value={api.current}>
      {children}
      {createPortal(
        <div className="toasts" role="status" aria-live="polite">
          {avisos.map((a) => {
            const I = Icono[a.tipo]
            return (
              <button key={a.id} className={`toast toast-${a.tipo}`} onClick={() => cerrar(a.id)}>
                <I size={18} />
                <span>{a.texto}</span>
              </button>
            )
          })}
        </div>,
        document.body
      )}
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)

/* ------------------------------------------------------------------ */
/* Confirmación (reemplaza al confirm() del navegador)                  */
/* ------------------------------------------------------------------ */
const ConfirmCtx = createContext(null)

export function ConfirmProvider({ children }) {
  const [pedido, setPedido] = useState(null)

  const confirmar = useCallback(
    (opciones) =>
      new Promise((resolver) => {
        setPedido({ titulo: '¿Seguro?', aceptar: 'Eliminar', peligro: true, ...opciones, resolver })
      }),
    []
  )

  function responder(valor) {
    pedido?.resolver(valor)
    setPedido(null)
  }

  return (
    <ConfirmCtx.Provider value={confirmar}>
      {children}
      <Hoja abierta={!!pedido} onCerrar={() => responder(false)} titulo={pedido?.titulo} chica>
        {pedido?.mensaje && <p className="texto-suave">{pedido.mensaje}</p>}
        <div className="fila-botones">
          <button className="btn btn-secundario" onClick={() => responder(false)}>
            Cancelar
          </button>
          <button className={`btn ${pedido?.peligro ? 'btn-peligro' : 'btn-primario'}`} onClick={() => responder(true)} autoFocus>
            {pedido?.aceptar}
          </button>
        </div>
      </Hoja>
    </ConfirmCtx.Provider>
  )
}

export const useConfirmar = () => useContext(ConfirmCtx)

/* ------------------------------------------------------------------ */
/* Hoja inferior / modal                                                */
/* ------------------------------------------------------------------ */
export function Hoja({ abierta, onCerrar, titulo, children, chica = false }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!abierta) return
    const alTeclado = (e) => e.key === 'Escape' && onCerrar()
    document.addEventListener('keydown', alTeclado)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', alTeclado)
      document.body.style.overflow = overflow
    }
  }, [abierta, onCerrar])

  if (!abierta) return null
  return createPortal(
    <div className="hoja-fondo" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className={`hoja ${chica ? 'hoja-chica' : ''}`} role="dialog" aria-modal="true" aria-label={titulo} ref={ref}>
        <div className="hoja-agarre" />
        <div className="hoja-cabecera">
          <h2>{titulo}</h2>
          <button className="btn-icono" onClick={onCerrar} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>
        <div className="hoja-cuerpo">{children}</div>
      </div>
    </div>,
    document.body
  )
}

/* ------------------------------------------------------------------ */
/* Piezas pequeñas                                                      */
/* ------------------------------------------------------------------ */
const COLORES_AVATAR = ['#8f7ac8', '#d48aa8', '#5fa8c9', '#6fbf94', '#d9a35b', '#c9786a', '#7f93d1', '#b38ad1']

export function Avatar({ nombre, size = 36 }) {
  let h = 0
  for (const c of nombre ?? '') h = (h * 31 + c.charCodeAt(0)) >>> 0
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4, background: COLORES_AVATAR[h % COLORES_AVATAR.length] }} aria-hidden="true">
      {iniciales(nombre)}
    </span>
  )
}

export function Cabecera({ icono: Icono, titulo, subtitulo, accion }) {
  return (
    <header className="cabecera">
      <div>
        <h1>
          {Icono && <Icono size={22} className="cabecera-icono" />}
          {titulo}
        </h1>
        {subtitulo && <p className="cabecera-sub">{subtitulo}</p>}
      </div>
      {accion}
    </header>
  )
}

export function Vacio({ icono: Icono, titulo, children }) {
  return (
    <div className="vacio">
      {Icono && <Icono size={28} />}
      {titulo && <strong>{titulo}</strong>}
      {children && <span>{children}</span>}
    </div>
  )
}

export function Esqueleto({ filas = 3, alto = 72 }) {
  return (
    <div className="esqueleto-lista" aria-busy="true" aria-label="Cargando">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="esqueleto" style={{ height: alto }} />
      ))}
    </div>
  )
}

export function ErrorCarga({ mensaje, onReintentar }) {
  return (
    <div className="aviso-error">
      <AlertTriangle size={18} />
      <span>{mensaje}</span>
      {onReintentar && (
        <button className="btn btn-chico btn-secundario" onClick={onReintentar}>
          Reintentar
        </button>
      )}
    </div>
  )
}

export function Segmentado({ opciones, valor, onCambiar }) {
  return (
    <div className="segmentado" role="tablist">
      {opciones.map((o) => (
        <button
          key={o.valor}
          role="tab"
          aria-selected={valor === o.valor}
          className={valor === o.valor ? 'activo' : ''}
          onClick={() => onCambiar(o.valor)}
        >
          {o.etiqueta}
          {o.cuenta != null && <span className="segmentado-cuenta">{o.cuenta}</span>}
        </button>
      ))}
    </div>
  )
}

export function Campo({ etiqueta, children, ayuda }) {
  return (
    <label className="campo">
      <span className="campo-etiqueta">{etiqueta}</span>
      {children}
      {ayuda && <span className="campo-ayuda">{ayuda}</span>}
    </label>
  )
}

export function Interruptor({ activo, onCambiar, children }) {
  return (
    <label className="interruptor">
      <input type="checkbox" checked={activo} onChange={(e) => onCambiar(e.target.checked)} />
      <span className="interruptor-pista" aria-hidden="true" />
      <span>{children}</span>
    </label>
  )
}

// Selector de foto con vista previa.
export function SelectorFoto({ archivo, onCambiar, etiqueta = 'Agregar foto', actual }) {
  const [vista, setVista] = useState(null)
  useEffect(() => {
    if (!archivo) return setVista(null)
    const url = URL.createObjectURL(archivo)
    setVista(url)
    return () => URL.revokeObjectURL(url)
  }, [archivo])

  const imagen = vista ?? actual
  return (
    <div className="selector-foto">
      {imagen && <img src={imagen} alt="" />}
      <label className="btn btn-secundario btn-chico">
        <input type="file" accept="image/*" hidden onChange={(e) => onCambiar(e.target.files?.[0] ?? null)} />
        {imagen ? 'Cambiar foto' : etiqueta}
      </label>
      {archivo && (
        <button type="button" className="btn-texto" onClick={() => onCambiar(null)}>
          Quitar
        </button>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Si algo explota, mostramos un mensaje en vez de una pantalla blanca  */
/* ------------------------------------------------------------------ */
export class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) {
    return { error }
  }
  componentDidCatch(error) {
    console.error(error)
  }
  render() {
    if (!this.state.error) return this.props.children
    const esCarga = /dynamically imported module|Loading chunk|Importing a module script failed/i.test(this.state.error?.message ?? '')
    return (
      <div className="pantalla-centro">
        <div className="tarjeta tarjeta-centro">
          <AlertTriangle size={32} className="texto-acento" />
          <h2>{esCarga ? 'Hay una versión nueva' : 'Algo salió mal'}</h2>
          <p className="texto-suave">
            {esCarga ? 'Recargá para usar la última versión de la app.' : 'No se perdió ningún dato. Recargá la app para seguir.'}
          </p>
          <button className="btn btn-primario" onClick={() => window.location.reload()}>
            Recargar
          </button>
        </div>
      </div>
    )
  }
}
