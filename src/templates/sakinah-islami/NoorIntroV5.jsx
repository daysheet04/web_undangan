import React, {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react'

async function slide(el,entering){
  if(!el.animate||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const frames=[{transform:'translateY(0)'},{transform:'translateY(-100%)'}]
  await el.animate(entering?frames.reverse():frames,
   {duration:680,fill:entering?'none':'forwards',easing:'cubic-bezier(.65,0,.24,1)'}).finished.catch(()=>{})
}

// Keep the original content and audio mounted when the iframe closes.
export default function NoorIntroV5({data,onOpen,onVenue,onFinish,resumeAtVenue=false,src='/noor-v5/index.html?v=8'}){
 const frame=useRef(null)
 const leaving=useRef(false)
 const [ready,setReady]=useState(false)
 const [failed,setFailed]=useState(false)
 const [delay]=useState(()=>-Math.round(performance.now()%1450))
 const sync=useCallback(()=>{
  const el=frame.current
  if(!el||!data||leaving.current)return
  el.contentWindow?.noorV5?.(data,{
   resumeAtVenue,
   ready:()=>setReady(true),
   open:onOpen,
   venue:onVenue,
   finish:async()=>{
    if(leaving.current)return
    leaving.current=true
    await slide(el,false)
    if(frame.current===el)onFinish()
   }
  })
 },[data,onOpen,onVenue,onFinish,resumeAtVenue])
 const onLoad=()=>{
  if(typeof frame.current?.contentWindow?.noorV5!=='function'){
   setFailed(true)
   return
  }
  sync()
 }
 useEffect(sync,[sync])
 useLayoutEffect(()=>{
  const el=frame.current
  if(!ready||!el)return
  if(!resumeAtVenue){
   if(!data.coverOnly&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    el.animate?.([{opacity:0},{opacity:1}],{duration:260,easing:'ease-out'})
   }
   return
  }
  el.inert=true
  slide(el,true).then(()=>{
   if(frame.current!==el)return
   el.inert=false
   el.contentWindow?.focus()
  })
 },[ready,resumeAtVenue,data.coverOnly])

 if(failed)return <div className="invitation-loading" role="alert">
  <button type="button" onClick={()=>setFailed(false)}>Coba lagi memuat undangan</button>
 </div>
 return <>
  {!ready&&!resumeAtVenue&&<div className="invitation-loading" role="status" aria-label="Memuat undangan">
   <img className="invitation-loading-logo" src="/assets/images/brand/daymoment-logo.webp" alt="" style={{animationDelay:delay+'ms'}} />
  </div>}
  <iframe title="Pembuka Noor Sakinah" src={src} ref={frame} onLoad={onLoad}
   style={{visibility:ready?'visible':'hidden',position:'fixed',inset:0,width:'100%',height:'100dvh',
    border:0,display:'block',zIndex:2147483000,background:'#f8f5ed'}} />
 </>
}
