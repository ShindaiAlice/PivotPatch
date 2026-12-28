'use strict'

// Source coordinates are integers at pixel boundaries. The point (x, y)
// on each frame lands at the same position in every output cell.
const Pivot = (() => {
  const MAX_FRAMES = 160, MAX_PIXELS = 16777216, MAX_SIDE = 8192
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
  function checkSize(w, h, n = 1) {
    if (![w,h,n].every(Number.isSafeInteger) || Math.min(w,h,n) < 1 ||
        n > MAX_FRAMES || Math.max(w,h) > MAX_SIDE || w*h*n > MAX_PIXELS) {
      throw Error('size')
    }
  }
  function grid(w, h, columns, rows, gap = 0, margin = 0) {
    checkSize(w,h)
    if (![columns,rows,gap,margin].every(Number.isSafeInteger) ||
        Math.min(columns,rows) < 1 || Math.min(gap,margin) < 0) throw Error('grid')
    const width = (w - 2*margin - (columns-1)*gap)/columns
    const height = (h - 2*margin - (rows-1)*gap)/rows
    if (![width,height].every(Number.isSafeInteger) || Math.min(width,height)<1) throw Error('grid')
    checkSize(width,height,columns*rows)
    return Array.from({length:columns*rows}, (_,i)=>({
      x: margin + i%columns*(width+gap), y: margin + Math.floor(i/columns)*(height+gap),
      width, height
    }))
  }
  function bounds(data,w,h,threshold = 1) {
    let left=w, top=h, right=0, bottom=0
    for (let y=0; y<h; y++) {
      for (let x=0, k=y*w*4+3; x<w; x++, k+=4) {
        if (data[k] < threshold) continue
        if (x<left) left=x
        if (y<top) top=y
        if (x>=right) right=x+1
        if (y>=bottom) bottom=y+1
      }
    }
    return right>left ? {left,top,right,bottom} : null
  }
  function frame(data,width,height) {
    checkSize(width,height)
    if (data.length !== width*height*4) throw Error('image')
    const ink = bounds(data,width,height)
    const solid = bounds(data,width,height,24) || ink
    const origin = {x:Math.floor(width/2),y:height}
    return {data,width,height,ink,solid,origin,...origin,hold:1,state:ink?'raw':'blank'}
  }
  // A hold counts playback ticks. Each frame occupies exactly one atlas cell.
  function hold(value=1) {
    if(!Number.isInteger(value)||value<1||value>30)throw Error('project')
    return value
  }
  function point(f,method) {
    const b = f.solid
    if (!b || method === 'raw') return {...f.origin}
    return {x:Math.floor((b.left+b.right)/2),y:method==='center'?Math.floor((b.top+b.bottom)/2):b.bottom}
  }
  function align(f, target, axes, state) {
    if (!f.ink) return
    if (axes !== 'y') f.x = clamp(Math.round(target.x),-MAX_SIDE,MAX_SIDE*2)
    if (axes !== 'x') f.y = clamp(Math.round(target.y),-MAX_SIDE,MAX_SIDE*2)
    f.state = state
  }

  // Sample in premultiplied RGBA so colors outside the silhouette don't
  // influence the match. Reject flat regions before changing any frame.
  function template(f, rect) {
    const {x,y,width:w,height:h} = rect
    if (![x,y,w,h].every(Number.isSafeInteger) || w<2 || h<2 || x<0 || y<0 ||
        x+w>f.width || y+h>f.height) throw Error('patch')
    const samples = [], nx=Math.min(16,w), ny=Math.min(16,h)
    const means=[0,0,0,0], squares=[0,0,0,0]
    for (let j=0; j<ny; j++) for (let i=0; i<nx; i++) {
      const sx=Math.floor((i+.5)*w/nx), sy=Math.floor((j+.5)*h/ny)
      const k=((y+sy)*f.width+x+sx)*4, c=f.data, a=c[k+3]/255
      const color=[c[k]*a,c[k+1]*a,c[k+2]*a,c[k+3]]
      for (let p=0;p<4;p++) {means[p]+=color[p]; squares[p]+=color[p]**2}
      samples.push([sx,sy,...color])
    }
    const n=samples.length
    const variance = squares.reduce((sum,q,i)=>sum+q/n-(means[i]/n)**2,0)
    if (variance<256) throw Error('flat')
    // Start comparisons with high-contrast pixels. A bad candidate can
    // then be discarded before examining the rest of the patch.
    const score = s=>Math.abs(s[5]-means[3]/n)+Math.abs(s[3]-means[1]/n)
    samples.sort((a,b)=>score(b)-score(a))
    return {samples,rect:{...rect}, dx:f.x-x, dy:f.y-y, scale:Math.sqrt(variance)}
  }
  function match(f, patch) {
    const {rect,samples,dx,dy,scale}=patch
    if (!f.ink || f.width<rect.width || f.height<rect.height) return null
    const ox=f.x-dx, oy=f.y-dy
    const radius = 72
    const left=Math.max(0,ox-radius), top=Math.max(0,oy-radius)
    const right=Math.min(f.width-rect.width,ox+radius), bottom=Math.min(f.height-rect.height,oy+radius)
    if (left>right || top>bottom) return null
    const colors=f.data, stride=f.width
    const offsets=samples.map(s=>(s[1]*stride+s[0])*4)
    const limit=Math.min(60,scale*.64)*samples.length
    let best=Infinity, second=Infinity, bx=0, by=0
    for (let y=top; y<=bottom; y++) {
      candidates: for (let x=left; x<=right; x++) {
        const base=(y*stride+x)*4
        let sum=0
        for (let j=0; j<samples.length; j++) {
          const s=samples[j], k=base+offsets[j], a=colors[k+3]/255
          sum+=Math.abs(s[2]-colors[k]*a)+Math.abs(s[3]-colors[k+1]*a)+
            Math.abs(s[4]-colors[k+2]*a)+Math.abs(s[5]-colors[k+3])
          if (sum>limit || sum>second) continue candidates
        }
        if (sum<best) {
          second=best
          best=sum; bx=x; by=y
        } else if (sum<second) second=sum
        if (!second) return null
      }
    }
    // Ambiguous repeats, blank frames and large color changes require
    // review. Keep the old pivot instead of picking an arbitrary location.
    if (!Number.isFinite(best) || second-best < Math.max(2*samples.length,best*.22)) return null
    return {x:bx+dx,y:by+dy}
  }

  // Use the union of original nonzero alpha bounds, including faint
  // particles and the pivot. No aspect ratio changes or resampling.
  function layout(frames, columns, pad=1) {
    if (!Number.isInteger(columns) || columns<1 || columns>MAX_FRAMES ||
        !Number.isInteger(pad) || pad<0 || pad>32 || !frames.length || frames.length>MAX_FRAMES) throw Error('grid')
    let left=0,top=0,right=0,bottom=0
    for (const f of frames) {
      if (!f.ink) continue
      const b=f.ink
      left=Math.min(left,b.left-f.x); top=Math.min(top,b.top-f.y)
      right=Math.max(right,b.right-f.x); bottom=Math.max(bottom,b.bottom-f.y)
    }
    if (left===right || top===bottom) throw Error('blank')
    const width=right-left+2*pad, height=bottom-top+2*pad
    const rows=Math.ceil(frames.length/columns), pivot={x:pad-left, y:pad-top}
    checkSize(width*columns,height*rows)
    return {width,height,columns,rows,pivot,cells:frames.map((f,i)=>({
      x:i%columns*width, y:Math.floor(i/columns)*height,
      dx:pivot.x-f.x, dy:pivot.y-f.y
    }))}
  }
  function clips(count, rowSize) {
    if (!Number.isInteger(count) || count<1 || count>MAX_FRAMES ||
        !Number.isInteger(rowSize) || rowSize<1 || rowSize>count) throw Error('grid')
    const groups=[]
    for (let i=0;i<count;i+=rowSize) {
      groups.push({name:rowSize===count?'default':'row_'+String(groups.length+1).padStart(2,'0'),
        start:i, count:Math.min(rowSize,count-i)})
    }
    return groups
  }
  return {frame, hold, point, align, template, match, layout, grid, clips, clamp, checkSize, MAX_FRAMES, MAX_PIXELS, MAX_SIDE}
})()
if (typeof module !== 'undefined') module.exports=Pivot
