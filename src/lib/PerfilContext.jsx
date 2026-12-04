import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient'
import { useAuth } from './AuthContext'
import { mensajeError } from './datos'

const PerfilContext = createContext(undefined)
const MODULOS = ['contabilidad', 'lecturas', 'eventos', 'notificaciones', 'encuestas']
const ORDEN = { ninguno: 0, ver: 1, editar: 2, administrar: 3 }

// Si la persona inició sesión pero no tiene perfil (fue eliminada del club, o es
// una cuenta vieja), intentamos recuperarlo con su invitación.
async function recuperarPerfil(user) {
  const { data, error } = await supabase.rpc('reclamar_invitacion')
  if (!error) return data === true

  // La función todavía no existe (no se ejecutó sql/13): comportamiento anterior.
  if (error.code === 'PGRST202' || /reclamar_invitacion/.test(error.message ?? '')) {
    const nombre = user.email?.split('@')[0] ?? 'Sin nombre'
    const { error: e1 } = await supabase
      .from('perfiles')
      .upsert({ id: user.id, nombre, es_admin_global: false }, { onConflict: 'id' })
    if (e1) return false
    await supabase
      .from('permisos_modulo')
      .upsert(MODULOS.map((modulo) => ({ integrante_id: user.id, modulo, nivel: 'ver' })), {
        onConflict: 'integrante_id,modulo',
        ignoreDuplicates: true
      })
    return true
  }
  throw error
}

export function PerfilProvider({ children }) {
  const { session } = useAuth()
  const userId = session?.user?.id
  const [perfil, setPerfil] = useState(null)
  const [permisos, setPermisos] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sinAcceso, setSinAcceso] = useState(false)

  const cargar = useCallback(async () => {
    if (!userId) {
      setPerfil(null)
      setPermisos({})
      setSinAcceso(false)
      setLoading(false)
      return
    }
    try {
      setError('')
      let { data: perfilData, error: e1 } = await supabase.from('perfiles').select('*').eq('id', userId).maybeSingle()
      if (e1) throw e1

      if (!perfilData) {
        const ok = await recuperarPerfil(session.user)
        if (!ok) {
          setSinAcceso(true)
          setPerfil(null)
          return
        }
        ;({ data: perfilData } = await supabase.from('perfiles').select('*').eq('id', userId).maybeSingle())
      }

      const { data: permisosData, error: e2 } = await supabase
        .from('permisos_modulo')
        .select('modulo, nivel')
        .eq('integrante_id', userId)
      if (e2) throw e2

      setSinAcceso(!perfilData)
      setPerfil(perfilData ?? null)
      setPermisos(Object.fromEntries((permisosData ?? []).map((p) => [p.modulo, p.nivel])))
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  useEffect(() => {
    setLoading(true)
    cargar()
  }, [cargar])

  // Si una admin cambia mis permisos o mi nombre desde otro dispositivo, me entero al instante.
  useEffect(() => {
    if (!userId) return
    const canal = supabase
      .channel(`mi-perfil-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'perfiles', filter: `id=eq.${userId}` }, () => cargar())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'permisos_modulo', filter: `integrante_id=eq.${userId}` }, () => cargar())
      .subscribe()
    return () => {
      supabase.removeChannel(canal)
    }
  }, [userId, cargar])

  const puede = useCallback(
    (modulo, nivelMinimo) => {
      if (perfil?.es_admin_global) return true
      const actual = permisos[modulo]
      return actual ? ORDEN[actual] >= ORDEN[nivelMinimo] : false
    },
    [perfil, permisos]
  )

  const valor = useMemo(
    () => ({ perfil, permisos, loading, error, sinAcceso, puede, recargar: cargar, esAdmin: !!perfil?.es_admin_global }),
    [perfil, permisos, loading, error, sinAcceso, puede, cargar]
  )

  return <PerfilContext.Provider value={valor}>{children}</PerfilContext.Provider>
}

export function usePerfil() {
  const context = useContext(PerfilContext)
  if (context === undefined) throw new Error('usePerfil debe usarse dentro de un PerfilProvider')
  return context
}
