'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const P=require('../src/pivot')
const Pack=require('../src/pack')
const Moss=require('../src/demo')
const demo=i=>P.frame(Moss.draw(i),64,64)
function colors(w,h,marks){
  const data=new Uint8ClampedArray(w*h*4)
  for(const [x,y,alpha=255] of marks)data.set([128,60,150,alpha],4*(x+y*w))
  return P.frame(data,w,h)
}

test('belt detail recovers all shifts while the lantern moves independently',()=>{
  const ref=demo(0)
  P.align(ref,{x:32,y:54},'xy','reference')
  const patch=P.template(ref,Moss.badge)
  let movingEdge=false
  for(const [i,[dx,dy]] of Moss.drift.entries()){
    const f=demo(i)
    const match=P.match(f,patch)
    assert.deepEqual(match,{x:32+dx,y:54+dy},'frame '+i)
    if(P.point(f,'bottom').x-P.point(ref,'bottom').x!==dx)movingEdge=true
  }
  assert.equal(movingEdge,true)
})
test('x-only tracking retains a jump, y-only tracking keeps the horizontal position',()=>{
  const f=demo(2),m=P.match(f,P.template(demo(0),Moss.badge))
  P.align(f,m,'x','tracked')
  assert.deepEqual([f.x,f.y],[36,64])
  P.align(f,{x:10,y:0},'y','manual')
  assert.deepEqual([f.x,f.y],[36,0])
  assert.deepEqual(f.origin,{x:32,y:64})
})
test('a transparent color payload is ignored and a flat patch cannot be used',()=>{
  const blank=colors(10,10,[[2,3,0],[4,5,0]])
  assert.equal(blank.ink,null)
  assert.equal(blank.state,'blank')
  assert.throws(()=>P.template(blank,{x:2,y:3,width:4,height:3}),/flat/)
  assert.throws(()=>P.template(demo(0),{x:63,y:0,width:2,height:2}),/patch/)
  assert.throws(()=>P.template(demo(0),{x:0,y:0,width:1,height:4}),/patch/)
  assert.throws(()=>P.layout([blank],1),/blank/)
})
test('repeated patterns, insufficient bounds and far-away details need review',()=>{
  const f=colors(8,6,[[0,0],[1,0],[1,1]])
  const patch=P.template(f,{x:0,y:0,width:2,height:2})
  assert.equal(P.match(colors(8,6,[[0,0],[1,0],[1,1],[5,3],[6,3],[6,4]]),patch),null)
  assert.equal(P.match(colors(2,1,[[0,0]]),patch),null)
  assert.equal(P.match(colors(200,6,[[1,0],[2,0],[2,1]]),patch),null)
  assert.equal(P.match(colors(8,6,[]),patch),null)
  assert.deepEqual(P.match(colors(8,6,[[6,4],[7,4],[7,5]]),patch),{x:10,y:10})
})
test('union keeps faint outliers, far pivots and every transparent slot',()=>{
  const a=colors(12,8,[[1,2,1],[5,4,180],[9,7]]), b=colors(4,3,[[0,0],[3,1]])
  assert.equal(a.ink.left,1)
  assert.equal(a.solid.left,5)
  assert.deepEqual(P.point(a,'center'),{x:7,y:6})
  P.align(a,{x:11,y:12},'xy','manual')
  P.align(b,{x:-3,y:-1},'xy','manual')
  const list=[a,colors(4,4,[]),b],l=P.layout(list,2,2)
  assert.deepEqual(l.pivot,{x:12,y:12})
  assert.deepEqual([l.width,l.height,l.rows],[21,17,2])
  assert.deepEqual(l.cells.map(({x,y})=>[x,y]),[[0,0],[21,0],[0,17]])
  for(let i=0;i<3;i++){
    assert.equal(l.cells[i].dx+list[i].x,l.pivot.x)
    assert.equal(l.cells[i].dy+list[i].y,l.pivot.y)
  }
})
test('columns, margin, gap and clips retain row-major order',()=>{
  assert.deepEqual(P.grid(13,9,2,2,1,1),[
    {x:1,y:1,width:5,height:3},{x:7,y:1,width:5,height:3},
    {x:1,y:5,width:5,height:3},{x:7,y:5,width:5,height:3}
  ])
  assert.deepEqual(P.clips(5,3),[{name:'row_01',start:0,count:3},{name:'row_02',start:3,count:2}])
  assert.throws(()=>P.grid(5,4,2,2),/grid/)
  assert.throws(()=>P.grid(2,2,1,1,0,-1),/grid/)
  assert.throws(()=>P.grid(200,1,200,1),/size/)
  assert.throws(()=>P.checkSize(5000,5000),/size/)
  assert.throws(()=>P.layout([demo(0)],1,33),/grid/)
  assert.throws(()=>P.layout([demo(0)],0),/grid/)
  assert.throws(()=>P.checkSize(8193,1),/size/)
  assert.throws(()=>P.clips(17,0),/grid/)
  assert.throws(()=>P.frame([],1,1),/image/)
})
test('Godot regions and pivot offsets match the exported metadata after repacking',()=>{
  const frames=[demo(0),demo(1),demo(2)]
  const meta=Pack.manifest(P.layout(frames,2,1),frames,P.clips(3,2),12)
  const files=Pack.godot(meta)
  assert.ok(files['preview.tscn'].includes(`offset = Vector2(${-meta.pivot.x}, ${-meta.pivot.y})`))
  assert.ok(files['preview.tscn'].includes('autoplay = "row_01"'))
  const tres=files['pivotpatch/frames.tres']
  assert.equal(tres.match(/"speed": 12.0/g).length,2)
  assert.equal(tres.match(/filter_clip = true/g).length,3)
  for(const {x,y,width,height} of meta.frames) {
    assert.ok(tres.includes(`Rect2(${x}, ${y}, ${width}, ${height})`))
  }
})
test('timing defaults to one and preserves clip indices and atlas cells in Godot',()=>{
  assert.equal(P.hold(),1)
  assert.equal(P.hold(30),30)
  for(const value of [0,null,1.25,-1,'3',31,NaN,Infinity])assert.throws(()=>P.hold(value),/project/)
  const frames=[demo(0),demo(1),demo(2)]
  const before=P.layout(frames,2,1)
  frames[1].hold=3
  frames[2].hold=30
  assert.deepEqual(P.layout(frames,2,1),before)
  const meta=Pack.manifest(before,frames,P.clips(3,2),12)
  assert.deepEqual(meta.frames.map(f=>f.hold),[1,3,30])
  assert.deepEqual(meta.animations.map(a=>a.count),[2,1])
  const tres=Pack.godot(meta)['pivotpatch/frames.tres']
  assert.deepEqual([...tres.matchAll(/"duration": (\d+)\.0, "texture": SubResource\("frame_(\d+)"\)/g)]
    .map(m=>[+m[1],+m[2]]),[[1,0],[3,1],[30,2]])
})
test('portable ZIP uses correct CRC, directory offsets and UTF-8 paths',async()=>{
  assert.equal(Pack.crc32(Buffer.from('123456789')),0xcbf43926)
  const b=Buffer.from(await Pack.zip({'甲/a.png':Uint8Array.of(0,2,5),'test':'demo'}).arrayBuffer())
  const end=b.length-22
  assert.equal(b.readUInt32LE(end),0x06054b50)
  let d=b.readUInt32LE(end+16)
  for(const name of ['甲/a.png','test']){
    assert.equal(b.readUInt32LE(d),0x02014b50)
    const l=b.readUInt32LE(d+42),n=b.readUInt16LE(d+28)
    assert.equal(b.readUInt32LE(l),0x04034b50)
    assert.equal(b.subarray(l+30,l+30+n).toString(),name)
    const data=b.subarray(l+30+n,l+30+n+b.readUInt32LE(l+18))
    assert.equal(Pack.crc32(data),b.readUInt32LE(d+16))
    d+=46+n
  }
  assert.equal(d,end)
})
