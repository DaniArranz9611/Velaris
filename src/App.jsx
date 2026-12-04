import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useSearchParams } from 'react-router-dom'
import { AuthProvider } from './lib/AuthContext'
import { PerfilProvider } from './lib/PerfilContext'
import ProtectedRoute, { PantallaCarga } from './components/ProtectedRoute'
import Layout from './components/Layout'
import { ConfirmProvider, ErrorBoundary, Esqueleto, ToastProvider } from './components/ui'

// Cada sección se descarga recién cuando se abre (la app arranca mucho más rápido).
const LoginPage = lazy(() => import('./pages/LoginPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const LibrosPage = lazy(() => import('./pages/LibrosPage'))
const LibroDetallePage = lazy(() => import('./pages/LibroDetallePage'))
const EventosPage = lazy(() => import('./pages/EventosPage'))
const ContabilidadPage = lazy(() => import('./pages/ContabilidadPage'))
const EncuestasPage = lazy(() => import('./pages/EncuestasPage'))
const MiPerfilPage = lazy(() => import('./pages/MiPerfilPage'))
const MiembrosPage = lazy(() => import('./pages/MiembrosPage'))
const DeseadosPage = lazy(() => import('./pages/DeseadosPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))

// Compatibilidad con los enlaces viejos /libros?abrir=<id>
function Libros() {
  const [params] = useSearchParams()
  const abrir = params.get('abrir')
  return abrir ? <Navigate to={`/libros/${abrir}`} replace /> : <LibrosPage />
}

const cargandoSeccion = (
  <div className="pagina">
    <Esqueleto filas={4} />
  </div>
)

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <PerfilProvider>
              <BrowserRouter>
                <Suspense fallback={<PantallaCarga />}>
                  <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route
                      element={
                        <ProtectedRoute>
                          <Layout />
                        </ProtectedRoute>
                      }
                    >
                      <Route path="/dashboard" element={<Suspense fallback={cargandoSeccion}><DashboardPage /></Suspense>} />
                      <Route path="/libros" element={<Suspense fallback={cargandoSeccion}><Libros /></Suspense>} />
                      <Route path="/libros/:id" element={<Suspense fallback={cargandoSeccion}><LibroDetallePage /></Suspense>} />
                      <Route path="/eventos" element={<Suspense fallback={cargandoSeccion}><EventosPage /></Suspense>} />
                      <Route path="/contabilidad" element={<Suspense fallback={cargandoSeccion}><ContabilidadPage /></Suspense>} />
                      <Route path="/encuestas" element={<Suspense fallback={cargandoSeccion}><EncuestasPage /></Suspense>} />
                      <Route path="/perfil" element={<Suspense fallback={cargandoSeccion}><MiPerfilPage /></Suspense>} />
                      <Route path="/miembros" element={<Suspense fallback={cargandoSeccion}><MiembrosPage /></Suspense>} />
                      <Route path="/miembros/:id" element={<Suspense fallback={cargandoSeccion}><MiembrosPage /></Suspense>} />
                      <Route path="/deseados" element={<Suspense fallback={cargandoSeccion}><DeseadosPage /></Suspense>} />
                      <Route path="/admin" element={<Suspense fallback={cargandoSeccion}><AdminPage /></Suspense>} />
                    </Route>
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </PerfilProvider>
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ErrorBoundary>
  )
}
