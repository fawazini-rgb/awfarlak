// Prints the SQL that stores every browse group's rule in the database and tags each product with
// its groups ("meat/chicken"), so a category opens with an indexed lookup instead of a slow regex
// scan over every product. Re-run and paste the output after changing src/lib/taxonomy.ts.
// Usage: node --experimental-strip-types scripts/sql/group-rules.ts > supabase/stepN.sql
import { DEPARTMENTS, wordsRegex } from '../../src/lib/taxonomy.ts';

const esc = (w: string) => w.trim().replace(/[.*+?^${}()|[\]\\"]/g, '');
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const rows = DEPARTMENTS.flatMap((d) =>
  d.groups.map((g) => `(${q(`${d.id}/${g.id}`)},${q(wordsRegex(g.words))},${g.not?.length ? q(`(${g.not.map(esc).join('|')})`) : 'null'})`),
);
console.log(`create table if not exists public.group_rules (key text primary key, match text not null, notmatch text);
alter table public.group_rules enable row level security;
delete from public.group_rules;
insert into public.group_rules (key, match, notmatch) values
${rows.join(',\n')};
alter table public.products add column if not exists tags text[] not null default '{}';
create or replace function public.product_tags(p_norm text) returns text[] language sql stable as $$
  select coalesce(array_agg(key), '{}') from public.group_rules
   where p_norm ~* match and (notmatch is null or not p_norm ~* notmatch)
$$;
create or replace function public.products_set_tags() returns trigger language plpgsql as $$
begin
  new.tags := public.product_tags(translate(lower(coalesce(new.name_ar,'') || ' ' || coalesce(new.name_en,'') || ' ' || coalesce(new.brand,'') || ' ' || coalesce(new.gtin,'') || ' ' || coalesce(new.model_no,'')), 'أإآةى', 'اااهي'));
  return new;
end $$;
drop trigger if exists products_tags on public.products;
create trigger products_tags before insert or update of name_ar, name_en, brand on public.products for each row execute function public.products_set_tags();
update public.products set tags = public.product_tags(search_norm);
create index if not exists products_tags_gin on public.products using gin (tags);
analyze public.products;`);
