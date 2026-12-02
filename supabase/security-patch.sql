-- ====================================================================
-- SMART BILL SECURITY PATCH & CLOUD SETTINGS MIGRATION
-- Jalankan SQL ini di Supabase SQL Editor:
-- https://supabase.com/dashboard/project/eudadlvknuehksrwblut/sql/new
-- ====================================================================

-- 1. SEC-02: Hapus policy anon yang terlalu permisif (mencegah dump seluruh tabel)
drop policy if exists "Anyone can view bill by ID for sharing" on public.bills;
drop policy if exists "Participants readable by bill owner or anon share" on public.bill_participants;
drop policy if exists "Items readable by bill owner or anon share" on public.bill_items;

-- 2. Batasi SELECT bill_participants & bill_items hanya untuk pemilik tagihan (authenticated)
create policy "Participants readable by bill owner"
  on public.bill_participants for select
  to authenticated
  using (
    exists (
      select 1 from public.bills
      where public.bills.id = public.bill_participants.bill_id
      and public.bills.user_id = (select auth.uid())
    )
  );

create policy "Items readable by bill owner"
  on public.bill_items for select
  to authenticated
  using (
    exists (
      select 1 from public.bills
      where public.bills.id = public.bill_items.bill_id
      and public.bills.user_id = (select auth.uid())
    )
  );

-- 3. SEC-02: Fungsi RPC aman untuk membaca 1 tagihan spesifik via link share (tanpa ekspos seluruh tabel)
create or replace function public.get_shared_bill(p_bill_id text)
returns table (
  id text,
  raw_bill_data jsonb,
  raw_result_data jsonb,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select b.id, b.raw_bill_data, b.raw_result_data, b.updated_at
  from public.bills b
  where b.id = p_bill_id
  limit 1;
$$;

revoke all on function public.get_shared_bill(text) from public;
grant execute on function public.get_shared_bill(text) to anon, authenticated;

-- 4. BUG-04: Tambah kolom settings jsonb di public.profiles untuk Cloud Sync Grup Teman, Rekening & Trip
alter table public.profiles
  add column if not exists settings jsonb default '{}'::jsonb not null;
