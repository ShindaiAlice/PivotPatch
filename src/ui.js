'use strict'
const $=id=>document.getElementById(id)
const icons={
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.01',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
  github:'M9 21v-3.5c-4 1-4-2-6-2m12 5.5v-3c0-1-.3-1.8-1-2.4 3.2-.4 6-1.5 6-6 0-1.4-.5-2.7-1.5-3.6q.6-1.6 0-3.5Q17 2.5 15 4a12 12 0 0 0-6 0Q7 2.5 5.5 2.5 4.9 4.4 5.5 6C4.5 7 4 8.2 4 9.6c0 4.5 2.8 5.6 6 6-.7.6-1 1.5-1 2.4',
  folder:'M3 19V5q0-1 1-1h6l2 3h8v4M3 19l3-8h16l-3 9H4Z',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  compare:'M8 4H3v16h5m8 0h5V4h-5M12 2v20M6 12h1m10 0h1',
  grid:'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18m6-18v18',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',prev:'M5 5v14m14 0V5L9 12z',next:'M19 5v14M5 5v14l10-7z',
  pause:'M6 5h4v14H6zM14 5h4v14h-4z',play:'M7 3v18l14-9z',
  film:'M2 4h20v16H2zM7 4v16M17 4v16M2 9h5m10 0h5M2 15h5m10 0h5',
  alert:'M12 2 2 21h20L12 2ZM12 9v5m0 3v.1',align:'M3 6h6m4 0h8M9 4v4m-6 4h12m4 0h2m-6-2v4M3 18h3m4 0h11M6 16v4',
  undo:'M4 5v6h6M4 11q4-6 9-5 7 0 7 7 0 6-7 6H8',redo:'M20 5v6h-6m6 0q-4-6-9-5-7 0-7 7 0 6 7 6h5',
  target:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6m4-3h10M12 7v10',
  pin:'M19 10q0 5-7 12-7-7-7-12a7 7 0 0 1 14 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  center:'M2 12h20M5 7h14v10H5zM12 3v18',bottom:'M3 20h18M6 16h4V4H6zM14 16h4V9h-4z',
  reset:'M4 5v6h6M4 11a8 8 0 1 1 2 7',cross:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5',
  layers:'M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',
  shield:'M12 2 3 6v5q1 8 9 11 8-3 9-11V6zM8 12l3 3 5-6',
  save:'M4 3h13l4 4v14H3V3zM7 3v6h9V3M8 21v-8h8v8',
  close:'M5 5l14 14M5 19 19 5'
}
function icon(name) {
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  p.setAttribute('d',icons[name])
  svg.append(p)
  return svg
}
function label(el,s) {
  el.setAttribute('aria-label',s)
  el.title=s
}
const labels=[...document.querySelectorAll('[data-zh]')]
for (const el of labels) el.dataset.en=el.textContent
const lang=new URLSearchParams(location.search).get('lang')
let zh=lang==='zh' || (lang!=='en' && navigator.language.startsWith('zh'))
const tr=(cn,en)=>zh?cn:en
let frames=[],groups=[],current=0,sourceName='',demo=false,dirty=false,selected=0
let playing=false, timer=0, fps=8, mode='',gesture=null,zoom=0,view,background
let undo=[],redo=[],atlasInfo=null
const pressed=id=>$(id).getAttribute('aria-pressed')==='true'
const press=(id,value)=>$(id).setAttribute('aria-pressed',value?'true':'false')
const cycle=()=>selected?groups[selected-1]:{start:0,count:frames.length}
const num=i=>String(i+1).padStart(2,'0')
const review=f=>f.state==='check'||f.state==='blank'
const now=()=>frames[current]
let toastTimer
function notice(message) {
  clearTimeout(toastTimer)
  $('toast').textContent=message
  $('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,3500)
}
function translate() {
  document.documentElement.lang=tr('zh-CN','en')
  document.title=tr('PivotPatch 定帧 · 精灵动画对齐','PivotPatch · Sprite alignment')
  for(const el of labels) el.textContent=el.dataset[tr('zh','en')]
  $('language').textContent=tr('English','中文')
  for(const el of document.querySelectorAll('[data-icon]')) {
    el.querySelector('svg')?.remove()
    el.prepend(icon(el.dataset.icon))
  }
  for(const [id,cn,en] of [
    ['help','使用指南','Quick guide'],['zoomOut','缩小','Zoom out'],['zoomIn','放大','Zoom in'],['zoomFit','适应画面','Fit to view'],
    ['back','透明背景方格','Grid background'],['undo','撤销','Undo'],['redo','重做','Redo'],
    ['previous','上一帧','Previous frame'],['next','下一帧','Next frame'],['fps','每秒帧数','Frames per second'],
    ['seek','当前帧','Current frame'],['clips','预览动画','Preview animation'],['x','当前帧水平偏移','Frame offset X'],
    ['y','当前帧垂直偏移','Frame offset Y'],['before','原始帧','Original sprite'],['after','调整当前帧的位置','Edit aligned sprite'],
    ['atlas','图集预览','Export preview'],['slicePreview','切片预览','Grid preview']
  ]) label($(id),tr(cn,en))
  for(const el of document.querySelectorAll('button.close.square')) label(el,tr('关闭','Close'))
  for(const el of document.querySelectorAll('[data-step]')) {
    label(el,(+el.dataset.step>0?tr('增加','Increase '):tr('减少','Decrease '))+el.dataset.axis.toUpperCase())
  }
  $('toast').hidden=true
  if(frames.length) refresh()
}
function configure(name,list,clips,example=false,speed=8) {
  playback(false)
  frames=list; groups=clips; current=0; selected=0
  sourceName=name; demo=example; dirty=false
  undo=[]; redo=[]; gesture=null; zoom=0
  fps=speed; $('fps').value=speed
  $('outCols').value=groups.length>1?groups[0].count:Math.min(frames.length,8)
  $('pad').value=1
  $('axis').value='xy'
  setMode('')
  refresh()
}
function loadDemo(timed=false) {
  const list=Moss.drift.map((_,i)=>{
    const f=toFrame(Moss.draw(i),64,64)
    f.origin={x:32,y:54}
    Pivot.align(f,f.origin,'xy','raw')
    return f
  })
  configure('Moss',list,Pivot.clips(list.length,list.length),true)
  track(Moss.badge,false)
  dirty=false
  if(timed){
    select(4)
    remember()
    now().hold=3
    finishEdit()
    dirty=false
  }else if(!matchMedia('(prefers-reduced-motion: reduce)').matches) playback(true)
  else select(4)
}
function refresh() {
  $('demo').hidden=!demo
  $('title').textContent=demo?tr('苔灯信使','Moss the courier'):sourceName
  $('title').title=$('title').textContent
  const f=frames[0], same=frames.every(a=>a.width===f.width&&a.height===f.height)
  $('meta').textContent=[frames.length+tr(' 帧',frames.length===1?' frame':' frames'),same?f.width+' × '+f.height+' px':tr('混合尺寸','Mixed sizes'),
    groups.length+tr(' 段动画',groups.length===1?' animation':' animations')].join('  ·  ')
  $('clips').hidden=groups.length===1
  $('clips').replaceChildren(new Option(tr('全部','All clips'),0),...groups.map((g,i)=>new Option(g.name,i+1)))
  $('clips').value=selected
  $('outCols').max=frames.length
  makeTimeline()
  setMode('')
  updateStatus()
  updateControls()
  fit()
  playback(playing)
}
function makeTimeline() {
  const group=cycle()
  const children=document.createDocumentFragment()
  for (let i=group.start;i<group.start+group.count;i++) {
    const f=frames[i], btn=document.createElement('button'),c=document.createElement('canvas')
    btn.type='button';btn.className='frame';btn.id='f'+i
    c.width=c.height=96
    const ctx=c.getContext('2d')
    ctx.imageSmoothingEnabled=false
    if (f.ink) {
      const {left,top,right,bottom}=f.ink, w=right-left,h=bottom-top, k=88/Math.max(w,h)
      ctx.drawImage(f.canvas,left,top,w,h,Math.round((96-w*k)/2),Math.round((96-h*k)/2),Math.round(w*k),Math.round(h*k))
    }
    btn.append(c,num(i))
    btn.onclick=()=>{playback(false);setMode('');select(i)}
    children.append(btn)
  }
  $('frames').replaceChildren(children)
  $('seek').min=group.start+1
  $('seek').max=group.start+group.count
  $('seek').disabled=group.count<2
  for(const id of ['next','play','previous']) $(id).disabled=group.count<2
}
function updateStatus() {
  const pending=frames.filter(review).length
  $('review').hidden=!pending
  $('review').replaceChildren(icon('alert'),pending+tr(' 帧需复核',' to review'))
  $('aligned').hidden=!!pending
  $('aligned').textContent=frames.filter(f=>f.state!=='raw').length+' / '+frames.length+tr(' 已调整',' adjusted')
  $('undo').disabled=!undo.length
  $('redo').disabled=!redo.length
  frames.forEach((f,i)=>{
    const el=$('f'+i)
    if (!el) return
    el.dataset.state=f.state
    if(f.hold>1)el.dataset.hold=f.hold
    else delete el.dataset.hold
    label(el,tr('第 '+num(i)+' 帧','Frame '+num(i))+(f.hold>1?tr(' · 停留 ',' · hold ')+f.hold+'×':'')+
      (review(f)?tr(' · 需要复核',' · review'):''))
  })
  $('resetTiming').disabled=!targets().some(f=>f.hold!==1)
  $('loopTime').textContent=tr('一轮 ','Loop ')+loopTime()
}
function loopTime(){
  const ticks=targets().reduce((n,f)=>n+f.hold,0)
  return (ticks/fps).toFixed(2)+' s'
}
function revealCurrent(){
  const btn=$('f'+current)
  if(btn){
    const box=btn.getBoundingClientRect(),rail=$('frames'),bounds=rail.getBoundingClientRect()
    if(box.left<bounds.left)rail.scrollLeft+=box.left-bounds.left-3
    else if(box.right>bounds.right)rail.scrollLeft+=box.right-bounds.right+3
  }
}
function updateControls() {
  const f=now()
  if(!f) return
  $('frames').querySelector('[aria-current]')?.removeAttribute('aria-current')
  $('f'+current)?.setAttribute('aria-current','true')
  revealCurrent()
  $('current').textContent=num(current)+' / '+num(frames.length-1)
  $('editing').textContent='#'+num(current)
  $('seek').value=current+1
  const g=cycle()
  $('seek').style.setProperty('--pos',(current-g.start)/Math.max(1,g.count-1)*100+'%')
  $('x').value=f.origin.x-f.x
  $('y').value=f.origin.y-f.y
  $('hold').value=f.hold
  $('frameTime').textContent=Math.round(1000*f.hold/fps)+' ms'
}
function select(i) {
  current=i
  updateControls()
  paint()
}
function advance(step) {
  const {start,count}=cycle()
  select(start+(current-start+step+count)%count)
}
function playback(on) {
  clearTimeout(timer)
  playing=!!on && cycle().count>1
  $('play').replaceChildren(icon(playing?'pause':'play'))
  label($('play'),playing?tr('暂停','Pause'):tr('播放','Play'))
  if (playing) {
    setMode('')
    // Use a running deadline so painting time and fractional milliseconds
    // don't accumulate across the loop. Never fast-forward a background tab.
    let deadline=performance.now()
    const schedule=()=>{
      deadline+=1000*now().hold/fps
      timer=setTimeout(()=>{
        const time=performance.now()
        if(document.hidden||document.querySelector('dialog[open]'))deadline=time
        else{
          advance(1)
          if(time-deadline>1000/fps)deadline=time
        }
        schedule()
      },Math.max(0,deadline-performance.now()))
    }
    schedule()
  }
}
function setMode(value) {
  mode=value
  $('prompt').hidden=!mode
  $('prompt').textContent=mode==='match'?tr('在右图拖出选框，按 Esc 取消','Draw on the right. Esc cancels.'):tr('在右图点选支点，按 Esc 取消','Pick a pivot on the right. Esc cancels.')
  $('after').parentElement.classList.toggle('selecting',!!mode)
  press('track',mode==='match');press('pin',mode==='pin')
}
function snapshot() {
  return {points:frames.map(({x,y,state,hold})=>({x,y,state,hold})),current,selected,fps}
}
function remember(saved=snapshot()) {
  undo.push(saved)
  if(undo.length>80)undo.shift()
  redo=[];dirty=true
}
function restore(from,to) {
  if(!from.length || gesture) return
  playback(false)
  const saved=from.pop()
  to.push(snapshot())
  current=saved.current;selected=saved.selected
  fps=saved.fps;$('fps').value=fps
  saved.points.forEach((p,i)=>Object.assign(frames[i],p))
  dirty=true;zoom=0
  refresh()
}
function finishEdit(refit=false) {
  setMode('')
  updateStatus();updateControls()
  if(refit){zoom=0;fit()}else paint()
}
function adjust(axis,value) {
  playback(false)
  if (!now().ink || !Number.isFinite(value)) {updateControls();return}
  remember()
  Pivot.align(now(),{[axis]:now().origin[axis]-Math.round(value)},axis,'manual')
  finishEdit()
}
function nudge(axis,step) {
  adjust(axis,now().origin[axis]-now()[axis]+step)
}
function track(rect,announce=true) {
  let tpl
  try { tpl=Pivot.template(now(),rect) }
  catch(error) {notice(error.message==='flat'?tr('选区颜色太单一，请框住有明暗变化的细节。','Choose a more distinct patch with some contrast.'):tr('请在角色上框选至少 2 × 2 个像素。','Select at least 2 × 2 source pixels.'));return}
  remember()
  for (const f of targets()) {
    if(!f.ink)continue
    if(f===now()){f.state='reference';continue}
    const m=Pivot.match(f,tpl)
    if(m) Pivot.align(f,m,$('axis').value,'tracked')
    else f.state='check'
  }
  finishEdit(true)
  if(announce) {
    const count=frames.filter(review).length
    notice(count?tr(`${count} 帧未能确定匹配，保留原位，请复核。`,`${count} uncertain frames kept their positions. Review them before export.`):
      tr('匹配完成。播放或逐帧检查结果。','Matched. Play or step through to check.'))
  }
}

// Use the same transform for both views, including when the frames have
// different dimensions. Recomputing it per frame would hide real drift.
function composition(list,w,h,ground,manual=0,top=32) {
  let side=1,above=1,below=0
  const bases=[]
  for (const f of list) {
    if(!f.ink)continue
    const b=f.ink
    bases.push(f.solid.bottom-f.y)
    for (const p of [f,f.origin]) {
      side=Math.max(side,p.x-b.left,b.right-p.x)
      above=Math.max(above,p.y-b.top)
      below=Math.max(below,b.bottom-p.y)
    }
  }
  const base=bases.sort((a,b)=>a-b)[Math.floor(bases.length/2)]||0
  const available=Math.min(12,(w-16)/2/side,(h-top-16)/(above+below),(ground-top+2)/Math.max(1,above+base))
  const auto=available>=1?Math.floor(available):available
  const k=manual||auto
  const y=Math.round(Pivot.clamp(ground-base*k,Math.min(h-16-below*k,top+above*k),h-16-below*k))
  return {w,h,k,x:Math.floor(w/2),y:manual?Math.round(ground-base*k):y,auto}
}
function fit() {
  if (!frames.length) return
  const w=$('after').clientWidth,h=$('after').clientHeight
  if(!w || !h) return
  const ground=Math.round(h*.80)
  if(!background||w!==view.w||h!==view.h) {
    for (const c of [$('before'),$('after')]) { c.width=w;c.height=h }
    background=forest(w,h,ground)
  }
  view=composition(frames,w,h,ground,zoom)
  const {k,auto}=view
  $('zoomFit').textContent=k>=1?k+'×':Number((k*100).toFixed(1))+'%'
  label($('zoomFit'),$('zoomFit').textContent+tr(' · 适应画面',' · Fit to view'))
  $('zoomIn').disabled=k>=64
  $('zoomOut').disabled=k<=Math.min(auto,0.025)
  paint()
}
function drawSprite(ctx,f,point,{x,y,k}=view) {
  ctx.drawImage(f.canvas,Math.round(x-point.x*k),Math.round(y-point.y*k),f.width*k,f.height*k)
}
function rectFor(a,b) {
  const f=now(), x=Pivot.clamp(Math.min(a.x,b.x),0,f.width), y=Pivot.clamp(Math.min(a.y,b.y),0,f.height)
  return {x,y,width:Pivot.clamp(Math.max(a.x,b.x),0,f.width)-x,height:Pivot.clamp(Math.max(a.y,b.y),0,f.height)-y}
}
function paint() {
  if(!view||!frames.length)return
  const f=now(), {w,h,k,x,y}=view
  for(const right of [false,true]){
    const ctx=$(right?'after':'before').getContext('2d')
    ctx.imageSmoothingEnabled=false
    ctx.clearRect(0,0,w,h)
    if(!pressed('back')) ctx.drawImage(background,0,0,w,h)
    if(pressed('guides')) {
      ctx.save()
      ctx.strokeStyle='#c3fff97d';ctx.setLineDash([4,5])
      ctx.beginPath()
      ctx.moveTo(x+.5,0);ctx.lineTo(x+.5,h)
      ctx.moveTo(0,y+.5);ctx.lineTo(w,y+.5)
      ctx.stroke();ctx.restore()
    }
    const {start,count}=cycle()
    if(right&&pressed('onion')&&count>1) {
      const prev=frames[start+(current-start+count-1)%count]
      ctx.globalAlpha=.36;drawSprite(ctx,prev,prev);ctx.globalAlpha=1
    }
    drawSprite(ctx,f,right?f:f.origin)
    if(pressed('guides')){
      ctx.save()
      ctx.translate(x+.5,y+.5)
      ctx.strokeStyle='#121f29';ctx.lineWidth=3
      ctx.beginPath()
      ctx.moveTo(-9,0);ctx.lineTo(9,0);ctx.moveTo(0,-9);ctx.lineTo(0,9)
      ctx.stroke()
      ctx.lineWidth=1;ctx.strokeStyle=right?'#6dffce':'#ffcb85';ctx.stroke()
      ctx.restore()
    }
    if(right&&gesture?.mode==='match'){
      const rect=rectFor(gesture.start,gesture.at)
      const box=[x+(rect.x-f.x)*k,y+(rect.y-f.y)*k,rect.width*k,rect.height*k]
      ctx.save()
      ctx.fillStyle='#84ffdc30';ctx.fillRect(...box)
      ctx.strokeStyle='#172131';ctx.lineWidth=2;ctx.strokeRect(...box)
      ctx.strokeStyle='#acffe1';ctx.setLineDash([4,3]);ctx.strokeRect(...box)
      ctx.restore()
    }
  }
}
function cursor(event) {
  const box=$('after').getBoundingClientRect()
  return {
    x:Math.round((event.clientX-box.left-view.x)/view.k)+now().x,
    y:Math.round((event.clientY-box.top-view.y)/view.k)+now().y
  }
}
function cancelGesture(){
  if(gesture)Object.assign(now(),gesture.saved.points[current])
  gesture=null
  finishEdit()
}
$('after').onpointerdown=e=>{
  if(e.button!==0||gesture||!e.isPrimary)return
  playback(false)
  $('after').setPointerCapture(e.pointerId)
  const start=cursor(e)
  gesture={id:e.pointerId,start,at:start,mode,saved:snapshot(),clientX:e.clientX,clientY:e.clientY}
}
$('after').onpointermove=e=>{
  if(gesture?.id!==e.pointerId)return
  gesture.at=cursor(e)
  if(!gesture.mode){
    const p=gesture.saved.points[current]
    Pivot.align(now(),{
      x:p.x-Math.round((e.clientX-gesture.clientX)/view.k),
      y:p.y-Math.round((e.clientY-gesture.clientY)/view.k)
    },'xy','manual')
    updateControls()
  }
  paint()
}
$('after').onpointercancel=e=>{if(gesture?.id===e.pointerId)cancelGesture()}
$('after').onpointerup=e=>{
  if(gesture?.id!==e.pointerId)return
  const g=gesture,end=cursor(e)
  gesture=null
  if(g.mode==='match'){
    paint();track(rectFor(g.start,end))
    return
  }
  const p=g.saved.points[current]
  if(g.mode==='pin') Pivot.align(now(),end,'xy','manual')
  if(p.x!==now().x||p.y!==now().y||(g.mode&&now().ink)) remember(g.saved)
  else Object.assign(now(),p)
  finishEdit(!!g.mode)
}

function zoomBy(direction) {
  const k=view.k
  zoom=direction>0 ? (k<1?Math.min(k*2,1):Math.min(64,k+1)) : (k<=1?k/2:k-1)
  fit()
}
$('zoomOut').onclick=()=>zoomBy(-1)
$('zoomIn').onclick=()=>zoomBy(1)
$('zoomFit').onclick=()=>{zoom=0;fit()}
for(const id of ['guides','onion','back']) $(id).onclick=()=>{
  press(id,!pressed(id))
  document.querySelector('.screens').classList.toggle('grid',pressed('back'))
  paint()
}
$('play').onclick=()=>playback(!playing)
$('previous').onclick=()=>{playback(false);setMode('');advance(-1)}
$('next').onclick=()=>{playback(false);setMode('');advance(1)}
$('seek').oninput=()=>{playback(false);setMode('');select(+$('seek').value-1)}
for(let i=1;i<=30;i++){
  $('fps').append(new Option(i,i))
  $('hold').append(new Option(i+'×',i))
}
$('fps').onchange=()=>{
  remember()
  fps=+$('fps').value
  updateStatus();updateControls();playback(playing)
}
$('hold').onfocus=()=>playback(false)
$('hold').onpointerdown=()=>playback(false)
$('hold').onchange=()=>{
  playback(false)
  const value=Pivot.hold(+$('hold').value)
  if(value===now().hold)return
  remember()
  now().hold=value
  finishEdit()
}
$('resetTiming').onclick=()=>{
  playback(false);remember()
  for(const frame of targets())frame.hold=1
  finishEdit()
}
$('clips').onchange=()=>{
  selected=+$('clips').value
  current=cycle().start
  refresh()
}
$('review').onclick=()=>{
  playback(false)
  for(let i=1;i<=frames.length;i++) {
    const j=(current+i)%frames.length
    if(review(frames[j])) {
      current=j;selected=0;refresh()
      if(!now().ink)notice(tr('此帧完全透明，导出时保留空帧。','This transparent frame stays empty on export.'))
      break
    }
  }
}
$('undo').onclick=()=>restore(undo,redo)
$('redo').onclick=()=>restore(redo,undo)
function choose(action) {
  playback(false)
  setMode(mode===action?'':action)
  if(mode) $('after').scrollIntoView({block:'nearest'})
}
$('pin').onclick=()=>choose('pin')
$('track').onclick=()=>choose('match')
$('reset').onclick=()=>{
  playback(false);remember()
  Pivot.align(now(),now().origin,'xy','raw')
  finishEdit()
}
function targets() {
  const {start,count}=cycle()
  return frames.slice(start,start+count)
}
for(const id of ['feet','center'])$(id).onclick=()=>{
  playback(false);remember()
  for(const f of targets())Pivot.align(f,Pivot.point(f,id==='feet'?'bottom':'center'),$('axis').value,'automatic')
  finishEdit(true)
}
for (const el of document.querySelectorAll('[data-step]'))el.onclick=()=>nudge(el.dataset.axis,+el.dataset.step)
for(const axis of ['x','y']) {
  $(axis).onfocus=()=>playback(false)
  $(axis).onchange=()=>adjust(axis,$(axis).valueAsNumber)
  $(axis).onkeydown=e=>{if(e.key==='Enter')$(axis).blur()}
}
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.target.matches('input,select,textarea')||e.altKey)return
  if(e.key==='Escape') {cancelGesture();return}
  if(gesture)return
  if(e.metaKey||e.ctrlKey) {
    if(e.key.toLowerCase()==='z') {
      e.preventDefault()
      $(e.shiftKey?'redo':'undo').click()
    } else if(e.key.toLowerCase()==='y') {e.preventDefault();$('redo').click()}
    return
  }
  if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();playback(!playing);return}
  const axis={ArrowLeft:'x',ArrowRight:'x',ArrowUp:'y',ArrowDown:'y'}[e.key]
  if(axis){
    e.preventDefault()
    nudge(axis,(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1)*(e.shiftKey?8:1))
  }
})
$('language').onclick=()=>{zh=!zh;translate()}
$('help').onclick=()=>$('guide').showModal()
for(const el of document.querySelectorAll('dialog .close'))el.onclick=()=>el.closest('dialog').close()
$('offline').hidden=location.protocol==='file:'
$('sample').onclick=()=>{
  if(!dirty||confirm(tr('替换当前未保存的内容？','Replace unsaved changes?'))) loadDemo()
}
new ResizeObserver(fit).observe($('after'))
new ResizeObserver(revealCurrent).observe($('frames'))
