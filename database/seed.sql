insert into public.templates (code,name,category,description,thumbnail,is_active)
values ('puspa_jawi','Java Vibes','Javanese Botanical','Romansa Jawa kontemporer dengan lanskap gunung, gapura ukir, puspa watercolor, dan awan bergerak.','/assets/images/templates/puspa-jawi/puspa-cover-washi-v2.webp',true)
on conflict (code) do update set name=excluded.name,category=excluded.category,description=excluded.description,thumbnail=excluded.thumbnail,is_active=excluded.is_active;

insert into public.template_packages (template_id,code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order,is_active)
select t.id,v.code,v.name,v.tagline,v.price,v.gallery_limit,v.has_music,v.has_gift,v.has_wishes,v.sort_order,true
from public.templates t cross join (values
 ('essential','Essential','Undangan inti yang cantik dan ringkas.',99000::numeric,2::smallint,false,false,false,1::smallint),
 ('signature','Signature','Lebih hidup dengan musik dan ucapan tamu.',159000::numeric,3::smallint,true,false,true,2::smallint),
 ('prestige','Prestige','Pengalaman lengkap dengan seluruh fitur premium.',249000::numeric,5::smallint,true,true,true,3::smallint)
) v(code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order)
where t.code='puspa_jawi'
on conflict (template_id,code) do update set name=excluded.name,tagline=excluded.tagline,price=excluded.price,
 gallery_limit=excluded.gallery_limit,has_music=excluded.has_music,has_gift=excluded.has_gift,has_wishes=excluded.has_wishes,
 sort_order=excluded.sort_order,is_active=excluded.is_active;

insert into public.templates (code,name,category,description,thumbnail,is_active)
values ('verdant_vow','Verdant Vow','Sage Garden 4D','Perjalanan garden wedding emerald-sage dalam satu panggung sinematik, dengan pasangan, kabut, botanical aisle, dan parallax berlapis.','/assets/images/templates/verdant-vow/cinematic/scene-01-grand-gate-v1.webp',true)
on conflict (code) do update set name=excluded.name,category=excluded.category,description=excluded.description,thumbnail=excluded.thumbnail,is_active=excluded.is_active;

insert into public.template_packages (template_id,code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order,is_active)
select t.id,v.code,v.name,v.tagline,v.price,v.gallery_limit,v.has_music,v.has_gift,v.has_wishes,v.sort_order,true
from public.templates t cross join (values
 ('essential','Essential','Undangan garden 4D yang cantik dan ringan.',129000::numeric,2::smallint,false,false,false,1::smallint),
 ('signature','Signature','Garden story dengan musik dan ucapan tamu.',199000::numeric,3::smallint,true,false,true,2::smallint),
 ('prestige','Prestige','Pengalaman 4D lengkap dengan seluruh fitur premium.',299000::numeric,5::smallint,true,true,true,3::smallint)
) v(code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order)
where t.code='verdant_vow'
on conflict (template_id,code) do update set name=excluded.name,tagline=excluded.tagline,price=excluded.price,
 gallery_limit=excluded.gallery_limit,has_music=excluded.has_music,has_gift=excluded.has_gift,has_wishes=excluded.has_wishes,
 sort_order=excluded.sort_order,is_active=excluded.is_active;

insert into public.templates (code,name,category,description,thumbnail,is_active)
values ('lunara_azure','Lunara Azure','Porcelain Moon Garden','Romansa biru porselen dengan taman cahaya bulan, botanical watercolor, frame editorial, dan motion berlapis tiga dimensi.','/assets/images/templates/lunara-azure/lunara-opening-aurora-contour-v1.webp',true)
on conflict (code) do update set name=excluded.name,category=excluded.category,description=excluded.description,thumbnail=excluded.thumbnail,is_active=excluded.is_active;

insert into public.template_packages (template_id,code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order,is_active)
select t.id,v.code,v.name,v.tagline,v.price,v.gallery_limit,v.has_music,v.has_gift,v.has_wishes,v.sort_order,true
from public.templates t cross join (values
 ('essential','Essential','Undangan inti yang cantik dan ringkas.',99000::numeric,2::smallint,false,false,false,1::smallint),
 ('signature','Signature','Lebih hidup dengan musik dan ucapan tamu.',159000::numeric,3::smallint,true,false,true,2::smallint),
 ('prestige','Prestige','Pengalaman lengkap dengan seluruh fitur premium.',249000::numeric,5::smallint,true,true,true,3::smallint)
) v(code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order)
where t.code='lunara_azure'
on conflict (template_id,code) do update set name=excluded.name,tagline=excluded.tagline,price=excluded.price,
 gallery_limit=excluded.gallery_limit,has_music=excluded.has_music,has_gift=excluded.has_gift,has_wishes=excluded.has_wishes,
 sort_order=excluded.sort_order,is_active=excluded.is_active;

insert into public.templates (code,name,category,description,thumbnail,is_active)
values ('aurelia_grande','Aurelia Grande','Interactive 3D Ballroom','Ballroom ivory-champagne mewah yang dapat dijelajahi, lengkap dengan pasangan 3D interaktif dan panggung sinematik.','/assets/images/templates/aurelia-grande/grand-ballroom-stage.webp',true)
on conflict (code) do update set name=excluded.name,category=excluded.category,description=excluded.description,thumbnail=excluded.thumbnail,is_active=excluded.is_active;

insert into public.template_packages (template_id,code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order,is_active)
select t.id,v.code,v.name,v.tagline,v.price,v.gallery_limit,v.has_music,v.has_gift,v.has_wishes,v.sort_order,true
from public.templates t cross join (values
 ('essential','Essential','Undangan inti yang cantik dan ringkas.',129000::numeric,2::smallint,false,false,false,1::smallint),
 ('signature','Signature','Ballroom hidup dengan musik dan ucapan tamu.',199000::numeric,3::smallint,true,false,true,2::smallint),
 ('prestige','Prestige','Pengalaman 3D lengkap dengan seluruh fitur premium.',299000::numeric,5::smallint,true,true,true,3::smallint)
) v(code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order)
where t.code='aurelia_grande'
on conflict (template_id,code) do update set name=excluded.name,tagline=excluded.tagline,price=excluded.price,
 gallery_limit=excluded.gallery_limit,has_music=excluded.has_music,has_gift=excluded.has_gift,has_wishes=excluded.has_wishes,
 sort_order=excluded.sort_order,is_active=excluded.is_active;

insert into public.templates (code,name,category,description,thumbnail,is_active)
values ('vintage_classic','Vintage Classic','Vintage Editorial','Undangan vintage klasik bernuansa kertas gading hangat dengan bingkai arch heirloom, ornamen ukiran tinta botani, segel lilin, dan animasi transisi yang lembut.','/assets/images/templates/vintage-classic/demo-cover.webp',true)
on conflict (code) do update set name=excluded.name,category=excluded.category,description=excluded.description,thumbnail=excluded.thumbnail,is_active=excluded.is_active;

insert into public.template_packages (template_id,code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order,is_active)
select t.id,v.code,v.name,v.tagline,v.price,v.gallery_limit,v.has_music,v.has_gift,v.has_wishes,v.sort_order,true
from public.templates t cross join (values
 ('essential','Essential','Undangan klasik elegan yang cantik dan ringkas.',58000::numeric,2::smallint,false,false,false,1::smallint),
 ('signature','Signature','Lebih hidup dengan musik latar dan kartu RSVP ucapan.',95000::numeric,3::smallint,true,false,true,2::smallint),
 ('prestige','Prestige','Pengalaman vintage editorial lengkap dengan amplop digital.',99000::numeric,5::smallint,true,true,true,3::smallint)
) v(code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order)
where t.code='vintage_classic'
on conflict (template_id,code) do update set name=excluded.name,tagline=excluded.tagline,price=excluded.price,
 gallery_limit=excluded.gallery_limit,has_music=excluded.has_music,has_gift=excluded.has_gift,has_wishes=excluded.has_wishes,
 sort_order=excluded.sort_order,is_active=true;


insert into public.templates (code,name,category,description,thumbnail,is_active)
values ('sakinah_islami','Noor Sakinah','Islamic Royal','Undangan pernikahan Islami mewah dengan animasi pembuka 3D ordeng & siluet masjid, pilihan Surah Al-Qur''an default/custom, mode foto atau tanpa foto mannequin adat, bunga bergoyang unik di tiap bagian, serta kustomisasi warna.','/assets/images/templates/sakinah-islami/demo-cover.webp',true)
on conflict (code) do update set name=excluded.name,category=excluded.category,description=excluded.description,thumbnail=excluded.thumbnail,is_active=excluded.is_active;

insert into public.template_packages (template_id,code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order,is_active)
select t.id,v.code,v.name,v.tagline,v.price,v.gallery_limit,v.has_music,v.has_gift,v.has_wishes,v.sort_order,true
from public.templates t cross join (values
 ('essential','Essential','Undangan Islami elegan lengkap dengan Surah pilihan & mode tanpa foto.',58000::numeric,2::smallint,false,false,false,1::smallint),
 ('signature','Signature','Lebih khidmat dengan musik latar Islami dan buku tamu doa restu.',95000::numeric,3::smallint,true,false,true,2::smallint),
 ('prestige','Prestige','Pengalaman Islami Royal lengkap dengan amplop digital dan folio kenangan.',99000::numeric,5::smallint,true,true,true,3::smallint)
) v(code,name,tagline,price,gallery_limit,has_music,has_gift,has_wishes,sort_order)
where t.code='sakinah_islami'
on conflict (template_id,code) do update set name=excluded.name,tagline=excluded.tagline,price=excluded.price,
 gallery_limit=excluded.gallery_limit,has_music=excluded.has_music,has_gift=excluded.has_gift,has_wishes=excluded.has_wishes,
 sort_order=excluded.sort_order,is_active=true;
