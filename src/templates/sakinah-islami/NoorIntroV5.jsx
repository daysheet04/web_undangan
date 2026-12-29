import {createElement, useCallback, useEffect, useRef} from 'react'

async function slide(el,entering){
  if(!el.animate||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const frames=[{transform:'translateY(0)'},{transform:'translateY(-100%)'}]
  await el.animate(entering?frames.reverse():frames,
   {duration:680,fill:entering?'none':'forwards',easing:'cubic-bezier(.65,0,.24,1)'}).finished.catch(()=>{})
}

// Keep the original content and audio mounted when the iframe closes.
export default function NoorIntroV5({data,onOpen,onVenue,onFinish,resumeAtVenue=false,src='/noor-v5/index.html'}){
 const frame=useRef(null)
 const leaving=useRef(false)
 const sync=useCallback(()=>{
  const el=frame.current
  if(!el||!data||leaving.current)return
  el.contentWindow?.noorV5?.(data,{
   resumeAtVenue,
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
 const onLoad=async()=>{
  const el=frame.current
  sync()
  if(!resumeAtVenue||!el)return
  // Keep the doors hidden while the local frame initializes at room four.
  el.inert=true
  el.style.visibility='visible'
  await slide(el,true)
  if(frame.current!==el)return
  el.inert=false
  el.contentWindow?.focus()
 }
 useEffect(sync,[sync])
 return createElement('iframe',{title:'Pembuka Noor Sakinah',src,ref:frame,onLoad,
 style:{visibility:resumeAtVenue?'hidden':'visible',position:'fixed',inset:0,width:'100%',height:'100dvh',border:0,display:'block',
 zIndex:2147483000,background:'#f8f5ed'}})
}
