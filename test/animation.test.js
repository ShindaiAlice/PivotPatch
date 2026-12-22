const {test}=require('node:test')
const assert=require('node:assert/strict')
const {inflateSync}=require('node:zlib')
const {animation,crc32}=require('../src/pack')
test('animated PNG starts at the chosen clip, preserves alpha and replaces full frames',async()=>{
  const pixels=Uint8Array.of(12,4,78,255, 8,7,6,90, 30,10,20,255, 0,0,0,0)
  const info={frames:[{x:0,y:0},{x:1,y:0},{x:1,y:1}],cell:{width:1,height:1},fps:12}
  const blob=await animation({width:2,data:pixels},info,{start:1,count:2})
  const file=Buffer.from(await blob.arrayBuffer())
  const names=[],data=[]
  for(let i=8;i<file.length;){
    const n=file.readUInt32BE(i),key=file.subarray(i+4,i+8).toString()
    assert.equal(file.readUInt32BE(i+8+n),crc32(file.subarray(i+4,i+8+n)))
    names.push(key)
    const bytes=file.subarray(i+8,i+8+n)
    if(key==='acTL')assert.equal(bytes.readUInt32BE(0),2)
    if(key==='fcTL')assert.deepEqual([...bytes.subarray(20)],[0,1,0,12,0,0])
    if(key==='IDAT'||key==='fdAT')data.push([...inflateSync(bytes.subarray(key==='IDAT'?0:4))])
    i+=n+12
  }
  assert.deepEqual(names,['IHDR','acTL','fcTL','IDAT','fcTL','fdAT','IEND'])
  assert.deepEqual(data,[[0,8,7,6,90],[0,0,0,0,0]])
})
