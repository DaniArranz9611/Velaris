# Respaldo de Velaris

El plan gratuito de Supabase **no guarda copias descargables**. Si algo se borra, no hay
forma de recuperarlo salvo con un respaldo propio. Hacé uno:

- antes de ejecutar cualquier SQL nuevo,
- y una vez por mes, como costumbre.

## Qué necesitás

1. **Docker** instalado (para `pg_dump`; no hace falta instalar Postgres).
2. La **cadena de conexión**: Supabase → *Project Settings* → *Database* → *Connection string*
   → pestaña **Session pooler**. Se ve así:
   `postgresql://postgres.abcd1234:[TU-CONTRASEÑA]@aws-0-sa-east-1.pooler.supabase.com:5432/postgres`
   (reemplazá `[TU-CONTRASEÑA]` por la contraseña de la base; si no la recordás, se puede
   cambiar en esa misma pantalla con *Reset database password*: eso no afecta a la app).
3. *(Opcional, para las fotos)* la **service_role key**: *Project Settings* → *API*.
   ⚠️ Es una llave maestra: nunca la pegues en el código, en `.env` ni en un chat.

## Hacer el respaldo

```bash
SUPABASE_DB_URL='postgresql://...' ./scripts/respaldo.sh

# con fotos incluidas:
SUPABASE_DB_URL='postgresql://...' SUPABASE_SERVICE_ROLE_KEY='eyJ...' ./scripts/respaldo.sh
```

Se crea `respaldos/AAAA-MM-DD_HHMM/` con:

| Archivo | Qué es |
|---|---|
| `velaris_completo.dump` | Todo: tablas, datos, cuentas de login y metadatos de fotos. Es el que sirve para restaurar. |
| `velaris_datos.sql` | Solo los datos del club en SQL legible, para mirar o rescatar algo puntual. |
| `resumen.txt` | Cantidades y saldo, para verificar de un vistazo que el respaldo está completo. |
| `fotos/` | Todas las imágenes (si diste la service_role key). |

El script **solo lee**: no modifica nada en Supabase. La carpeta `respaldos/` está en
`.gitignore` porque contiene datos personales: guardala en un disco o en una nube privada.

## Restaurar (solo en una emergencia)

Restaurar sobre el proyecto actual pisa los datos. Lo más seguro es crear un proyecto nuevo
de Supabase y restaurar ahí:

```bash
docker run --rm -i --network host postgres:17 \
  pg_restore --no-owner --no-privileges -d 'postgresql://...proyecto-nuevo...' < respaldos/FECHA/velaris_completo.dump
```

Este procedimiento se probó: un respaldo restaurado en una base vacía queda idéntico al original.
