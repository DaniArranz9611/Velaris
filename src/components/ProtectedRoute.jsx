import { Navigate, useLocation } from 'react-router-dom'
import { LogOut, Lock } from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { usePerfil } from '../lib/PerfilContext'
import { supabase } from '../lib/supabaseClient'
import { ErrorCarga } from './ui'

export function PantallaCarga() {
  return (
    <div className="pantalla-centro">
      <img src="/logo-96.webp" alt="" className="logo-latiendo" width="72" height="72" />
    </div>
  )
}

export default function ProtectedRoute({ children }) {
  const { session, loading } = useAuth()
  const { loading: cargandoPerfil, sinAcceso, perfil, error, recargar } = usePerfil()
  const location = useLocation()

  if (loading || (session && cargandoPerfil && !perfil)) return <PantallaCarga />
  if (!session) return <Navigate to="/login" replace state={{ desde: location.pathname }} />

  if (sinAcceso) {
    return (
      <div className="pantalla-centro">
        <div className="tarjeta tarjeta-centro">
          <Lock size={32} className="texto-acento" />
          <h2>No formás parte del club</h2>
          <p className="texto-suave">
            Tu cuenta ({session.user.email}) no tiene acceso. Pedile a una administradora que te invite y volvé a entrar.
          </p>
          <button className="btn btn-secundario" onClick={() => supabase.auth.signOut()}>
            <LogOut size={16} /> Salir
          </button>
        </div>
      </div>
    )
  }

  if (!perfil && error) {
    return (
      <div className="pantalla-centro">
        <div className="tarjeta tarjeta-centro">
          <ErrorCarga mensaje={error} onReintentar={recargar} />
        </div>
      </div>
    )
  }

  return children
}
