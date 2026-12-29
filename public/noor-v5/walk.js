import {PerspectiveCamera,Matrix4,Frustum,Box3,Vector3} from './three.js'
const clamp=x=>Math.min(1,Math.max(0,x))
// Integrate a smooth speed ramp at each end and cruise at constant speed
// through the arches. Applying another ease to the middle caused a surge.
function corridorProgress(t,entry){
 const start=entry ? 0 : .15
 const rampUp=entry ? .24 : .30
 const rampDown=.26
 const distance=1-start-(rampUp+rampDown)/2
 const ramp=u=>u*u*u*(1-u/2)
 if(t<=start)return 0
 if(t<start+rampUp)return rampUp*ramp((t-start)/rampUp)/distance
 if(t>1-rampDown)return 1-rampDown*ramp((1-t)/rampDown)/distance
 return (t-start-rampUp/2)/distance
}

// World units are one gallery bay wide. Project each surface using the
// same Three camera, keeping text sharp even on devices without WebGL.
function buildRoute({old,to,rooms,files,descriptions}){
 const front=Math.min(old,to),back=Math.max(old,to),entry=front<0
 const stage=rooms[0].parentNode
 const route=document.createElement('div');route.className='route';route.inert=true
 const W=stage.clientWidth,H=stage.clientHeight,F=1.1,length=4.22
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
  // On axis the view fits inside the opening before we reach its plane.
  // Skip the oversized, fully offscreen arch and lamp layers at that point.
  const clearance=cls==='gate' ? .50 : cls==='lamp-pair' ? .36 : .015
  // On the return trip an arch would first appear very close to the lens.
  // Keep corridor layers in paint order at their forward starting scale
  // offscreen, so the browser doesn't cache a magnified tile pattern.
  const corridor=cls==='gate'||cls==='lamp-pair'
  const scale=F/(F+length-z)
  const offscreen=corridor ? 'translateX(-400%) scale('+(w*scale)+','+(h*scale)+')' : null
  const surface={el,model,z,bounds,clearance,offscreen}
  surfaces.push(surface)
  return surface
 }
 function bay(i,x,z){
  // A resting room spans exactly one camera bay, like the static background.
  plane('room',x,0,z,1,1).el.style.backgroundImage=rooms[i].style.backgroundImage
  // Separate mounting depths let the frame pass the lens ahead of the wall.
  if(i<3){
   const k=1-.19/F
   const portrait=document.createElement('div')
   portrait.className='portrait'
   const image=new Image()
   image.alt=''
   image.src=files[i]
   portrait.append(image)
   plane('',x,0,z+.19,k,k).el.append(portrait)
  }
  const k=1-.09/F
  plane('',x,0,z+.09,k,k).el.innerHTML='<div class="route-details '+(i===3?'last':'')+'">'+descriptions[i]+'</div>'
 }
 const side=entry?0:back%2?1:-1,offset=side*1.23
 // Painted in far-to-near order. A tiled gallery connects adjacent bays.
 plane('gate',0,0,-.02,2.65,1.04)
 bay(back,0,0)
 // Project a window ending just below the viewport, never a floor crossing
 // the camera plane. Slide the original texture inside it to keep tiles fixed
 // in world space without rasterizing a new background at every step.
 const floorLength=5.5,floorStart=.006
 const paving=plane('paving',0,-.5,floorStart,3.3,floorLength,true)
 const tiles=document.createElement('div')
 tiles.className='tiles'
 paving.el.append(tiles)
 for(const z of [1.44,2.83,4.2]){
  plane('gate',0,0,z,2.58,1)
  // Each pair shares one depth and transform, with the original 0.1-wide lamps.
  const pair=plane('lamp-pair',0,.315,z+.11,.684,.39)
  pair.el.innerHTML='<div class="lamp"></div><div class="lamp"></div>'
 }
 if(!entry)bay(front,offset,length)
 const view=new Matrix4(),m=new Matrix4(),frustum=new Frustum()
 const css=new Array(16).fill(0)
 css[10]=1
 stage.append(route)
 function draw(t){
  // Avoid subpixel perspective at rest when returning to the flat room.
  if(t<.004)t=0
  if(t>.996)t=1
  // Complete the lateral turn before passing the first lamp. The quintic
  // curve joins the straight corridor with zero speed and acceleration in X.
  const u=clamp(t/.42)
  const turn=u*u*u*(10+u*(6*u-15))
  const x=offset*(1-turn)
  const z=F+length*(1-corridorProgress(t,entry))
  // Keep the horizon level and the destination centered down the hall.
  camera.position.set(x,0,z)
  camera.rotation.set(0,Math.atan2(x,z)*turn,0)
  const floorOrigin=z-.8-floorLength
  paving.model.elements[14]=floorOrigin
  tiles.style.transform='translateY('+((floorStart-floorOrigin)/floorLength*100)+'%)'
  camera.updateMatrixWorld()
  view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(view)
  for(const {el,model,z,bounds,clearance,offscreen} of surfaces){
   const hidden=bounds!==null&&(camera.position.z<=z+(Math.abs(x)<.04?clearance:.015)||!frustum.intersectsBox(bounds))
   if(offscreen&&(hidden||t===1)){
    el.style.transform=offscreen
    continue
   }
   if(el.hidden!==hidden)el.hidden=hidden
   if(hidden)continue
   const e=m.multiplyMatrices(view,model).elements
   // Equivalent homogeneous projection, with m44 exactly 1. A varying
   // divisor makes Chrome switch raster scales even on a front-facing room.
   // Divide directly so w/w stays 1 even when w * (1/w) would round down.
   const divisor=e[15]>.01 ? e[15] : 1
   // Flat elements have no local Z, so only X, Y and translation vary.
   for(let i=0;i<16;i+=4){
    if(i===8)continue
    css[i]=(e[i]+e[i+3])*W/2/divisor
    css[i+1]=(e[i+3]-e[i+1])*H/2/divisor
    css[i+3]=e[i+3]/divisor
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
 const {draw}=route
 const duration=old<0?3150:2880
 // Start at the exact resting pose. A delayed frame (or a background tab)
 // must not skip a stretch of the gallery to catch up with wall time.
 const forward=to>old
 draw(forward?0:1)
 // The route already contains the photos and captions. Hand off the whole
 // scene in one paint, never blend moving text over a stationary copy.
 if(old>=0)rooms[old].style.opacity=0
 pic.hidden=info.hidden=true
 route.element.style.visibility=''
 await new Promise(done=>{
  let previous,step,elapsed=0
  function frame(now){
   if(previous!==undefined && now>previous){
    // Follow sustained refresh-rate changes, but don't double the distance
    // on the first frame after a missed vsync or a texture upload.
    const delta=Math.min(now-previous,1000/30)
    step??=delta
    step+=Math.max(-step*.25,Math.min(step*.25,delta-step))*.25
    elapsed+=step
   }
   previous=now
   const t=clamp(elapsed/duration)
   draw(forward?t:1-t)
   if(t<1)requestAnimationFrame(frame);else done()
  }
  requestAnimationFrame(frame)
 })
 route.remove()
 rooms[to].style.opacity=1
 arrive()
}
