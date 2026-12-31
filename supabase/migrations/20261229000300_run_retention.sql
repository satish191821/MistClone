alter table mistclone_private.reports enable row level security;
alter table mistclone_private.runs enable row level security;
alter table mistclone_private.steps enable row level security;
alter table mistclone_private.step_output enable row level security;
alter table mistclone_private.run_admissions enable row level security;

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

select cron.schedule('mistclone-retention', '* * * * *', 'select public.mc_sweep()');
