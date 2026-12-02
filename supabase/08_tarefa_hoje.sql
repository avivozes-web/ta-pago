-- 02/12/2026: tarefa "Só hoje" (aditivo: só amplia o check de freq)
alter table public.tp_tasks drop constraint if exists tp_tasks_freq_check;
alter table public.tp_tasks add constraint tp_tasks_freq_check check (freq in ('diaria','semanal','quinzenal','mensal','urgente','hoje'));
