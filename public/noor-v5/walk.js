import {PerspectiveCamera,Matrix4,Frustum,Box3,Vector3} from './three.js'
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
// World units are one gallery bay wide. Project each surface using the
// same Three camera, keeping text sharp even on devices without WebGL.
function buildRoute({old,to,rooms,files,descriptions}){
 const front=Math.min(old,to),back=Math.max(old,to),entry=front<0
 const stage=rooms[0].parentNode
 const route=document.createElement('div');route.className='route';route.inert=true
 const W=stage.clientWidth,H=stage.clientHeight,F=1.1
 const camera=new PerspectiveCamera(2*Math.atan(.5/F)*180/Math.PI,1,.01,20)
 const surfaces=[]
 function plane(cls,x,y,z,w,h,floor=false){
  const el=document.createElement('div');el.className=cls;route.append(el)
  const model=new Matrix4().makeScale(w/W,-h/H,1)
  if(floor)model.makeRotationX(-Math.PI/2).multiply(new Matrix4().makeScale(w/W,-h/H,1))
  model.setPosition(x-w/2,y+(floor?0:h/2),z)
  // The gate cornice extends above its plane. Keep a margin for glows and shadows.
  const bounds=floor?null:new Box3(
   new Vector3(x-w/2-.04, y-h/2-.04, z),
   new Vector3(x+w/2+.04, y+h/2+(cls==='gate' ? .5 : .04), z)
  )
  surfaces.push({el,model,z,bounds})
  return el
 }
 function bay(i,x,z){
  plane('room',x,0,z,1.006,1.006).style.backgroundImage=rooms[i].style.backgroundImage
  // Separate mounting depths let the frame pass the lens ahead of the wall.
  if(i<3){
   const k=1-.19/F
   const portrait=document.createElement('div')
   portrait.className='portrait'
   const image=new Image()
   image.alt=''
   image.src=files[i]
   portrait.append(image)
   plane('',x,0,z+.19,k,k).append(portrait)
  }
  const k=1-.09/F
  plane('',x,0,z+.09,k,k).innerHTML='<div class="route-details '+(i===3?'last':'')+'">'+descriptions[i]+'</div>'
 }
 const side=entry?0:back%2?1:-1,offset=side*1.23
 // Painted in far-to-near order. A tiled gallery connects adjacent bays.
 plane('gate',0,0,-.02,2.65,1.04)
 bay(back,0,0)
 plane('paving',0,-.5,.006,3.3,5.5,true)
 for(const z of [1.44,2.83,4.2]){
  plane('gate',0,0,z,2.58,1)
  // Each pair shares one depth and transform, with the original 0.1-wide lamps.
  const pair=plane('lamp-pair',0,.315,z+.11,.684,.39)
  pair.innerHTML='<div class="lamp"></div><div class="lamp"></div>'
 }
 if(!entry)bay(front,offset,4.22)
 const view=new Matrix4(),m=new Matrix4(),frustum=new Frustum()
 const css=new Array(16).fill(0)
 css[10]=1
 stage.append(route)
 function draw(u){
  const a=smooth(u/.435),b=smooth((u-.15)/.85)
  const curve=Math.sin(Math.PI*b)
  camera.position.set(offset*(1-a)-side*.084*curve,.009*Math.sin(10*Math.PI*u)*Math.sin(Math.PI*u),F+(entry?4.22*(1-smooth(u)):4.22*(1-b)))
  camera.rotation.set(-.075*curve,side*(.298*Math.sin(Math.PI*a)-.04*curve),-.012*side*Math.sin(Math.PI*2*a))
  camera.updateMatrixWorld()
  view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(view)
  for(const {el,model,z,bounds} of surfaces){
   const hidden=bounds!==null&&(camera.position.z<=z+.015||!frustum.intersectsBox(bounds))
   if(el.hidden!==hidden)el.hidden=hidden
   if(hidden)continue
   const e=m.multiplyMatrices(view,model).elements
   // Flat elements have no local Z, so only X, Y and translation vary.
   for(let i=0;i<16;i+=4){
    if(i===8)continue
    css[i]=(e[i]+e[i+3])*W/2
    css[i+1]=(e[i+3]-e[i+1])*H/2
    css[i+3]=e[i+3]
   }
   el.style.transform='matrix3d('+css.join(',')+')'
  }
 }
 return {draw, element:route, width:W, height:H, remove:()=>route.remove()}
}

export function prepareEntrance({rooms,files,descriptions}){
 const route=buildRoute({old:-1,to:0,rooms,files,descriptions})
 route.draw(0)
 route.element.style.visibility='hidden'
 return {...route,file:files[0],title:descriptions[0]}
}

export async function walk({old,to,rooms,pic,info,arrive,files,descriptions,prepared}){
 const stage=rooms[0].parentNode
 if(prepared&&(stage.clientWidth!==prepared.width||stage.clientHeight!==prepared.height)){
  prepared.remove()
  prepared=null
 }
 const route=prepared||buildRoute({old,to,rooms,files,descriptions})
 route.element.style.visibility=''
 pic.hidden=info.hidden=true
 const {draw}=route
 const duration=old<0?3150:2880
 // Start at the exact resting pose. A delayed frame (or a background tab)
 // must not skip a stretch of the gallery to catch up with wall time.
 const forward=to>old
 draw(forward?0:1)
 await new Promise(done=>{
  let previous,elapsed=0
  function frame(now){
   if(previous!==undefined)elapsed+=Math.min(now-previous,1000/30)
   previous=now
   const t=clamp(elapsed/duration)
   draw(forward?t:1-t)
   if(t<1)requestAnimationFrame(frame);else done()
  }
  requestAnimationFrame(frame)
 })
 route.remove()
 if(old>=0)rooms[old].style.opacity=0
 rooms[to].style.opacity=1
 arrive()
}
