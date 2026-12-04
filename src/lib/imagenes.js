import { supabase } from './supabaseClient'

const MAX_ENTRADA = 25 * 1024 * 1024 // 25 MB (antes de comprimir)

// Comprime y redimensiona en el propio celular antes de subir, para cuidar
// el espacio gratuito de Supabase. Respeta la orientación de la foto.
export async function comprimirImagen(archivo, anchoMaximo = 1400, calidad = 0.78) {
  try {
    const bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
    const escala = Math.min(1, anchoMaximo / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * escala)
    canvas.height = Math.round(bitmap.height * escala)
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close?.()
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', calidad))
    if (!blob) return archivo
    return new File([blob], 'foto.jpg', { type: 'image/jpeg' })
  } catch {
    // Formatos que el navegador no sabe leer (p. ej. HEIC en Android): se sube tal cual.
    return archivo
  }
}

// Sube una imagen a <bucket>/<perfilId>/<prefijo>-<fecha>.jpg y devuelve su URL.
// Lanza un Error con mensaje en castellano si algo falla.
export async function subirImagen(bucket, archivo, perfilId, prefijo = 'img') {
  if (!archivo) return null
  if (!archivo.type?.startsWith('image/')) throw new Error('El archivo tiene que ser una imagen.')
  if (archivo.size > MAX_ENTRADA) throw new Error('La imagen es demasiado grande (máximo 25 MB).')

  const comprimida = await comprimirImagen(archivo)
  const ext = comprimida.type === 'image/jpeg' ? 'jpg' : (comprimida.name.split('.').pop() || 'img')
  const ruta = `${perfilId}/${prefijo}-${Date.now()}.${ext}`
  const { error } = await supabase.storage.from(bucket).upload(ruta, comprimida, {
    cacheControl: '31536000',
    contentType: comprimida.type
  })
  if (error) throw error
  return supabase.storage.from(bucket).getPublicUrl(ruta).data.publicUrl
}

// Los tickets pasan a un bucket privado: la URL guardada en la base sigue siendo
// la misma, pero para verla hay que pedir un link temporal firmado.
export async function urlVisible(url) {
  const m = url?.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/([^?]+)/)
  if (!m) return url
  const [, bucket, ruta] = m
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(decodeURIComponent(ruta), 3600)
  return error || !data?.signedUrl ? url : data.signedUrl
}
