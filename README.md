# Velaris · Club de lectura

PWA del club de lectura: libros, avance de lectura, teorías, reseñas, eventos, cuentas del
club, encuestas y lista de deseados.

**Stack:** React 18 + Vite + vite-plugin-pwa · Supabase (Auth con email, Postgres + RLS,
Storage, Realtime) · Vercel.

## Estructura

```
src/
  App.jsx              rutas (cada sección se carga recién cuando se abre)
  components/
    ui.jsx             piezas comunes: avisos, confirmación, hoja inferior, avatar…
    Layout.jsx         barra superior + navegación inferior (escritorio: arriba)
  lib/
    supabaseClient.js  cliente (sesión con respaldo en cookie para iPhone)
    datos.js           useDatos / useTiempoReal / mensajes de error en castellano
    formato.js         fechas (hora local) y dinero
    imagenes.js        compresión y subida de fotos, links firmados para tickets
    temas.js           colores de la app
  pages/               una página por sección
sql/
  13_…sql              última migración (ver abajo)
  historico/           scripts ya aplicados; NO volver a ejecutar
scripts/               respaldo de base de datos y fotos
```

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

`.env` (no se sube a git):

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

## Reglas para cambiar la base de datos (hay datos reales)

1. **Respaldo primero** → [scripts/README-respaldo.md](scripts/README-respaldo.md).
2. Las migraciones nuevas van en `sql/NN_nombre.sql` y **solo agregan**: `add column if not exists`,
   `create table if not exists`, `create index if not exists`, `drop policy if exists` + `create policy`.
   Nunca `drop table`, `truncate` ni `delete` de datos del club.
3. Toda migración tiene que poder ejecutarse dos veces sin error.
4. Los scripts de `sql/historico/` ya están aplicados. Los dos que borraban todo
   (`00_reset_completo.sql`, `fase1_datos_permisos.sql`) están desactivados a propósito.

## Publicar una versión nueva

1. Respaldo.
2. `git push` a `main` → Vercel publica solo. Las apps instaladas se actualizan al abrirse.
3. Si hay un SQL nuevo, ejecutarlo **después** de que la versión nueva esté publicada.

## Configuración única en Supabase

**Código de acceso en el email** (recomendado para la app instalada en iPhone, donde el enlace
mágico se abre en Safari y no en la app): *Authentication → Email Templates → Magic Link*,
agregar en el cuerpo:

```html
<p>O escribí este código en la app: <strong>{{ .Token }}</strong></p>
```
