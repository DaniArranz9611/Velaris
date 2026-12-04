-- =========================================================
-- FASE 13: Seguridad + rendimiento
--
-- ✅ NO borra tablas, filas, fotos ni columnas. Solo:
--    - endurece permisos (RLS) que tenían agujeros
--    - agrega índices
--    - limita tamaño/tipo de archivos subidos
-- ✅ Se puede ejecutar varias veces sin problema.
--
-- ANTES DE EJECUTAR:
--   1. Hacé un respaldo (ver scripts/README-respaldo.md).
--   2. Publicá primero la versión nueva de la app (la vieja no sabe
--      abrir los tickets cuando el bucket pasa a privado).
--
-- Pegar COMPLETO en Supabase → SQL Editor → New query → Run.
-- =========================================================

begin;

-- ---------------------------------------------------------
-- 1. Funciones helper con search_path fijo
--    (evita que alguien "secuestre" la función creando objetos
--    con el mismo nombre en otro schema; recomendación oficial
--    del linter de Supabase). Mismo comportamiento que antes.
-- ---------------------------------------------------------
create or replace function public.es_admin_global(uid uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce((select p.es_admin_global from public.perfiles p where p.id = uid), false);
$$;

create or replace function public.nivel_en_modulo(uid uuid, m modulo_tipo)
returns nivel_permiso
language sql stable security definer
set search_path = public
as $$
  select nivel from public.permisos_modulo where integrante_id = uid and modulo = m;
$$;

-- ---------------------------------------------------------
-- 2. Nadie puede crearse un perfil de ADMIN a sí misma.
--    Antes solo se protegía el UPDATE; con un INSERT directo una
--    integrante eliminada podía volver a entrar como admin.
-- ---------------------------------------------------------
create or replace function public.proteger_admin_global()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.es_admin_global(auth.uid()) then
    if tg_op = 'INSERT' then
      new.es_admin_global := false;
    else
      new.es_admin_global := old.es_admin_global;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists before_insert_perfiles on perfiles;
create trigger before_insert_perfiles
  before insert on perfiles
  for each row execute function public.proteger_admin_global();

-- ---------------------------------------------------------
-- 3. Solo entra quien fue invitada.
--    Antes cualquier persona con un email podía pedir el enlace
--    mágico, crearse cuenta y ver las finanzas del club.
--    Ahora:
--      - cuenta nueva SIN invitación  -> se rechaza el registro
--      - cuenta nueva CON invitación  -> igual que antes
--      - las integrantes actuales     -> no cambia nada
-- ---------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  inv invitaciones%rowtype;
begin
  select * into inv from public.invitaciones where lower(email) = lower(new.email);

  if not found then
    raise exception 'invitacion_requerida: % no tiene invitación al club', new.email
      using errcode = 'P0001';
  end if;

  insert into public.perfiles (id, nombre, es_admin_global)
  values (
    new.id,
    coalesce(split_part(new.email, '@', 1), 'Sin nombre'),
    coalesce(inv.es_admin_global, false)
  )
  on conflict (id) do nothing;

  insert into public.permisos_modulo (integrante_id, modulo, nivel)
  values
    (new.id, 'contabilidad', coalesce(inv.nivel_contabilidad, 'ver')),
    (new.id, 'lecturas', coalesce(inv.nivel_lecturas, 'ver')),
    (new.id, 'eventos', coalesce(inv.nivel_eventos, 'ver')),
    (new.id, 'notificaciones', coalesce(inv.nivel_notificaciones, 'ver')),
    (new.id, 'encuestas', coalesce(inv.nivel_encuestas, 'ver'))
  on conflict (integrante_id, modulo) do nothing;

  delete from public.invitaciones where lower(email) = lower(new.email);

  return new;
end;
$$;

-- Una integrante que fue ELIMINADA del club conserva su cuenta de
-- login. Antes la app le recreaba el perfil sola y volvía a entrar.
-- Ahora solo puede volver si una admin la invita de nuevo: la app
-- llama a esta función, que usa los permisos de la invitación.
create or replace function public.reclamar_invitacion()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
  inv invitaciones%rowtype;
begin
  if uid is null then
    return false;
  end if;

  if exists (select 1 from public.perfiles where id = uid) then
    return true;
  end if;

  select * into inv from public.invitaciones where lower(email) = mail;
  if not found then
    return false;
  end if;

  insert into public.perfiles (id, nombre, es_admin_global)
  values (uid, coalesce(nullif(split_part(mail, '@', 1), ''), 'Sin nombre'), coalesce(inv.es_admin_global, false))
  on conflict (id) do nothing;

  insert into public.permisos_modulo (integrante_id, modulo, nivel)
  values
    (uid, 'contabilidad', coalesce(inv.nivel_contabilidad, 'ver')),
    (uid, 'lecturas', coalesce(inv.nivel_lecturas, 'ver')),
    (uid, 'eventos', coalesce(inv.nivel_eventos, 'ver')),
    (uid, 'notificaciones', coalesce(inv.nivel_notificaciones, 'ver')),
    (uid, 'encuestas', coalesce(inv.nivel_encuestas, 'ver'))
  on conflict (integrante_id, modulo) do update set nivel = excluded.nivel;

  delete from public.invitaciones where lower(email) = mail;
  return true;
end;
$$;

revoke all on function public.reclamar_invitacion() from public, anon;
grant execute on function public.reclamar_invitacion() to authenticated;

-- El auto-registro directo queda cerrado: ahora pasa por reclamar_invitacion().
drop policy if exists perfiles_insert_propio on perfiles;
drop policy if exists permisos_insert_propio on permisos_modulo;

-- ---------------------------------------------------------
-- 4. Reseñas privadas: que sean privadas de verdad.
--    La columna es_publico existía pero la base la ignoraba y
--    cualquiera podía leer reseñas marcadas como privadas.
-- ---------------------------------------------------------
drop policy if exists resenas_select on resenas;
create policy resenas_select on resenas for select
  using (
    es_admin_global(auth.uid())
    or (
      nivel_en_modulo(auth.uid(), 'lecturas') <> 'ninguno'
      and (integrante_id = auth.uid() or es_publico = true)
    )
  );

drop policy if exists resena_comentarios_select on resena_comentarios;
create policy resena_comentarios_select on resena_comentarios for select
  using (
    exists (
      select 1 from resenas r
      where r.id = resena_comentarios.resena_id
        and (r.es_publico = true or r.integrante_id = auth.uid() or es_admin_global(auth.uid()))
    )
  );

drop policy if exists resena_comentarios_insert on resena_comentarios;
create policy resena_comentarios_insert on resena_comentarios for insert
  with check (
    integrante_id = auth.uid()
    and exists (select 1 from resenas r where r.id = resena_id and r.es_publico = true)
  );

-- ---------------------------------------------------------
-- 4b. Tablas que solo pedían "haber iniciado sesión".
--     Una integrante ELIMINADA conserva su login y podía seguir
--     leyendo los pagos de cuotas, la lista de miembros, los
--     deseados y las reacciones. Ahora hay que ser integrante.
-- ---------------------------------------------------------
create or replace function public.es_miembro(uid uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.perfiles p where p.id = uid);
$$;

drop policy if exists perfiles_select on perfiles;
create policy perfiles_select on perfiles for select
  using (id = auth.uid() or es_miembro(auth.uid()));

-- Pagos de cuotas: igual que el resto de Contabilidad (antes cualquiera los veía,
-- incluso quien tenía "Sin acceso" a Contabilidad).
drop policy if exists pagos_integrante_select on pagos_integrante;
create policy pagos_integrante_select on pagos_integrante for select
  using (es_admin_global(auth.uid()) or nivel_en_modulo(auth.uid(), 'contabilidad') <> 'ninguno');

drop policy if exists libros_deseados_select on libros_deseados;
create policy libros_deseados_select on libros_deseados for select
  using (es_miembro(auth.uid()));

drop policy if exists resena_reacciones_select on resena_reacciones;
create policy resena_reacciones_select on resena_reacciones for select
  using (es_miembro(auth.uid()));

drop policy if exists teoria_reacciones_select on teoria_reacciones;
create policy teoria_reacciones_select on teoria_reacciones for select
  using (es_miembro(auth.uid()));

-- ---------------------------------------------------------
-- 5. Archivos (Storage)
-- ---------------------------------------------------------

-- 5a. Límite de 10 MB y solo imágenes en todos los buckets
--     (antes se podía subir cualquier archivo de cualquier tamaño
--     y llenar el espacio gratuito).
update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['image/*']
where id in ('resenas', 'tickets', 'invitaciones', 'deseados');

-- 5b. Cada quien sube solo dentro de su propia carpeta (la app ya
--     guarda todo como <id-de-la-persona>/archivo.jpg).
drop policy if exists "resenas_fotos_insert" on storage.objects;
create policy "resenas_fotos_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'resenas' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "tickets_insert" on storage.objects;
create policy "tickets_insert" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'tickets'
    and (storage.foldername(name))[1] = auth.uid()::text
    and (es_admin_global(auth.uid()) or nivel_en_modulo(auth.uid(), 'contabilidad') in ('editar', 'administrar'))
  );

drop policy if exists "invitaciones_insert" on storage.objects;
create policy "invitaciones_insert" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'invitaciones'
    and (storage.foldername(name))[1] = auth.uid()::text
    and (es_admin_global(auth.uid()) or nivel_en_modulo(auth.uid(), 'eventos') in ('editar', 'administrar'))
  );

drop policy if exists "deseados_insert" on storage.objects;
create policy "deseados_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'deseados' and (storage.foldername(name))[1] = auth.uid()::text);

-- 5c. Antes CUALQUIER integrante podía borrar la imagen de invitación
--     de cualquier evento. Ahora solo quien la subió o una admin.
drop policy if exists "invitaciones_delete" on storage.objects;
create policy "invitaciones_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'invitaciones' and (owner = auth.uid() or es_admin_global(auth.uid())));

-- 5d. Tickets/recibos: dejan de ser públicos en internet.
--     Antes cualquiera con el link podía verlos sin iniciar sesión.
--     Ahora solo integrantes con acceso a Contabilidad; la app nueva
--     genera un link temporal (1 hora) al tocar "Ver ticket".
--     Las fotos NO se mueven ni se borran: siguen en el mismo lugar.
update storage.buckets set public = false where id = 'tickets';

drop policy if exists "tickets_select" on storage.objects;
create policy "tickets_select" on storage.objects for select to authenticated
  using (
    bucket_id = 'tickets'
    and (es_admin_global(auth.uid()) or nivel_en_modulo(auth.uid(), 'contabilidad') <> 'ninguno')
  );

-- ---------------------------------------------------------
-- 6. Índices (consultas más rápidas a medida que crecen los datos)
-- ---------------------------------------------------------
create index if not exists idx_resenas_integrante on resenas (integrante_id);
create index if not exists idx_teorias_integrante on teorias (integrante_id);
create index if not exists idx_resena_comentarios_resena on resena_comentarios (resena_id);
create index if not exists idx_teoria_comentarios_teoria on teoria_comentarios (teoria_id);
create index if not exists idx_opciones_encuesta on opciones_encuesta (encuesta_id);
create index if not exists idx_votos_encuesta_opcion on votos_encuesta (opcion_id);
create index if not exists idx_movimientos_evento on movimientos (evento_id);
create index if not exists idx_items_lista on items_lista_compra (lista_id);
create index if not exists idx_asistencia_integrante on evento_asistencia (integrante_id);
create index if not exists idx_libros_lectura_mes on libros (es_lectura_del_mes) where es_lectura_del_mes;

-- ---------------------------------------------------------
-- 7. Tiempo real: tablas que la app escucha pero que nunca se
--    habían habilitado (por eso las encuestas no se actualizaban
--    solas en los otros celulares).
-- ---------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'encuestas', 'opciones_encuesta', 'votos_encuesta', 'cuotas_mensuales',
    'resena_reacciones', 'teoria_reacciones', 'resena_comentarios', 'teoria_comentarios'
  ]
  loop
    begin
      execute format('alter publication supabase_realtime add table %I', t);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;

commit;

-- =========================================================
-- FIN FASE 13
-- Para invitar a alguien nuevo: Administración → Invitar.
-- Si alguien sin invitación pide el enlace, la app le avisa que
-- tiene que pedir una invitación.
-- =========================================================
