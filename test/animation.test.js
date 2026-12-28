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
test('APNG encodes the selected clip’s holds as exact fractions with no duplicate pixels',async()=>{
  const info={frames:[{x:0,y:0,hold:4},{x:1,y:0,hold:3},{x:2,y:0,hold:30}],cell:{width:1,height:1},fps:24}
  const blob=await animation({width:3,data:new Uint8Array(12)},info,{start:1,count:2})
  const file=Buffer.from(await blob.arrayBuffer()),durations=[]
  for(let i=8;i<file.length;i+=12+file.readUInt32BE(i)){
    if(file.subarray(i+4,i+8).toString()==='fcTL')durations.push([file.readUInt16BE(i+28),file.readUInt16BE(i+30)])
  }
  assert.deepEqual(durations,[[3,24],[30,24]])
})
