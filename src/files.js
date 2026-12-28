'use strict'
function surface(w,h) {
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
function toFrame(data,w,h) {
  const f=Pivot.frame(data,w,h)
  f.canvas=surface(w,h)
  f.canvas.getContext('2d').putImageData(new ImageData(data,w,h),0,0)
  return f
}
function extract(bitmap,box={x:0,y:0,width:bitmap.width,height:bitmap.height}) {
  const {x,y,width:w,height:h}=box
  const c=surface(w,h),ctx=c.getContext('2d')
  ctx.drawImage(bitmap,x,y,w,h,0,0,w,h)
  const f=Pivot.frame(ctx.getImageData(0,0,w,h).data,w,h)
  f.canvas=c
  return f
}
function download(blob,name) {
  if(!blob)throw Error('download')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download=name
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
const jsonFile=obj=>new Blob([JSON.stringify(obj,null,2)+'\n'],{type:'application/json'})
const toPNG=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('download')),'image/png'))
$('save').onclick=()=>{
  try {
    const data={format:'PivotPatch project',version:1,name:sourceName,fps,current,selected,
      rowSize:groups[0].count,frames:frames.map(f=>({
        image:f.canvas.toDataURL('image/png'),origin:f.origin,x:f.x,y:f.y,state:f.state,hold:f.hold
      }))}
    const blob=jsonFile(data)
    if (blob.size>128*1024*1024)throw Error('size')
    download(blob,'sprites.pivot.json')
    dirty=false
  } catch { notice(tr('保存失败，请检查内存并重试。','Could not save. Check available memory and try again.')) }
}
$('rawDemo').onclick=async()=>{
  const c=surface(64*Moss.drift.length,64)
  Moss.drift.forEach((_,i)=>c.getContext('2d').putImageData(new ImageData(Moss.draw(i),64,64),64*i,0))
  download(await toPNG(c),'Moss.png')
}

// Read dimensions before allocating decoded pixels. APNG declares its
// animation before IDAT, even when the first frame is a still poster.
async function dimensions(blob) {
  const bytes=new Uint8Array(await blob.slice(0,32).arrayBuffer())
  const u=new DataView(bytes.buffer), tag=(i,n=4)=>String.fromCharCode(...bytes.subarray(i,i+n))
  if(bytes.length>=24&&u.getUint32(0)===0x89504e47&&u.getUint32(4)===0x0d0a1a0a&&tag(12)==='IHDR'){
    let pos=33
    for(let i=0;i<1024&&pos+8<=blob.size;i++){
      const head=new DataView(await blob.slice(pos,pos+8).arrayBuffer())
      if(head.getUint32(4)===0x6163544c) throw Error('animated')
      if(head.getUint32(4)===0x49444154)return [u.getUint32(16),u.getUint32(20)]
      pos+=12+head.getUint32(0)
    }
  }
  if(bytes.length>=30&&tag(0)==='RIFF'&&tag(8)==='WEBP'){
    if(tag(12)==='VP8X'){
      if(bytes[20]&2)throw Error('animated')
      const size=i=>u.getUint16(i,true)+(bytes[i+2]<<16)+1
      return [size(24),size(27)]
    }
    if(tag(12)==='VP8L'&&bytes[20]===47) {
      const bits=u.getUint32(21,true)
      return [(bits&16383)+1,((bits>>>14)&16383)+1]
    }
    if(tag(12)==='VP8 ')return [u.getUint16(26,true)&16383,u.getUint16(28,true)&16383]
  }
  throw Error('image')
}
async function decode(blob,budget) {
  const [w,h]=await dimensions(blob)
  Pivot.checkSize(w,h)
  budget.total+=w*h
  if(budget.total>Pivot.MAX_PIXELS)throw Error('size')
  const image=await createImageBitmap(blob)
  if(image.width!==w||image.height!==h){image.close();throw Error('image')}
  return image
}
async function readFrame(file,budget) {
  const bitmap=await decode(file,budget)
  try{return extract(bitmap)}finally{bitmap.close()}
}
function validPoint(p) {
  return p&&[p.x,p.y].every(v=>Number.isInteger(v)&&v>=-Pivot.MAX_SIDE&&v<=Pivot.MAX_SIDE*2)
}
async function project(file,token) {
  const data=JSON.parse(await file.text()),list=[]
  if(data?.format!=='PivotPatch project'||data.version!==1||typeof data.name!=='string'||
      !Array.isArray(data.frames)||!Number.isInteger(data.fps)||data.fps<1||data.fps>30)throw Error('project')
  const clips=Pivot.clips(data.frames.length,data.rowSize),budget={total:0}
  for (const item of data.frames) {
    if(token!==loadToken)return
    if (!validPoint(item)||!validPoint(item.origin)||typeof item.image!=='string'||
        !item.image.startsWith('data:image/png;base64,')||
        !['raw','blank','check','manual','automatic','tracked','reference'].includes(item.state))throw Error('project')
    const hold=Pivot.hold(item.hold)
    const bin=atob(item.image.slice(22))
    const bytes=new Uint8Array(bin.length)
    for(let i=0;i<bytes.length;i++)bytes[i]=bin.charCodeAt(i)
    const f=await readFrame(new Blob([bytes],{type:'image/png'}),budget)
    f.hold=hold
    f.origin={x:item.origin.x,y:item.origin.y}
    if(f.ink) Pivot.align(f,item,'xy',item.state==='blank'?'check':item.state)
    else {f.x=item.x;f.y=item.y}
    list.push(f)
  }
  return {name:data.name.slice(0,200),list,clips,speed:data.fps,selected:data.selected,current:data.current}
}
let staged=null,loadToken=0
function clearPending() {
  loadToken++
  staged?.sheet?.close()
  staged=null
  $('importNow').disabled=true;$('slicer').hidden=true
  $('fileInfo').textContent=''
  $('files').value=''
}
function openImport() {
  clearPending()
  if(!$('importer').open)$('importer').showModal()
}
$('open').onclick=openImport
$('importer').onclose=()=>{if(!$('importer').open)clearPending()}
$('browse').onclick=()=>$('files').click()
$('files').onchange=()=>chooseFiles([...$('files').files])
function errorText(err) {
  if(err.message==='size')return tr('最多 160 帧，单边 8192 px，像素总数 1677 万，文件合计 128 MiB。','Limit: 160 frames, 8,192 px per side, 16.7 MP total and 128 MiB of files.')
  if(err.message==='animated')return tr('动图请先拆成单帧再导入。','Split animated images into individual frames first.')
  if(err.message==='grid')return tr('每格宽高必须为正整数，请检查行列、间距和边距。','Each cell needs a whole number of pixels. Check rows, columns, gap and margin.')
  if(err.message==='blank')return tr('所有帧均透明。请选择有内容的图像。','Every frame is empty. Choose an image with visible pixels.')
  return tr('无法读取。请使用静态 PNG / WebP 或有效的 .pivot.json 文件。','Could not read this file. Use still PNG / WebP or a valid .pivot.json file.')
}
async function chooseFiles(files) {
  if(!files.length)return
  openImport()
  const token=loadToken,budget={total:0}
  $('fileInfo').textContent=tr('正在读取…','Reading…')
  try {
    if(files.length>Pivot.MAX_FRAMES||files.reduce((n,f)=>n+f.size,0)>128*1024*1024)throw Error('size')
    const order=new Intl.Collator('en',{numeric:true,sensitivity:'base'})
    files.sort((a,b)=>order.compare(a.name,b.name))
    const first=files[0],name=first.name.slice(0,200)
    let ready
    if(files.length===1&&/\.json$/i.test(name)) {
      ready=await project(first,token)
    } else if(files.length===1) {
      const sheet=await decode(first,budget)
      if(token!==loadToken){sheet.close();return}
      staged={name,sheet}
      for(const id of ['cols','rows','gap','margin'])$(id).value=$(id).defaultValue
      $('splitRows').checked=true
      $('slicer').hidden=false
      drawSlices()
      return
    } else {
      const list=[]
      for(const file of files) {
        if(token!==loadToken)return
        list.push(await readFrame(file,budget))
      }
      ready={name,list,clips:Pivot.clips(list.length,list.length)}
    }
    if(token!==loadToken)return
    if(!ready.list.some(f=>f.ink)) throw Error('blank')
    staged=ready
    $('fileInfo').textContent=ready.name+' · '+ready.list.length+tr(' 帧',' frames')
    $('importNow').disabled=false
  } catch(error) {
    if(token===loadToken) $('fileInfo').textContent=errorText(error)
  }
}
function drawSlices(){
  const {sheet,name}=staged, {width:w,height:h}=sheet
  const k=Math.min(900/w,390/h,8),c=$('slicePreview')
  c.width=Math.max(1,Math.round(k*w));c.height=Math.max(1,Math.round(k*h))
  const ctx=c.getContext('2d')
  ctx.imageSmoothingEnabled=k<1;ctx.drawImage(sheet,0,0,c.width,c.height)
  try {
    const boxes=Pivot.grid(w,h,...['cols','rows','gap','margin'].map(id=>$(id).valueAsNumber))
    ctx.strokeStyle='#82f7cd';ctx.lineWidth=1.5
    for(const b of boxes)ctx.strokeRect(b.x*k+.5,b.y*k+.5,b.width*k-1,b.height*k-1)
    $('fileInfo').textContent=name+' · '+w+' × '+h+' → '+boxes.length+tr(' 帧',' frames')+' · '+boxes[0].width+' × '+boxes[0].height+' px'
    $('importNow').disabled=false
    staged.boxes=boxes
  } catch(error) {
    $('fileInfo').textContent=errorText(error);$('importNow').disabled=true
  }
}
for(const id of ['cols','rows','gap','margin'])$(id).oninput=drawSlices
$('importNow').onclick=()=>{
  try {
    const {name,sheet,boxes,speed}=staged
    const list=sheet?boxes.map(b=>extract(sheet,b)):staged.list
    const clips=sheet?Pivot.clips(list.length,$('splitRows').checked?+$('cols').value:list.length):staged.clips
    const first=list.find(f=>f.ink)
    if(!first)throw Error('blank')
    if(dirty&&!confirm(tr('替换当前未保存的内容？','Replace unsaved changes?')))return
    if(!speed) {
      // Shift the shared baseline into view without removing any motion.
      const bottom=first.solid.bottom-first.height
      for(const f of list) f.y=f.origin.y=f.height+bottom
    }
    configure(name,list,clips,false,speed)
    if(Number.isInteger(staged.selected)&&staged.selected>=0&&staged.selected<=clips.length)selected=staged.selected
    const {start,count}=cycle(),i=staged.current
    current=Number.isInteger(i)&&i>=start&&i<start+count?i:start
    refresh()
    $('importer').close()
  } catch(error) {$('fileInfo').textContent=errorText(error)}
}
document.addEventListener('dragover',e=>{
  if(!e.dataTransfer.types.includes('Files'))return
  e.preventDefault()
  if(!document.querySelector('dialog[open]'))$('drop').hidden=false
})
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true})
document.addEventListener('drop',e=>{
  e.preventDefault();$('drop').hidden=true
  if(!document.querySelector('#guide[open],#exporter[open]'))chooseFiles([...e.dataTransfer.files])
})
let encoding=false
function updateAnimationButton() {
  $('animations').hidden=cycle().count<2
  $('apng').hidden=typeof CompressionStream==='undefined'
  $('clipLabel').textContent=(selected?cycle().name:tr('全部帧','All frames'))+' · '+fps+' FPS · '+loopTime()
  for(const id of ['gif','comparison','apng'])$(id).disabled=!atlasInfo||encoding
  for(const id of ['outCols','pad'])$(id).disabled=encoding
  $('encoding').hidden=!encoding
}
function comparisonGif(clip,rate,progress) {
  const list=frames.slice(clip.start,clip.start+clip.count)
  const w=360,h=272,ground=218,scene=composition(list,w,h,ground,0,43)
  const bg=forest(w,h,ground)
  const ctx=surface(2*w,h).getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingEnabled=false
  const labels=[tr('原始','Original'),tr('对齐后','Aligned')]
  const still=surface(w*2,h),c=still.getContext('2d')
  c.imageSmoothingEnabled=false
  c.font='bold 14px system-ui,sans-serif'
  for(let i=0;i<2;i++){
    const offset=i*w
    c.drawImage(bg,offset,0,w,h)
    c.fillStyle='#0b1627'
    c.fillRect(offset+10,10,Math.ceil(c.measureText(labels[i]).width)+33,26)
    c.fillStyle=i?'#82f1c3':'#ffc36b'
    c.fillRect(offset+19,20,6,6)
    c.fillStyle='#f3f7ff'
    c.fillText(labels[i],offset+32,28)
  }
  c.fillStyle='#354363'
  c.fillRect(w-1,0,2,h)
  return Gif.encode(w*2,h,list.length,rate,i=>{
    ctx.drawImage(still,0,0)
    const f=list[i]
    drawSprite(ctx,f,f.origin,scene)
    drawSprite(ctx,f,f,{...scene,x:scene.x+w})
    return ctx.getImageData(0,0,2*w,h).data
  },progress,list.map(f=>f.hold))
}
for(const format of ['apng','gif','comparison'])$(format).onclick=async()=>{
  const info=atlasInfo,clip=cycle()
  if(!info||encoding||clip.count<2)return
  encoding=true;updateAnimationButton()
  const message=tr('正在编码…','Encoding…')
  $('encoding').textContent=message
  const cancelled=()=>!$('exporter').open||info!==atlasInfo
  let lastYield=0
  const progress=async(n,total)=>{
    if(performance.now()-lastYield>40){
      $('encoding').textContent=message+' '+Math.round(n/total*100)+'%'
      await new Promise(resolve=>setTimeout(resolve,0))
      lastYield=performance.now()
      if(cancelled())throw Error('cancel')
    }
  }
  try{
    const c=$('atlas'),ctx=c.getContext('2d')
    let blob
    if(format==='comparison')blob=await comparisonGif(clip,info.fps,progress)
    else if(format==='gif'){
      const {width,height}=info.cell
      blob=await Gif.encode(width,height,clip.count,info.fps,i=>{
        const {x,y}=info.frames[clip.start+i]
        return ctx.getImageData(x,y,width,height).data
      },progress,info.frames.slice(clip.start,clip.start+clip.count).map(f=>f.hold))
    }else blob=await Pack.animation(ctx.getImageData(0,0,c.width,c.height),info,clip)
    const base=format==='comparison'?'before-after':'aligned'
    if(!cancelled())download(blob,base+(clip.name?'-'+clip.name:'')+(format==='apng'?'.png':'.gif'))
  }catch{
    if(!cancelled())$('geometry').textContent=tr('动图编码失败，请尝试更小的图集。','Could not encode animation. Try a smaller sheet.')
  }finally{
    encoding=false;updateAnimationButton()
  }
}
function renderAtlas() {
  const c=$('atlas')
  try {
    const cols=$('outCols').valueAsNumber,pad=$('pad').valueAsNumber
    if(cols>frames.length||!$('pad').validity.valid||!$('outCols').validity.valid)throw Error('columns')
    const layout=Pivot.layout(frames,cols,pad)
    c.width=layout.width*cols;c.height=layout.height*layout.rows
    const ctx=c.getContext('2d')
    ctx.imageSmoothingEnabled=false
    layout.cells.forEach(({x,y,dx,dy},i)=>{
      const f=frames[i]
      if(!f.ink)return
      const {left,top,right,bottom}=f.ink,w=right-left,h=bottom-top
      ctx.drawImage(f.canvas,left,top,w,h,x+dx+left,y+dy+top,w,h)
    })
    atlasInfo=Pack.manifest(layout,frames,groups,fps)
    $('geometry').textContent=c.width+' × '+c.height+' px · '+tr('每格 ','cell ')+layout.width+' × '+layout.height+
        ' · '+tr('支点 ','pivot ')+layout.pivot.x+', '+layout.pivot.y
  } catch(err) {
    c.width=c.height=1;atlasInfo=null
    $('geometry').textContent=err.message==='size'?tr('图集过大。请调整每行帧数或减少留白。','Atlas too large. Adjust columns or reduce padding.'):
      tr('每行 1 到 '+frames.length+' 帧，留白 0 到 32 px。','Use 1 to '+frames.length+' columns and 0 to 32 px of padding.')
  }
  c.hidden=!atlasInfo
  updateAnimationButton()
  for(const id of ['zip','png','json'])$(id).disabled=!atlasInfo
}
$('export').onclick=()=>{
  playback(false);setMode('')
  const n=frames.filter(review).length
  $('pending').hidden=!n
  $('pending').textContent=tr(n+' 帧仍需复核。可返回检查，或按当前位置导出。',n+' frames need review. Go back to check or export as shown.')
  $('exporter').showModal()
  renderAtlas()
}
for(const id of ['outCols','pad'])$(id).oninput=renderAtlas
for(const id of ['zip','png','json'])$(id).onclick=async()=>{
  const info=atlasInfo
  if(!info)return
  try{
    if(id==='json')return download(jsonFile(info),'sheet.json')
    const png=await toPNG($('atlas'))
    if(id==='png')return download(png,'sheet.png')
    download(Pack.bundle(new Uint8Array(await png.arrayBuffer()),info),'PivotPatch-godot.zip')
  }catch(err){$('geometry').textContent=tr('导出失败，请尝试较小的图集。','Export failed. Try a smaller sheet.')}
}
translate()
loadDemo(new URLSearchParams(location.search).get('example')==='timing')
