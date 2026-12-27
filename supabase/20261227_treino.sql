-- =========================================================
-- App "Treino" (pasta treino) · usa o mesmo projeto e o mesmo usuário do Fluxo
-- Uma tabela só: dia (d_DATA), medida (m_DATA), sessão de treino (s_…) e config, cada um em jsonb.
-- =========================================================

create table if not exists public.treino_registros (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  tipo text not null check (tipo in ('dia','medida','sessao','config')),
  dados jsonb not null,
  atualizado_em timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists treino_registros_tipo on public.treino_registros (user_id, tipo, atualizado_em);

alter table public.treino_registros enable row level security;

drop policy if exists "dono" on public.treino_registros;
create policy "dono" on public.treino_registros for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
