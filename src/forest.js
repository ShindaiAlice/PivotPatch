'use strict'

// A small original pixel landscape. The two previews share its seed and
// horizon so motion is easy to spot even at a single-pixel difference.
function forest(width,height,ground) {
  const canvas=document.createElement('canvas')
  const w=canvas.width=Math.ceil(width/2), h=canvas.height=Math.ceil(height/2)
  const y0=Math.round(ground*h/height)
  const c=canvas.getContext('2d')
  let seed=742
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const bar=(x,y,r,b,color)=>{
    c.fillStyle=color
    c.fillRect(Math.round(x),Math.round(y),Math.round(r),Math.round(b))
  }
  const glow=(x,y,r,color)=>{
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color);g.addColorStop(1,'rgba(90,160,255,0)')
    bar(x-r,y-r,2*r,2*r,g)
  }
  const sky=c.createLinearGradient(0,0,0,y0)
  ;['#141e40','#253568','#45548a','#a580a1','#ffc58e'].forEach((v,i)=>sky.addColorStop(i/4,v))
  bar(0,0,w,h,sky)
  const mx=Math.round(.788*w),my=Math.round(.238*y0)
  glow(mx,my,36,'#c5e1ff78')
  for (let y=-11;y<=11;y++) {
    const x=Math.round(Math.sqrt(124-y*y))
    bar(mx-x,my+y,x*2+1,1,'#ffedbf')
    if(y>4) bar(mx-x,my+y,2*x+1,1,'#ffdb9c')
  }
  for (let i=0;i<w*.49;i++) {
    const x=rand()*w, y=rand()*y0*.65
    const color=rand()<.32?'#fff1cf':'#bddef5aa'
    bar(x,y,1,1,color)
    if (rand()<.07) {
      bar(x-1,y,3,1,'#ffe4a9');bar(x,y-2,1,5,'#ffedbd')
    }
  }
  for (let i=0;i<19;i++) {
    const x=rand()*w, y=(.35+rand()*.42)*y0
    const color=i%3?'#ffcec02f':'#e7e1ff42'
    bar(x,y,10+rand()*28,1,color)
    bar(x+3,y+1,5+rand()*18,1,color)
  }
  function fir(x,base,size,shade,sun) {
    const tall=Math.round(size)
    bar(x,base-tall,1,tall,shade)
    for(let y=2;y<tall*.93;y++) {
      const r=Math.max(1,Math.floor(y*(.16+.13*((y%Math.max(4,tall*.22))/Math.max(4,tall*.22)))+rand()*1.65))
      bar(x-r,base-tall+y,2*r+1,1,shade)
      if (sun && rand()<.42) bar(x+(x<w/2?r-1:-r),base-tall+y,2,1,sun)
    }
  }
  for (let layer=0;layer<3;layer++) {
    const color=['#54547d','#334e71','#1b3e59'][layer]
    for(let x=0;x<w;x++) {
      const a=x/w*6.283
      const y=y0*(.69+.086*layer-.082*Math.cos(a)-.04*Math.sin(2.3*a+layer)-.035*Math.sin(5*a+2*layer))
      bar(x,y,1,h-y,color)
      if(rand()<.27)fir(x,y+3,rand()*(7+layer*4)+3,color)
    }
  }
  for(let side=0;side<2;side++) {
    const edge = i=>Math.round(side?w-1-i:i)
    for(let i=0;i<7;i++){
      const x=rand()*w*.25
      fir(edge(x),y0+6,y0*(.31+rand()*.3-x/w), '#13364b','#295363')
    }
    fir(edge(w*.13),y0+4,y0*.62,'#112c40','#244858')
    fir(edge(w*.025),y0+6,y0*.84,'#0f263b','#1c4050')
    fir(edge(w*.09),y0+3,y0*.40,'#10273a','#25535a')
  }
  for(let i=0;i<24;i++){
    const x=rand()*w,y=y0*(.57+.41*rand())
    glow(x,y,4,'#f9cf6c59')
    bar(x,y,1,1,'#ffdf89')
  }
  bar(0,y0,w,h-y0,'#111e30')
  bar(0,y0,w,7,'#274a50')
  for(let x=0;x<w;x+=3){
    bar(x,y0+4,3,rand()*9,'#1e3545')
    bar(x,y0+7+rand()*12,2,1,'#2e3b49')
    bar(x,y0,3,rand()*3+2,rand()<.5?'#40716a':'#39615e')
    bar(x,y0,3,1,rand()<.7?'#80b681':'#5c997e')
    if (rand()<.35) bar(x,y0+1,1,3+rand()*5,'#315a59')
  }
  for(let i=0;i<w*.34;i++) {
    const x=rand()*w
    if(Math.abs(x-w/2)<w*.19)continue
    const y=y0-1-Math.round(rand()*4)
    bar(x,y,1,y0-y,'#417369');bar(x+1,y+1,1,2,'#72a97b')
    if(rand()>.79){
      bar(x-1,y-1,3,2,rand()>.45?'#ffe39c':'#f18167')
      bar(x,y-2,1,1,'#ffc875')
    }
  }
  return canvas
}
