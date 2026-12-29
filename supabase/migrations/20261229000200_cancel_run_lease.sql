create or replace function public.mc_cancel(p_run_key text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update mistclone_private.reports
    set cancel_requested = true,
        lease_owner = null,
        lease_expires_at = null,
        lease_generation = lease_generation + 1
    where run_key = p_run_key and expires_at > clock_timestamp()
      and phase <> 'COMPLETE' and not cancel_requested;
  if found then
    return true;
  end if;
  return exists (
    select 1 from mistclone_private.reports
      where run_key = p_run_key and expires_at > clock_timestamp()
  );
end;
$$;
