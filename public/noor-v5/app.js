import {normalize} from './data.js'

const $ = selector => document.querySelector(selector)
const pic = $('#photo'), img = pic.querySelector('img'), start = $('#start')
const info = $('#details'), nav = $('nav'), cover = $('#cover'), next = $('#next')
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches
const rooms = Array.from({length:4}, () => {
  const el = document.createElement('div')
  el.className = 'room'
  el.style.opacity = 0
  $('#rooms').append(el)
  return el
})

let files = [], alts = [], descriptions = [], callbacks = {}, loaded = false
let index = -1, busy = false
let coverReady, entrance
let walkModule, viewer, viewerStarted = false, closed = false
let contextLost = false
let tx = 0, ty = 0, x = 0, y = 0, spin = 0, drag, frameId = 0
const portraits = []

// Cover-only thumbnails do not need the camera or WebGL.
function prepareWalk() {
  if (!walkModule) {
    walkModule = import('./walk.js?v=6').catch(() => null)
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
    assets.push(decodeImage('room0.webp'))
    if (!reduce) assets.push(prepareWalk(), decodeImage('gate.svg'), prepareViewer())
  }
  await Promise.race([
    Promise.allSettled(assets),
    new Promise(resolve => setTimeout(resolve, 2200)),
  ])
  if (closed) return
  if (!thumbnail && !returning && !reduce) {
    // Compile the first frame once, never in the middle of opening the doors.
    if (drawPortrait(portraits[0], 0, 0)) viewer.hide()
    cover.classList.add('entering')
    prepareWalk().then(camera => {
      if (camera && !busy && index === -1 && !closed) {
        entrance = camera.prepareEntrance({rooms,files,descriptions})
      }
    })
  }
  start.disabled = false
  callbacks.ready?.()
}

function prepareRoom(i) {
  const room = rooms[i]
  if (!room) return
  if (!room.style.backgroundImage) room.style.backgroundImage = 'url(room'+i+'.webp)'
  if (i === 3 || portraits[i]?.file === files[i]) return
  const image = new Image()
  // Keep local image requests in the same cache as the route's <img> elements.
  if (new URL(files[i],location.href).origin !== location.origin) image.crossOrigin = 'anonymous'
  const portrait = {file:files[i], image, ready:false}
  portraits[i] = portrait
  image.onload = () => {
    portrait.ready = true
    if (index === i && portraits[i] === portrait) requestDraw()
  }
  image.src = files[i]
}

async function prepareViewer() {
  if (viewerStarted || closed) return
  viewerStarted = true
  try {
    const {createViewer} = await import('./viewer.js')
    if (closed) return
    viewer = await createViewer(pic)
    if (closed) viewer.dispose()
    else requestDraw()
  } catch {
    // The existing DOM portrait stays interactive on devices without WebGL.
    viewer = null
  }
}

function showRoom(to) {
  index=to;spin=tx=ty=x=y=0;drag=null
  info.hidden=false;info.className=to===3?'last':'';info.innerHTML=descriptions[to]
  pic.hidden=to===3
  if (!pic.hidden) {
    prepareRoom(to)
    img.alt=alts[to]
    if (img.getAttribute('src') !== files[to]) img.src=files[to]
    img.hidden=false
    viewer?.hide()
    requestDraw()
  }
}

// A still portrait, a closed door and the venue need no animation loop.
function requestDraw() {
  if (!frameId && !closed && !pic.hidden && index >= 0) frameId = requestAnimationFrame(tick)
}

// Texture uploads may fail even if WebGL initialization succeeded.
function drawPortrait(portrait, a, b) {
  if (!viewer || contextLost || !portrait?.ready) return false
  try {
    viewer.draw(portrait.image, a, b)
    return true
  } catch {
    viewer.dispose()
    viewer = null
    return false
  }
}

function tick(t) {
  frameId = 0
  if (closed || pic.hidden) return
  x += (tx-x)*.1
  y += (ty-y)*.1
  if (Math.abs(x-tx) < .00005) x = tx
  if (Math.abs(y-ty) < .00005) y = ty
  const a = Math.round(x*10000)/10000
  let b = Math.round(y*10000)/10000
  if (spin) {
    const u = Math.min(1,Math.max(0,(t-spin)/1250))
    if (u===1) spin=0
    else b+=Math.PI*2*u*u*(3-2*u)
  }
  img.hidden = drawPortrait(portraits[index], a, b)
  if (!img.hidden) {
    img.style.transform='rotateX('+a+'rad) rotateY('+b+'rad)'
  }
  if (spin || x !== tx || y !== ty) requestDraw()
}

function dispose() {
  closed = true
  cancelAnimationFrame(frameId)
  entrance?.remove()
  viewer?.dispose()
  portraits.length = 0
}
addEventListener('pagehide', event => { if (!event.persisted) dispose() })
pic.addEventListener('webglcontextlost', () => {
  contextLost = true
  viewer?.hide()
  img.hidden = false
  requestDraw()
}, true)
pic.addEventListener('webglcontextrestored', () => {
  contextLost = false
  requestDraw()
}, true)

pic.onpointerdown = e => {
  e.preventDefault()
  pic.setPointerCapture(e.pointerId)
  drag=[e.clientX,e.clientY]
}
pic.onpointermove = e => {
  if (busy) return
  const r=pic.getBoundingClientRect()
  tx=Math.max(-.62,Math.min(.62,(e.clientY-r.top-r.height/2)/r.height*.65))
  ty=drag?(e.clientX-drag[0])/r.width*4:(e.clientX-r.left-r.width/2)/r.width*.8
  requestDraw()
}
function resetTilt() {
  drag=null
  tx=ty=0
  requestDraw()
}
pic.onpointerup = e => {
  if (drag && Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<6) spin=performance.now()
  resetTilt()
}
pic.onpointercancel = resetTilt
pic.onpointerleave = () => { if (!drag) resetTilt() }
pic.onkeydown = e => {
  if (['Enter',' '].includes(e.key)) {
    e.preventDefault()
    spin=performance.now()
    requestDraw()
  }
}

window.noorV5 = (d,handlers) => {
  callbacks=handlers
  const data=normalize(d)
  files=data.files;alts=data.alts;descriptions=data.details
  $('h1').innerHTML=data.title
  $('header b').textContent=d.date||''
  $('footer em').textContent=d.salutation||'Kepada Yth.'
  $('footer strong').textContent=d.guest||'Bapak/Ibu/Saudara/i'
  if (entrance && (entrance.file !== files[0] || entrance.title !== descriptions[0])) {
    entrance.remove()
    entrance = null
  }
  coverReady ??= revealCover(d.coverOnly, handlers.resumeAtVenue)
  if (d.coverOnly) return
  if (!loaded) {
    loaded = true
    if (handlers.resumeAtVenue) {
      cover.hidden=true
      prepareRoom(3)
      rooms[3].style.opacity=1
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
 nav.hidden=true
 if(to===-1){
 cover.hidden=false
 start.removeAttribute('aria-busy')
 await Promise.all([...document.querySelectorAll('.door')].map((d,i)=>animate(d,[{transform:'rotateY('+(i?92:-92)+'deg)'},{transform:'none'}],850)).concat(['header','footer'].map(s=>animate($(s),[{opacity:0},{opacity:1}],450,600))))
 rooms[old].style.opacity=0;info.hidden=pic.hidden=true;index=-1;busy=false;start.focus({preventScroll:true});return
 }
 prepareRoom(to)
 if(old===-1){
  start.setAttribute('aria-busy','true')
  for(const s of ['header','footer'])animate($(s),[{opacity:1},{opacity:0}],320).then(()=>$(s).style.opacity=0)
 }
 const camera=reduce?null:await prepareWalk()
 const prepared=entrance
 entrance=null
 const move=()=>{
  if(camera)return camera.walk({old,to,rooms,pic,info,files,descriptions,arrive:()=>showRoom(to),reduced:reduce,prepared})
  // Skip the camera for reduced motion or if the module could not load.
  if(old>=0)rooms[old].style.opacity=0
  rooms[to].style.opacity=1
  showRoom(to)
 }
 // Avoid creating a GPU context while the two doors and text are moving.
 if(to<3 && !viewerStarted){
  if(reduce)prepareViewer()
  else setTimeout(prepareViewer,950)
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
function showNavigation(to){
 $('#count').textContent='0'+(to+1)+' / 04'
 next.textContent='›';next.setAttribute('aria-label',to===3?'Lanjut ke undangan':'Selanjutnya')
 nav.hidden=false;busy=false
 if(to===3)callbacks.venue?.()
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
let point
addEventListener('pointerdown',e=>{point=busy||index<0?null:[e.clientX,e.clientY]})
addEventListener('pointerup',e=>{
 if(!point)return
 const dy=point[1]-e.clientY
 if(Math.abs(dy)>46&&Math.abs(dy)>Math.abs(point[0]-e.clientX)*1.15)go(index+Math.sign(dy))
 point=null
})
addEventListener('keydown',e=>{
 if(index<0||e.repeat)return
 if(['ArrowDown','ArrowRight','PageDown'].includes(e.key))go(index+1)
 if(['ArrowUp','ArrowLeft','PageUp'].includes(e.key))go(index-1)
 if(e.key==='Escape')go(-1)
})
