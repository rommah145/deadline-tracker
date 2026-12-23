-- Розклад нагадувань. Виконати після розгортання функції send-reminders.
-- Замініть ВАШ-ПРОЄКТ на ідентифікатор проєкту з Project URL. Повторний запуск безпечний.

create extension if not exists pg_cron;
create extension if not exists pg_net;

insert into private.app_config
  values ('function_url', 'https://ВАШ-ПРОЄКТ.supabase.co/functions/v1/send-reminders')
  on conflict (key) do update set value = excluded.value;

select cron.schedule('send-reminders', '* * * * *', $$
  select net.http_post(
    url := (select value from private.app_config where key = 'function_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select value from private.app_config where key = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  )
$$);

-- Журнал запусків не має займати місце в базі
select cron.schedule('clean-cron-log', '17 3 * * *', $$
  delete from cron.job_run_details where end_time < now() - interval '3 days'
$$);
