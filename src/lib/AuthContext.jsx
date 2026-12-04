import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient'

const AuthContext = createContext(undefined)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let activo = true
    supabase.auth
      .getSession()
      .then(({ data }) => activo && setSession(data?.session ?? null))
      .catch(() => activo && setSession(null))
      .finally(() => activo && setLoading(false))

    const { data } = supabase.auth.onAuthStateChange((_evento, nueva) => {
      setSession(nueva)
      setLoading(false)
    })

    return () => {
      activo = false
      data?.subscription?.unsubscribe()
    }
  }, [])

  const valor = useMemo(() => ({ session, loading }), [session, loading])
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) throw new Error('useAuth debe usarse dentro de un AuthProvider')
  return context
}
