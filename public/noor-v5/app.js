import {normalize} from './data.js'

const $ = selector => document.querySelector(selector)
const start = $('#start'), nav = $('nav'), cover = $('#cover'), next = $('#next')
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches
// Each room keeps its own wall, frame and text through every camera move.
const rooms = Array.from({length:4}, (_,i) => {
  const el = $('#bay').content.firstElementChild.cloneNode(true)
  const portrait = el.querySelector('.portrait')
  const details = el.querySelector('.route-details')
  if (i===3) {
    portrait.parentNode.hidden=true
    details.classList.add('last')
  }
  $('#rooms').append(el)
  return {el,wall:el.querySelector('.room'),portrait,details}
})

let files = [], alts = [], descriptions = [], callbacks = {}, loaded = false
let index = -1, busy = false
let coverReady, entrance
let walkModule, closed = false

// Three.js is only used for the camera matrices during room transitions.
function prepareWalk() {
  if (!walkModule) {
    walkModule = import('./walk.js?v=14').catch(() => null)
  }
  return walkModule
}

function decodeImage(url) {
  const image = new Image()
  image.src = url
  return image.decode?.()
}

// Prepare the interactive opener while the loading screen is still visible.
// Bound the wait so a slow connection never traps a guest behind the loader.
async function revealCover(thumbnail, returning) {
  const assets = [
    decodeImage(returning ? 'room3.webp' : 'door.webp'),
    decodeImage('opal.svg'),
    document.fonts?.load?.('1em script'),
    document.fonts?.load?.('1em book'),
  ]
  if (!thumbnail && !returning) {
    assets.push(decodeImage('room0.webp'), decodeImage('frame.webp'))
    if (!reduce) assets.push(prepareWalk(), decodeImage('gate.svg'), decodeImage('runner.svg'))
  }
  await Promise.race([
    Promise.allSettled(assets),
    new Promise(resolve => setTimeout(resolve, 2200)),
  ])
  if (closed) return
  if (!thumbnail && !returning && !reduce) {
    cover.classList.add('entering')
    prepareWalk().then(camera => {
      if (camera && !busy && index === -1 && !closed) {
        entrance = camera.prepareEntrance({rooms})
      }
    })
  }
  start.disabled = false
  callbacks.ready?.()
}

function prepareRoom(i) {
  const room = rooms[i]
  if (!room) return
  if (!room.wall.style.backgroundImage) {
    const url='room'+i+'.webp'
    room.wall.style.backgroundImage='url('+url+')'
    // Hidden bays don't request CSS images until they enter the viewport.
    decodeImage(url)?.catch(() => {})
  }
  if (room.description !== descriptions[i]) {
    room.description = descriptions[i]
    room.details.innerHTML = room.description
  }
  if (i===3) return
  const image = room.portrait.firstElementChild
  image.alt = alts[i]
  if (image.getAttribute('src') !== files[i]) {
    image.src = files[i]
    image.decode?.().catch(() => {})
  }
}

function hideRoom(i) {
  rooms[i].el.hidden=true
  rooms[i].portrait.removeAttribute('id')
  rooms[i].details.removeAttribute('id')
}

function showRoom(to) {
  prepareRoom(to)
  if (index>=0 && index!==to) hideRoom(index)
  const room=rooms[to]
  room.portrait.id='photo'
  room.details.id='details'
  room.el.hidden=false
  room.el.inert=false
  index=to
}

function dispose() {
  closed = true
  entrance?.remove()
}
addEventListener('pagehide', event => { if (!event.persisted) dispose() })

window.noorV5 = (d,handlers) => {
  callbacks=handlers
  const data=normalize(d)
  files=data.files;alts=data.alts;descriptions=data.details
  $('h1').innerHTML=data.title
  $('header b').textContent=d.date||''
  $('footer em').textContent=d.salutation||'Kepada Yth.'
  $('footer strong').textContent=d.guest||'Bapak/Ibu/Saudara/i'
  coverReady ??= revealCover(d.coverOnly, handlers.resumeAtVenue)
  if (d.coverOnly) return
  if (!loaded) {
    loaded = true
    if (handlers.resumeAtVenue) {
      cover.hidden=true
      if (!reduce) prepareWalk()
      prepareRoom(3)
      prepareRoom(2)
      index=3
      showNavigation(index)
    }
  }
  if (!busy) {
    if (index >= 0) showRoom(index)
    prepareRoom(index+1)
  }
}

function animate(el,frames,ms,delay=0){
 return el.animate(frames,{duration:reduce?50:ms,delay:reduce?0:delay,easing:'cubic-bezier(.42,0,.18,1)',fill:'backwards'}).finished
}
async function go(to){
 if(!busy&&index===3&&to===4){
  busy=true
  dispose()
  callbacks.finish?.()
  return
 }
 if(busy||to===index||to>3||to< -1)return
 busy=true
 const old=index
 if(to===-1){
 nav.inert=true
 cover.hidden=false
 start.removeAttribute('aria-busy')
 await Promise.all([...document.querySelectorAll('.door')].map((d,i)=>animate(d,[{transform:'rotateY('+(i?92:-92)+'deg)'},{transform:'none'}],850)).concat(['header','footer'].map(s=>animate($(s),[{opacity:0},{opacity:1}],450,600))))
 hideRoom(old);index=-1;busy=false;start.focus({preventScroll:true});return
 }
 prepareRoom(to)
 if(old===-1){
  start.setAttribute('aria-busy','true')
  for(const s of ['header','footer'])animate($(s),[{opacity:1},{opacity:0}],320).then(()=>$(s).style.opacity=0)
 }
 const camera=reduce?null:await prepareWalk()
 const prepared=entrance
 entrance=null
 const move=async()=>{
  if(camera)return camera.walk({old,to,rooms,arrive:()=>showRoom(to),prepared,
   onFrame:navigationFade(to)})
  // With reduced motion or a missing camera module, fade the whole bay.
  rooms[to].el.hidden=false
  if(old>=0){
   const entering=to>old
   await rooms[Math.max(old,to)].el.animate(entering?[{opacity:0},{opacity:1}]:[{opacity:1},{opacity:0}],{
    duration:150,easing:'ease-out'
   }).finished
  }
  showRoom(to)
 }
 if(old===-1){
 await Promise.all([move(),...[...document.querySelectorAll('.door')].map((d,i)=>animate(d,[{transform:'none'},{transform:'rotateY('+(i?100:-100)+'deg)'}],1360,220).then(()=>d.style.visibility='hidden'))])
 cover.hidden=true
 cover.classList.remove('entering')
 for(const el of cover.children)el.removeAttribute('style')
 }else await move()
 prepareRoom(to+(to>old?1:-1))
 showNavigation(to)
}
function navigationLabel(to){
 $('#count').textContent='0'+(to+1)+' / 04'
 next.setAttribute('aria-label',to===3?'Lanjut ke undangan':'Selanjutnya')
}
// Use the camera clock for both fades, so a slow frame or a quick reversal
// cannot restart a separate animation. Change the number only while invisible.
function navigationFade(to){
 const initial=Number(getComputedStyle(nav).opacity)
 const fadeMs=360
 let changed=false
 nav.inert=true
 nav.classList.add('travelling')
 return (elapsed,duration)=>{
  const remaining=duration-elapsed
  if(!changed && elapsed>=fadeMs){
   navigationLabel(to)
   changed=true
  }
  if(elapsed<fadeMs || remaining<fadeMs){
   const u=Math.min(elapsed,remaining)/fadeMs
   const ease=u*u*(3-2*u)
   nav.style.opacity=elapsed<fadeMs ? initial*(1-ease) : 1-ease
  }else if(nav.style.opacity!=='0')nav.style.opacity=0
 }
}
function showNavigation(to){
 if(!nav.classList.contains('travelling'))navigationLabel(to)
 nav.inert=false
 nav.style.removeProperty('opacity')
 nav.classList.remove('travelling')
 busy=false
 // Paint the venue and its controls before React prepares the long invitation.
 if(to===3)requestAnimationFrame(()=>{
  if(!closed && index===3)callbacks.venue?.()
 })
}
start.onclick=()=>{if(!busy){callbacks.open?.();go(0)}}
next.onclick=()=>go(index+1)
$('#prev').onclick=()=>go(index-1)
let last=0,total=0,used=false
addEventListener('wheel',e=>{
 if(e.ctrlKey)return
 e.preventDefault()
 const t=performance.now()
 if(t-last>210){used=false;total=0}
 last=t
 if(busy||index<0){used=true;return}
 total+=e.deltaY*(e.deltaMode?30:1)
 if(!used&&Math.abs(total)>22){used=true;go(index+Math.sign(total))}
},{passive:false})
// One intentional vertical gesture per room. Track the starting room too,
// so a contact held through a transition cannot advance a second time.
let point=null
addEventListener('pointerdown',e=>{
 point=null
 if(busy||index<0||!e.isPrimary||e.button!==0)return
 const threshold=e.pointerType==='touch'?Math.max(60,Math.min(innerHeight*.1,92)):46
 point={id:e.pointerId,x:e.clientX,y:e.clientY,room:index,threshold}
})
addEventListener('pointercancel',()=>{point=null})
addEventListener('blur',()=>{point=null})
addEventListener('pointerup',e=>{
 const start=point
 point=null
 if(!start||busy||start.id!==e.pointerId||start.room!==index)return
 const dy=start.y-e.clientY
 if(Math.abs(dy)>start.threshold&&Math.abs(dy)>Math.abs(start.x-e.clientX)*1.3){
  go(index+Math.sign(dy))
 }
})
addEventListener('keydown',e=>{
 if(index<0||e.repeat)return
 if(['ArrowDown','ArrowRight','PageDown'].includes(e.key))go(index+1)
 if(['ArrowUp','ArrowLeft','PageUp'].includes(e.key))go(index-1)
 if(e.key==='Escape')go(-1)
})
