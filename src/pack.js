'use strict'

// No compression is needed for the PNG. Using ZIP's STORE mode also
// keeps downloads available in browsers without CompressionStream.
const Pack = (() => {
  const bytes = str => new TextEncoder().encode(str)
  const table=Uint32Array.from({length:256},(_,i)=>{
    for (let j=0;j<8;j++) i=(i>>>1)^((i&1)?0xedb88320:0)
    return i
  })
  function crc32(data) {
    let c=0xffffffff
    for (const v of data) c=(c>>>8)^table[(c^v)&255]
    return (c^0xffffffff)>>>0
  }
  function zip(files) {
    const contents=[],directory=[]
    let offset=0, size=0
    for (const [key,value] of Object.entries(files)) {
      const data=typeof value==='string'?bytes(value):value, name=bytes(key)
      const checksum=crc32(data), local=new Uint8Array(30), entry=new Uint8Array(46)
      const h=new DataView(local.buffer), d=new DataView(entry.buffer)
      h.setUint32(0,0x04034b50,true)
      h.setUint16(4,20,true); h.setUint16(6,0x800,true)
      h.setUint16(12,33,true) // 1980-01-01
      h.setUint32(14,checksum,true)
      h.setUint32(18,data.length,true); h.setUint32(22,data.length,true)
      h.setUint16(26,name.length,true)
      d.setUint32(0,0x02014b50,true); d.setUint16(4,20,true)
      entry.set(local.subarray(4),6)
      d.setUint32(42,offset,true)
      contents.push(local,name,data)
      directory.push(entry,name)
      offset+=local.length+name.length+data.length
      size+=entry.length+name.length
    }
    const end=new Uint8Array(22), e=new DataView(end.buffer)
    e.setUint32(0,0x06054b50,true)
    e.setUint16(8,directory.length/2,true); e.setUint16(10,directory.length/2,true)
    e.setUint32(12,size,true);e.setUint32(16,offset,true)
    return new Blob([...contents,...directory,end],{type:'application/zip'})
  }
  function manifest(layout,frames,groups,fps) {
    const {width,height,columns,rows,pivot,cells}=layout
    return {
      format:'PivotPatch',version:1,image:'sheet.png',fps,columns,rows,
      cell:{width,height},pivot,animations:groups,
      frames:cells.map(({x,y,dx,dy},i)=>({
        x,y,width,height,hold:frames[i].hold??1,drawOffset:{x:dx,y:dy},
        sourceSize:{width:frames[i].width,height:frames[i].height}
      }))
    }
  }
  function godot(info) {
    const {cell,pivot,fps,animations,frames}=info
    const resource=[
      `[gd_resource type="SpriteFrames" load_steps=${frames.length+2} format=3]`,
      '[ext_resource type="Texture2D" path="res://pivotpatch/sheet.png" id="1_sheet"]'
    ]
    for (const [i,f] of frames.entries()) {
      resource.push(`[sub_resource type="AtlasTexture" id="frame_${i}"]
atlas = ExtResource("1_sheet")
region = Rect2(${f.x}, ${f.y}, ${cell.width}, ${cell.height})
filter_clip = true`)
    }
    const groups=animations.map(clip=>{
      const list=Array.from({length:clip.count},(_,j)=>
        `{"duration": ${frames[clip.start+j].hold??1}.0, "texture": SubResource("frame_${clip.start+j}")}`)
      return `{
"frames": [${list.join(',\n')}],
"loop": true,
"name": &"${clip.name}",
"speed": ${fps}.0
}`
    })
    resource.push(`[resource]\nanimations = [${groups.join(',\n')}]\n`)
    const scale=Math.min(8,640/cell.width,400/cell.height)
    const zoom=scale>=1?Math.floor(scale):scale
    const x=Math.round(400+(pivot.x-cell.width/2)*zoom)
    const y=Math.round(240+(pivot.y-cell.height/2)*zoom)
    const scene=`[gd_scene load_steps=2 format=3]

[ext_resource type="SpriteFrames" path="res://pivotpatch/frames.tres" id="1_frames"]

[node name="PivotPatch" type="AnimatedSprite2D"]
texture_filter = 1
position = Vector2(${x}, ${y})
scale = Vector2(${zoom}, ${zoom})
sprite_frames = ExtResource("1_frames")
animation = &"${animations[0].name}"
autoplay = "${animations[0].name}"
centered = false
offset = Vector2(${-pivot.x}, ${-pivot.y})
`
    const config=`config_version=5

[application]
config/name="PivotPatch Preview"
run/main_scene="res://preview.tscn"
config/features=PackedStringArray("4.3", "GL Compatibility")

[display]
window/size/viewport_width=800
window/size/viewport_height=480
window/stretch/mode="canvas_items"

[rendering]
renderer/rendering_method="gl_compatibility"
textures/default_filters/use_nearest_mipmap_filter=false
environment/defaults/default_clear_color=Color(0.075, 0.105, 0.16, 1)
`
    return {'project.godot':config,'preview.tscn':scene,'pivotpatch/frames.tres':resource.join('\n\n')}
  }
  function bundle(png,info) {
    return zip({
      'pivotpatch/sheet.png':png,
      'pivotpatch/sheet.json':JSON.stringify(info,null,2)+'\n',
      ...godot(info),
      'README.txt':`PivotPatch • Godot 4

Unzip first. Import project.godot and open preview.tscn.
The scene autoplays the first animation. Choose others in AnimatedSprite2D.
Each frame lasts hold / fps seconds as recorded in sheet.json.
For an existing project, copy the pivotpatch folder to res://pivotpatch.
Assign frames.tres to an AnimatedSprite2D. Turn Centered off and set
Offset to (${-info.pivot.x}, ${-info.pivot.y}). Use Nearest texture filtering for pixel art.
Keep the folder path, or move it in the Godot editor after importing.

解压后在 Godot 4 中导入 project.godot，打开 preview.tscn 查看第一段动画。
每帧停留的秒数等于 sheet.json 中的 hold 除以 fps。
在已有项目中，可把 pivotpatch 文件夹放在项目根目录，将 frames.tres 拖到
AnimatedSprite2D 的 Sprite Frames。关闭 Centered，把 Offset 设为
(${-info.pivot.x}, ${-info.pivot.y})。像素图建议使用 Nearest 纹理过滤。
若要更改文件夹位置，导入后在 Godot 编辑器中移动。
`
    })
  }
  // Full-frame replacement keeps a transparent pixel from inheriting
  // the previous pose. PNG chunk integers are big-endian, unlike ZIP.
  function u32(value) {
    const b=new Uint8Array(4)
    new DataView(b.buffer).setUint32(0,value)
    return b
  }
  function chunk(kind,...parts) {
    const data=new Uint8Array(4+parts.reduce((n,b)=>n+b.length,0))
    data.set(bytes(kind))
    let i=4
    for(const part of parts){data.set(part,i);i+=part.length}
    return [u32(i-4),data,u32(crc32(data))]
  }
  async function animation(atlas,info,clip) {
    const {width:w,height:h}=info.cell,{start,count}=clip
    const pieces=[
      Uint8Array.of(137,80,78,71,13,10,26,10),
      ...chunk('IHDR',u32(w),u32(h),Uint8Array.of(8,6,0,0,0)),
      ...chunk('acTL',u32(count),u32(0))
    ]
    let sequence=0
    for(let i=0;i<count;i++) {
      const {x,y,hold=1}=info.frames[start+i],scanlines=new Uint8Array((4*w+1)*h)
      for(let row=0;row<h;row++){
        const k=4*((y+row)*atlas.width+x)
        scanlines.set(atlas.data.subarray(k,k+4*w),1+row*(4*w+1))
      }
      const zlib=new Blob([scanlines]).stream().pipeThrough(new CompressionStream('deflate'))
      const data=new Uint8Array(await new Response(zlib).arrayBuffer())
      pieces.push(...chunk('fcTL',u32(sequence++),u32(w),u32(h),u32(0),u32(0),Uint8Array.of(0,hold,0,info.fps,0,0)))
      pieces.push(...(i===0?chunk('IDAT',data):chunk('fdAT',u32(sequence++),data)))
    }
    return new Blob([...pieces,...chunk('IEND')],{type:'image/png'})
  }
  return {crc32, zip, manifest, godot, bundle, animation}
})()
if (typeof module !== 'undefined') module.exports=Pack
