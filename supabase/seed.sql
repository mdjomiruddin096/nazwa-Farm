-- ============================================================
-- NAZWA FARM — seed.sql
-- Idempotent defaults. Run LAST (after 004_views.sql).
-- ============================================================

begin;

-- Single business row
insert into business_settings (business_name, website, address)
select 'Nazwa Farm', 'https://nazwafarm.com', 'Nazwa Farm, United Arab Emirates'
where not exists (select 1 from business_settings);

-- Default cash + bank accounts
insert into cash_accounts (business_id, name, type, opening_balance_fils)
select b.id, a.name, a.type, 0
from business_settings b
cross join (
  values
    ('Main Cash Account', 'cash'::account_type),
    ('Main Bank Account', 'bank'::account_type)
) as a(name, type)
where not exists (select 1 from cash_accounts ca where ca.business_id = b.id);

-- Sequence rows (fn_next_doc_no upserts anyway; this makes numbering predictable)
insert into doc_sequences (business_id, doc_type, last_no)
select b.id, d.doc_type, 0
from business_settings b
cross join (values ('invoice'::doc_type), ('payment'::doc_type), ('expense'::doc_type)) as d(doc_type)
where not exists (
  select 1 from doc_sequences ds
  where ds.business_id = b.id and ds.doc_type = d.doc_type
);

commit;
