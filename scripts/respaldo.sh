#!/usr/bin/env bash
# =========================================================================
# RESPALDO COMPLETO DE VELARIS (base de datos + fotos)
#
# Uso:
#   SUPABASE_DB_URL='postgresql://...' ./scripts/respaldo.sh
#   (opcional, para bajar también las fotos)
#   SUPABASE_SERVICE_ROLE_KEY='...' SUPABASE_DB_URL='...' ./scripts/respaldo.sh
#
# Necesita Docker (no hace falta instalar Postgres). Solo LEE: no modifica
# nada en Supabase. Ver scripts/README-respaldo.md
# =========================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -z "${SUPABASE_DB_URL:-}" ]]; then
  echo "Falta SUPABASE_DB_URL (Supabase → Project Settings → Database → Connection string → Session pooler)."
  exit 1
fi

DESTINO="respaldos/$(date +%Y-%m-%d_%H%M)"
mkdir -p "$DESTINO"
echo "→ Guardando en $DESTINO"

pg() { docker run --rm -i --network host -e PGCONNECT_TIMEOUT=20 postgres:17 "$@"; }

# 1) Todo (estructura + datos) de las tablas del club, cuentas de login y fotos (metadatos).
#    Formato "custom": se restaura con pg_restore, es comprimido y no se corrompe fácil.
pg pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --no-privileges \
  --schema=public --schema=auth --schema=storage > "$DESTINO/velaris_completo.dump"

# 2) Copia legible (SQL plano) solo de los DATOS del club, por si algún día hay que
#    mirar o rescatar algo a mano.
pg pg_dump "$SUPABASE_DB_URL" --data-only --no-owner --no-privileges --schema=public \
  --inserts > "$DESTINO/velaris_datos.sql"

# 3) Resumen para verificar que el respaldo tiene todo.
pg psql "$SUPABASE_DB_URL" -At -c "
  select 'perfiles', count(*) from public.perfiles union all
  select 'libros', count(*) from public.libros union all
  select 'resenas', count(*) from public.resenas union all
  select 'teorias', count(*) from public.teorias union all
  select 'eventos', count(*) from public.eventos union all
  select 'movimientos', count(*) from public.movimientos union all
  select 'pagos_integrante', count(*) from public.pagos_integrante union all
  select 'saldo', coalesce(sum(case when tipo='ingreso' then monto else -monto end),0) from public.movimientos union all
  select 'archivos', count(*) from storage.objects
" | tee "$DESTINO/resumen.txt"

# 4) Fotos (opcional): necesita la service_role key.
if [[ -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ]]; then
  node scripts/respaldo-fotos.mjs "$DESTINO/fotos"
else
  echo "(Fotos no descargadas: definí SUPABASE_SERVICE_ROLE_KEY para incluirlas.)"
fi

echo "✅ Respaldo listo en $DESTINO"
ls -lh "$DESTINO"
