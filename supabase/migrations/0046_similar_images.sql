-- 0046 (Fawaz 2026-12-23: «اغلب منتجات رامز ليس لها صوره ... اجلب صوره مشابهه»): a product with no photo borrows the
-- photo of a very similar product we already show (same brand and kind, found by scripts/maint/similar-images.ts).
-- The address gets "#similar" so the site labels it «صورة تقريبية» (fixed rule 5: say what is not exact).
-- Never replaces a photo; only copies a photo another product already has.
create or replace function public.copy_similar_images(p_token text, p_rows jsonb)
returns int
language plpgsql security definer set search_path = public, extensions as $$
declare r jsonb; n int := 0; c int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    update products t set image_url = split_part(s.image_url, '#', 1) || '#similar'
      from products s
     where t.id = (r->>0)::bigint and s.id = (r->>1)::bigint and t.image_url is null and s.image_url is not null;
    get diagnostics c = row_count;
    n := n + c;
  end loop;
  return n;
end $$;
revoke all on function public.copy_similar_images from public;
grant execute on function public.copy_similar_images to anon, authenticated;
