import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'

// Traduce errores técnicos de Supabase a algo que se entienda.
export function mensajeError(error) {
  if (!error) return ''
  const msg = String(error.message ?? error)
  if (/Failed to fetch|NetworkError|Load failed|network/i.test(msg)) return 'Sin conexión. Revisá tu internet y probá de nuevo.'
  if (/row-level security|permission denied|42501/i.test(msg)) return 'No tenés permiso para hacer esto.'
  if (/duplicate key|23505/i.test(msg)) return 'Eso ya existe.'
  if (/JWT|session|token.*expired/i.test(msg)) return 'Tu sesión venció. Cerrá sesión y volvé a entrar.'
  if (/payload too large|exceeded the maximum|too large/i.test(msg)) return 'El archivo es demasiado grande.'
  if (/mime type|invalid_mime/i.test(msg)) return 'Ese tipo de archivo no está permitido. Subí una imagen.'
  return msg
}

// Ejecuta una consulta de Supabase y lanza un Error legible si falla.
export async function q(consulta) {
  const { data, error } = await consulta
  if (error) throw new Error(mensajeError(error))
  return data
}

// Carga datos con estado de carga/error, evitando actualizar componentes ya desmontados
// y descartando respuestas viejas si se pide recargar varias veces seguidas.
export function useDatos(cargador, deps = []) {
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const pedido = useRef(0)
  const montado = useRef(true)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cargar = useCallback(cargador, deps)

  const recargar = useCallback(async () => {
    const id = ++pedido.current
    try {
      const resultado = await cargar()
      if (montado.current && id === pedido.current) {
        setDatos(resultado)
        setError('')
      }
    } catch (e) {
      if (montado.current && id === pedido.current) setError(mensajeError(e))
    } finally {
      if (montado.current && id === pedido.current) setCargando(false)
    }
  }, [cargar])

  useEffect(() => {
    montado.current = true
    setCargando(true)
    recargar()
    return () => {
      montado.current = false
    }
  }, [recargar])

  return { datos, setDatos, cargando, error, recargar }
}

// Escucha cambios en tiempo real de una o varias tablas y llama a `alCambiar`
// (agrupando ráfagas de cambios en una sola recarga).
export function useTiempoReal(nombre, tablas, alCambiar) {
  const ref = useRef(alCambiar)
  ref.current = alCambiar
  const clave = tablas.join(',')

  useEffect(() => {
    let timer
    const disparar = () => {
      clearTimeout(timer)
      timer = setTimeout(() => ref.current?.(), 350)
    }
    let canal = supabase.channel(`${nombre}-${Math.random().toString(36).slice(2, 8)}`)
    for (const tabla of clave.split(',')) {
      canal = canal.on('postgres_changes', { event: '*', schema: 'public', table: tabla }, disparar)
    }
    canal.subscribe()

    // Al volver a la app (desde otra app o con el celular bloqueado) refrescamos.
    const alVolver = () => document.visibilityState === 'visible' && disparar()
    document.addEventListener('visibilitychange', alVolver)

    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', alVolver)
      supabase.removeChannel(canal)
    }
  }, [nombre, clave])
}
