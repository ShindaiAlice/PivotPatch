'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {encode}=require('../src/gif')

// A small reader for just the global-palette, full-frame format we write.
function decode(file) {
  assert.equal(file.toString('ascii',0,6),'GIF89a')
  const w=file.readUInt16LE(6),h=file.readUInt16LE(8),table=file.subarray(13,781)
  assert.equal(file.toString('ascii',784,795),'NETSCAPE2.0')
  assert.deepEqual([...file.subarray(795,800)],[3,1,0,0,0])
  const frames=[]
  let cursor=800,clears=0
  while(file[cursor]!==59){
    assert.deepEqual([...file.subarray(cursor,cursor+4)],[33,249,4,9])
    const delay=file.readUInt16LE(cursor+4)
    assert.equal(file[cursor+8],44)
    assert.equal(file.readUInt16LE(cursor+13),w)
    assert.equal(file.readUInt16LE(cursor+15),h)
    assert.equal(file[cursor+18],8)
    cursor+=19
    const chunks=[]
    while(file[cursor]){
      const n=file[cursor++]
      chunks.push(file.subarray(cursor,cursor+n))
      cursor+=n
    }
    cursor++
    const input=Buffer.concat(chunks),pixels=[]
    let bit=0,size=9,dict,last
    for(;;){
      assert.ok(bit+size<=input.length*8)
      let code=0
      for(let i=0;i<size;i++,bit++)code|=((input[bit>>3]>>(bit%8))&1)<<i
      if(code===257)break
      if(code===256){
        dict=Array.from({length:258},(_,i)=>[i])
        size=9;last=null;clears++
        continue
      }
      assert.ok(code<=dict.length)
      const current=dict[code]||last.concat(last[0])
      pixels.push(...current)
      if(last){
        dict.push(last.concat(current[0]))
        if(dict.length===(1<<size)&&size<12)size++
      }
      last=current
    }
    assert.equal(pixels.length,w*h)
    frames.push({delay,pixels,rgba:pixels.flatMap(i=>i?[...table.subarray(3*i,3*i+3),255]:[0,0,0,0])})
  }
  assert.equal(cursor,file.length-1)
  return {frames,clears}
}
async function make(...args){
  const blob=await encode(...args)
  assert.equal(blob.type,'image/gif')
  return decode(Buffer.from(await blob.arrayBuffer()))
}
test('GIF separates opaque black, near colors and transparency and keeps a one-second loop',async()=>{
  const data=[0,0,0,255, 1,2,3,127, 4,3,2,128, 4,3,3,255]
  const {frames}=await make(4,1,24,24,()=>data)
  assert.equal(frames.length,24)
  assert.equal(frames.reduce((n,f)=>n+f.delay,0),100)
  for(const f of frames)assert.deepEqual(f.rgba,[0,0,0,255,0,0,0,0,4,3,2,255,4,3,3,255])
})
test('long mixed streams cross code widths, clear the table and reproduce every pixel',async()=>{
  const pixels=new Uint8Array(450*150*4)
  let seed=123
  for(let i=0;i<pixels.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    pixels[i]=(seed>>>16)%255
    pixels[i+3]=255
  }
  const {frames,clears}=await make(450,150,1,8,()=>pixels)
  assert.ok(clears>3)
  assert.deepEqual(Uint8Array.from(frames[0].rgba),pixels)
})
test('a shared reduced palette keeps the same colors across a clip',async()=>{
  const data=Array.from({length:4096},(_,i)=>[(i&15)*17,(i>>4&15)*17,(i>>8)*17,255])
  const {frames}=await make(64,64,2,8,i=>(i?data.slice().reverse():data).flat())
  assert.equal(frames[0].pixels.includes(0),false)
  assert.equal(new Set(frames[0].pixels).size,255)
  assert.deepEqual(frames[0].pixels,frames[1].pixels.reverse())
})
test('holds use rounded loop boundaries and both bytes of long GIF delays',async()=>{
  const pixel=()=>[7,8,9,255]
  const result=await make(1,1,4,8,pixel,undefined,[3,1,2,2])
  assert.deepEqual(result.frames.map(f=>f.delay),[38,12,25,25])
  const slow=await make(1,1,2,1,pixel,undefined,[30,1])
  assert.deepEqual(slow.frames.map(f=>f.delay),[3000,100])
  for(const holds of [[0,1],[31,1],[1.5,2],['2',1],[1],[,1]])
    await assert.rejects(encode(1,1,2,8,pixel,undefined,holds),/timing/)
})
test('blank frames remain empty and invalid inputs fail before export',async()=>{
  const {frames}=await make(1,1,2,10,()=>[0,0,0,0])
  assert.deepEqual(frames.map(f=>f.pixels),[[0],[0]])
  await assert.rejects(encode(1,1,1,20,()=>[0]),/frame/)
  await assert.rejects(encode(720,272,161,20,()=>[]),/size/)
  await assert.rejects(encode(2,3,2,0,()=>[]),/size/)
  await assert.rejects(encode(2,3,2,8,()=>[],async()=>{throw Error('aborted')}),/aborted/)
})
