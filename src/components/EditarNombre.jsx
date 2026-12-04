import { useState } from 'react'
import { Pencil, Check, X } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { usePerfil } from '../lib/PerfilContext'
import { useToast } from './ui'

export default function EditarNombre() {
  const { perfil, recargar } = usePerfil()
  const toast = useToast()
  const [editando, setEditando] = useState(false)
  const [nombre, setNombre] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(e) {
    e?.preventDefault()
    const limpio = nombre.trim()
    if (!limpio || limpio === perfil.nombre) return setEditando(false)
    setGuardando(true)
    const { error } = await supabase.from('perfiles').update({ nombre: limpio }).eq('id', perfil.id)
    setGuardando(false)
    if (error) return toast.error(error)
    await recargar()
    toast.ok('Nombre actualizado')
    setEditando(false)
  }

  if (!editando) {
    return (
      <button
        className="nombre-editable"
        onClick={() => {
          setNombre(perfil?.nombre ?? '')
          setEditando(true)
        }}
        aria-label="Cambiar mi nombre"
      >
        <h1>{perfil?.nombre}</h1>
        <Pencil size={15} />
      </button>
    )
  }

  return (
    <form className="nombre-form" onSubmit={guardar}>
      <input value={nombre} autoFocus maxLength={40} onChange={(e) => setNombre(e.target.value)} aria-label="Mi nombre" />
      <button className="btn-icono" disabled={guardando} aria-label="Guardar">
        <Check size={18} />
      </button>
      <button type="button" className="btn-icono" onClick={() => setEditando(false)} aria-label="Cancelar">
        <X size={18} />
      </button>
    </form>
  )
}
