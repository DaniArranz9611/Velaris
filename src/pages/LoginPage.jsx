import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Mail, ArrowLeft, Sparkles } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthContext'
import { mensajeError } from '../lib/datos'

function errorLogin(error) {
  const msg = error?.message ?? ''
  if (/invitacion_requerida|Database error saving new user|Signups not allowed/i.test(msg)) {
    return 'Este email no tiene invitación al club. Pedile a una administradora que te invite.'
  }
  if (/rate limit|only request this after|security purposes/i.test(msg)) {
    return 'Ya te mandamos un email hace poquito. Esperá un minuto antes de pedir otro.'
  }
  if (/expired|invalid/i.test(msg)) return 'El código no es válido o venció. Pedí uno nuevo.'
  return mensajeError(error)
}

export default function LoginPage() {
  const { session, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [codigo, setCodigo] = useState('')
  const [paso, setPaso] = useState('email') // email | enviado
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  if (!loading && session) return <Navigate to="/dashboard" replace />

  async function pedirEnlace(e) {
    e.preventDefault()
    setEnviando(true)
    setError('')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: window.location.origin + '/dashboard' }
    })
    setEnviando(false)
    if (error) return setError(errorLogin(error))
    setPaso('enviado')
  }

  async function verificarCodigo(e) {
    e.preventDefault()
    setEnviando(true)
    setError('')
    const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: codigo.trim(), type: 'email' })
    setEnviando(false)
    if (error) setError(errorLogin(error))
  }

  return (
    <div className="login">
      <div className="cielo" aria-hidden="true" />
      <div className="login-caja">
        <img src="/pwa-192x192.png" alt="" className="login-logo" width="96" height="96" />
        <h1 className="login-titulo">Velaris</h1>
        <p className="lema">A las estrellas que escuchan y los sueños que se hacen realidad</p>

        {paso === 'email' ? (
          <form onSubmit={pedirEnlace} className="form">
            <label className="campo">
              <span className="campo-etiqueta">Tu email</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="tu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="btn btn-primario btn-grande" disabled={enviando}>
              <Sparkles size={18} /> {enviando ? 'Enviando…' : 'Entrar'}
            </button>
            <p className="texto-suave texto-chico">Te mandamos un email para entrar, sin contraseñas.</p>
          </form>
        ) : (
          <form onSubmit={verificarCodigo} className="form">
            <div className="login-enviado">
              <Mail size={22} />
              <span>
                Revisá <strong>{email}</strong> y tocá el enlace del email.
              </span>
            </div>
            <label className="campo">
              <span className="campo-etiqueta">¿Te llegó un código? Escribilo acá</span>
              <input
                className="input-codigo"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={10}
                placeholder="••••••"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
              />
            </label>
            <button type="submit" className="btn btn-primario btn-grande" disabled={enviando || codigo.length < 6}>
              {enviando ? 'Verificando…' : 'Entrar con el código'}
            </button>
            <button type="button" className="btn-texto" onClick={() => setPaso('email')}>
              <ArrowLeft size={14} /> Usar otro email
            </button>
          </form>
        )}

        {error && <p className="aviso-error">{error}</p>}
      </div>
    </div>
  )
}
