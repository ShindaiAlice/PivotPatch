'use strict'

// GIF89a, one global palette per clip. Read each frame twice so peak memory
// depends on frame size, not the length of an exported comparison.
const Gif = (() => {
  const bin=(r,g,b)=>((r>>3)<<10)|((g>>3)<<5)|(b>>3)
  const key=(r,g,b)=>(r<<16)|(g<<8)|b

  function histogram() {
    // Preserve pixel-art colors exactly while there are at most 255.
    const exact=new Map(), counts=new Uint32Array(32768)
    const sums=[0,1,2].map(()=>new Float64Array(32768))
    const colors=[]
    function add(data) {
      for(let i=0;i<data.length;i+=4){
        if(data[i+3]<128)continue
        const r=data[i],g=data[i+1],b=data[i+2], index=bin(r,g,b)
        if(exact.size<256)exact.set(key(r,g,b),0)
        if(!counts[index]++)colors.push(index)
        sums[0][index]+=r;sums[1][index]+=g;sums[2][index]+=b
      }
    }
    function box(ids) {
      const lo=[32,32,32],hi=[0,0,0],shifts=[10,5,0]
      let total=0
      for(const index of ids){
        total+=counts[index]
        for(let c=0;c<3;c++){
          const value=(index>>shifts[c])&31
          if(value<lo[c])lo[c]=value
          if(value>hi[c])hi[c]=value
        }
      }
      const ranges=hi.map((v,j)=>v-lo[j]),range=Math.max(...ranges)
      return {ids,total,shift:shifts[ranges.indexOf(range)],priority:range*Math.sqrt(total)}
    }
    function finish() {
      // Index zero stays transparent, even when the artwork contains black.
      const table=new Uint8Array(768)
      if(exact.size<=255){
        let i=1
        for(const color of exact.keys()){
          table.set([color>>16,color>>8,color],3*i)
          exact.set(color,i++)
        }
        return {table,index:(r,g,b)=>exact.get(key(r,g,b))}
      }
      const groups=[box(colors)],lookup=new Uint8Array(counts.length)
      while(groups.length<255){
        let best=0
        for(let i=1;i<groups.length;i++)if(groups[i].priority>groups[best].priority)best=i
        const {ids,shift,total,priority}=groups[best]
        if(!priority)break
        ids.sort((a,b)=>((a>>shift)&31)-((b>>shift)&31))
        let mass=0,cut=0
        while(cut<ids.length-1 && mass<total/2)mass+=counts[ids[cut++]]
        groups[best]=box(ids.slice(0,cut))
        groups.push(box(ids.slice(cut)))
      }
      groups.forEach(({ids,total},i)=>{
        for(const id of ids)lookup[id]=i+1
        for(let c=0;c<3;c++)table[3*i+3+c]=Math.round(ids.reduce((v,id)=>v+sums[c][id],0)/total)
      })
      return {table,index:(r,g,b)=>lookup[bin(r,g,b)]}
    }
    return {add,finish}
  }

  // The decoder creates a dictionary entry one code after the encoder.
  // Grow the bit width *after* emitting the last code at the old width.
  function lzw(pixels) {
    let width=9,next=258,bits=0,buffer=0,length=0
    const dict=new Map(),out=new Uint8Array(Math.ceil(pixels.length*1.6)+16)
    function emit(code) {
      buffer|=code<<bits
      bits+=width
      while(bits>=8){out[length++]=buffer&255;buffer>>>=8;bits-=8}
      if(width<12 && next===(1<<width))width++
    }
    emit(256)
    let prefix=pixels[0]
    for(let i=1;i<pixels.length;i++){
      const k=prefix*256+pixels[i],value=dict.get(k)
      if(value!==undefined){prefix=value;continue}
      emit(prefix)
      if(next<4096)dict.set(k,next++)
      else{emit(256);dict.clear();width=9;next=258}
      prefix=pixels[i]
    }
    emit(prefix);emit(257)
    if(bits)out[length++]=buffer
    return out.subarray(0,length)
  }

  const bytes=(...values)=>Uint8Array.from(values)
  async function encode(w,h,count,fps,read,progress=()=>{},holds) {
    if(![w,h,count,fps].every(Number.isSafeInteger)||Math.min(w,h,count,fps)<1||
        w>8192||h>8192||count>160||w*h*count>32000000||fps>30)throw Error('size')
    const ticks=holds===undefined?Array(count).fill(1):Array.from(holds)
    if(ticks.length!==count||!ticks.every(n=>Number.isInteger(n)&&n>=1&&n<=30))throw Error('timing')
    const colors=histogram(),length=w*h,indices=new Uint8Array(length)
    const frame=i=>{
      const pixels=read(i)
      if(!pixels||pixels.length!==4*length)throw Error('frame')
      return pixels
    }
    for(let i=0;i<count;i++){
      await progress(i,2*count)
      colors.add(frame(i))
    }
    const {table,index}=colors.finish()
    const parts=['GIF89a',bytes(w,w>>8,h,h>>8,247,0,0),table,
      bytes(33,255,11),'NETSCAPE2.0',bytes(3,1,0,0,0)]
    let elapsed=0
    for(let i=0;i<count;i++){
      await progress(count+i,2*count)
      const data=frame(i)
      for(let p=0,j=0;p<length;p++,j+=4){
        indices[p]=data[j+3]<128?0:index(data[j],data[j+1],data[j+2])
      }
      // Rounded boundaries avoid accumulating error for rates like 8 and 24.
      const delay=Math.round((elapsed+ticks[i])*100/fps)-Math.round(elapsed*100/fps)
      elapsed+=ticks[i]
      parts.push(bytes(33,249,4,9,delay,delay>>8,0,0,44,0,0,0,0,w,w>>8,h,h>>8,0,8))
      const dataBlock=lzw(indices)
      const packed=new Uint8Array(dataBlock.length+Math.ceil(dataBlock.length/255)+1)
      for(let j=0,k=0;j<dataBlock.length;j+=255){
        const block=dataBlock.subarray(j,j+255)
        packed[k++]=block.length
        packed.set(block,k);k+=block.length
      }
      parts.push(packed)
    }
    parts.push(bytes(59))
    return new Blob(parts,{type:'image/gif'})
  }
  return {encode}
})()
if(typeof module!=='undefined')module.exports=Gif
