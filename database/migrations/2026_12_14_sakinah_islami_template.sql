insert into public.templates (code,name,category,description,thumbnail,is_active)
values (
  'sakinah_islami',
  'Noor Sakinah',
  'Islamic Royal',
  'Undangan pernikahan Islami mewah dengan animasi pembuka 3D ordeng & siluet masjid, pilihan Surah Al-Qur''an default/custom, mode foto atau tanpa foto mannequin adat, bunga bergoyang unik di tiap bagian, serta kustomisasi warna.',
  '/assets/images/templates/sakinah-islami/demo-cover.webp',
  true
)
on conflict (code) do update set
  name = excluded.name,
  category = excluded.category,
  description = excluded.description,
  thumbnail = excluded.thumbnail,
  is_active = true;

insert into public.template_packages (template_id,code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order,is_active)
select t.id, p.code, p.name, p.tagline, p.price, p.gallery_limit, p.has_music, p.has_gift, p.has_wishes, p.sort_order, true
from public.templates t cross join (values
  ('essential','Essential','Undangan Islami elegan lengkap dengan Surah pilihan & mode tanpa foto.',58000::numeric,2::smallint,false,false,false,1::smallint),
  ('signature','Signature','Lebih khidmat dengan musik latar Islami dan buku tamu doa restu.',95000::numeric,3::smallint,true,false,true,2::smallint),
  ('prestige','Prestige','Pengalaman Islami Royal lengkap dengan amplop digital dan folio kenangan.',99000::numeric,5::smallint,true,true,true,3::smallint)
) as p(code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order)
where t.code = 'sakinah_islami'
on conflict (template_id,code) do update set
  name = excluded.name,
  tagline = excluded.tagline,
  price = excluded.price,
  gallery_limit = excluded.gallery_limit,
  has_music = excluded.has_music,
  has_gift = excluded.has_gift,
  has_wishes = excluded.has_wishes,
  sort_order = excluded.sort_order,
  is_active = true;
