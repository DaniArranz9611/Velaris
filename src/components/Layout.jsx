import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom'
import {
  Home, BookOpen, CalendarDays, Wallet2, Menu, BarChart3, Gift, Users, UserCircle2, ShieldCheck, LogOut, WifiOff
} from 'lucide-react'
import { usePerfil } from '../lib/PerfilContext'
import { supabase } from '../lib/supabaseClient'
import { Avatar, Hoja } from './ui'

const PRINCIPALES = [
  { to: '/dashboard', label: 'Inicio', Icono: Home },
  { to: '/libros', label: 'Libros', Icono: BookOpen, modulo: 'lecturas' },
  { to: '/eventos', label: 'Eventos', Icono: CalendarDays, modulo: 'eventos' },
  { to: '/contabilidad', label: 'Cuentas', Icono: Wallet2, modulo: 'contabilidad' }
]

const SECUNDARIOS = [
  { to: '/encuestas', label: 'Encuestas', Icono: BarChart3, modulo: 'encuestas' },
  { to: '/deseados', label: 'Lista de deseados', Icono: Gift },
  { to: '/miembros', label: 'Miembros', Icono: Users },
  { to: '/perfil', label: 'Mi perfil', Icono: UserCircle2 }
]

function useEnLinea() {
  const [enLinea, setEnLinea] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setEnLinea(true)
    const off = () => setEnLinea(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return enLinea
}

export default function Layout() {
  const { perfil, puede, esAdmin } = usePerfil()
  const location = useLocation()
  const [masAbierto, setMasAbierto] = useState(false)
  const enLinea = useEnLinea()

  const visible = (l) => !l.modulo || puede(l.modulo, 'ver')
  const principales = PRINCIPALES.filter(visible)
  const secundarios = [...SECUNDARIOS.filter(visible), ...(esAdmin ? [{ to: '/admin', label: 'Administración', Icono: ShieldCheck }] : [])]
  const enSecundario = secundarios.some((l) => location.pathname.startsWith(l.to))

  // Al navegar: cerrar el menú y volver arriba.
  useEffect(() => {
    setMasAbierto(false)
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div className="app">
      <div className="cielo" aria-hidden="true" />

      <header className="barra-superior">
        <Link to="/dashboard" className="marca">
          <img src="/logo-96.webp" alt="" width="34" height="34" />
          <span>Velaris</span>
        </Link>

        <nav className="nav-escritorio" aria-label="Secciones">
          {[...principales, ...secundarios.filter((l) => l.to !== '/perfil')].map((l) => (
            <NavLink key={l.to} to={l.to} className="nav-escritorio-link">
              <l.Icono size={16} />
              {l.label}
            </NavLink>
          ))}
        </nav>

        <Link to="/perfil" className="perfil-chip" aria-label="Mi perfil">
          <Avatar nombre={perfil?.nombre} size={34} />
        </Link>
      </header>

      {!enLinea && (
        <div className="banda-offline">
          <WifiOff size={15} /> Sin conexión: lo que ves puede no estar actualizado.
        </div>
      )}

      <main className="contenido">
        <Outlet />
      </main>

      <nav className="nav-inferior" aria-label="Secciones">
        {principales.map((l) => (
          <NavLink key={l.to} to={l.to} className="nav-inferior-link">
            <l.Icono size={22} />
            <span>{l.label}</span>
          </NavLink>
        ))}
        <button className={`nav-inferior-link ${enSecundario ? 'active' : ''}`} onClick={() => setMasAbierto(true)}>
          <Menu size={22} />
          <span>Más</span>
        </button>
      </nav>

      <Hoja abierta={masAbierto} onCerrar={() => setMasAbierto(false)} titulo="Más secciones">
        <div className="menu-mas">
          {secundarios.map((l) => (
            <NavLink key={l.to} to={l.to} className="menu-mas-item">
              <span className="menu-mas-icono">
                <l.Icono size={20} />
              </span>
              {l.label}
            </NavLink>
          ))}
          <button className="menu-mas-item menu-mas-salir" onClick={() => supabase.auth.signOut()}>
            <span className="menu-mas-icono">
              <LogOut size={20} />
            </span>
            Cerrar sesión
          </button>
        </div>
      </Hoja>
    </div>
  )
}
