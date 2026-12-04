// Descarga TODAS las fotos de todos los buckets de Supabase Storage.
// Uso: SUPABASE_SERVICE_ROLE_KEY=... node scripts/respaldo-fotos.mjs <carpeta-destino>
// Solo lee; no borra ni modifica nada.
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'

const destino = process.argv[2] ?? 'respaldos/fotos'
const env = Object.fromEntries(
  (fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '')
    .split('\n')
    .filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
)
const url = process.env.VITE_SUPABASE_URL ?? env.VITE_SUPABASE_URL
const clave = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !clave) {
  console.error('Faltan VITE_SUPABASE_URL (en .env) y/o SUPABASE_SERVICE_ROLE_KEY.')
  process.exit(1)
}

const supabase = createClient(url, clave, { auth: { persistSession: false } })

async function listar(bucket, carpeta = '') {
  const archivos = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(bucket).list(carpeta, { limit: 1000, offset })
    if (error) throw error
    for (const item of data) {
      const ruta = carpeta ? `${carpeta}/${item.name}` : item.name
      if (item.id === null) archivos.push(...(await listar(bucket, ruta)))
      else archivos.push(ruta)
    }
    if (data.length < 1000) break
  }
  return archivos
}

const { data: buckets, error } = await supabase.storage.listBuckets()
if (error) throw error

let total = 0
for (const b of buckets) {
  const archivos = await listar(b.id)
  console.log(`→ ${b.id}: ${archivos.length} archivos`)
  for (const ruta of archivos) {
    const local = path.join(destino, b.id, ruta)
    if (fs.existsSync(local)) continue
    const { data, error: e } = await supabase.storage.from(b.id).download(ruta)
    if (e) {
      console.warn(`  ! no se pudo bajar ${ruta}: ${e.message}`)
      continue
    }
    fs.mkdirSync(path.dirname(local), { recursive: true })
    fs.writeFileSync(local, Buffer.from(await data.arrayBuffer()))
    total++
  }
}
console.log(`✅ ${total} fotos descargadas en ${destino}`)
