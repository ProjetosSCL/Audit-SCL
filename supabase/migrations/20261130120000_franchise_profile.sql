-- Perfil da franquia: contato e identificação. Sem dados reais aqui (os dados entram por script separado, fora do repositório).
alter table public.franchises
  add column if not exists cnpj text,
  add column if not exists responsible_leader text,
  add column if not exists phone text,
  add column if not exists address text,
  add column if not exists notes text,
  add column if not exists photo_url text;

alter table public.franchises drop constraint if exists franchises_cnpj_format;
alter table public.franchises add constraint franchises_cnpj_format
  check (cnpj is null or cnpj ~ '^\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2}$');

alter table public.franchises drop constraint if exists franchises_photo_https;
alter table public.franchises add constraint franchises_photo_https
  check (photo_url is null or photo_url ~ '^https://');
