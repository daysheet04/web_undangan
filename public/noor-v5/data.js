const clean=v=>String(v??'').trim()
const escape=v=>clean(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function url(v,photo=false){
 if(!clean(v))return ''
 try{
 const u=new URL(v,location.origin)
 if(['https:','http:'].includes(u.protocol)||(photo&&u.protocol==='blob:'&&u.origin===location.origin))return u.href
 }catch{}
 return ''
}
export function normalize(d){
 const names=[d.bride,d.groom].map(clean)
 const title=names.filter(Boolean).map(escape).join(' <i>&</i> ')
 const files=['pair.webp','solo0.webp','solo1.webp'].map((fallback,i)=>
 (d.noPhoto?'':url(d.photos?.[i],true))||url(d.illustrations?.[i],true)||fallback)
 const map=url(d.mapsUrl)
 const details=[title,escape(d.groomFull||d.groom),escape(d.brideFull||d.bride)].map((name,i)=>
 '<small>'+['Kedua mempelai','Mempelai pria','Mempelai wanita'][i]+'</small><h2>'+name+'</h2><b>'+escape(d.date)+'</b>')
 details.push('<small>'+escape(d.eventLabel||'Lokasi akad')+'</small><h3>'+escape(d.venue)+'</h3><p>'+escape(d.address)+'</p><b>'+escape(d.schedule||d.date)+'</b>'+(map?'<br><a href="'+escape(map)+'" target="_blank" rel="noopener">Lihat lokasi ↗</a>':''))
 return {title,files,details,alts:[names.filter(Boolean).join(' dan '),names[1],names[0]]}
}
