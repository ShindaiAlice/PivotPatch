'use strict'

// Moss, an original woodland courier. Each cel is drawn on a 64px grid.
// The paths below are deliberately integer raster operations.
const Moss = (() => {
  const drift=[[0,0],[-4,-2],[4,2],[-2,3],[5,-3],[-4,1],[0,-3],[3,-2]]
  const badge={x:27,y:39,width:10,height:9}
  const palette={
    k:'161f34', b:'25334b', d:'32496a', z:'456184',
    s:'155456', t:'217671', m:'32ad8b', g:'76dc9f', l:'c2f2aa',
    r:'893850', o:'d75838', a:'ff8a45', y:'ffd276', w:'ffedb9', f:'fff9e7',
    u:'653e3d', v:'ac6651', c:'d79561', e:'ebc485', i:'acf9f6'
  }
  const colors=Object.fromEntries(Object.entries(palette).map(([key,hex])=>
    [key,[...hex.match(/../g).map(c=>parseInt(c,16)),255]]))
  function draw(n, shifted=true) {
    const body=new Uint8ClampedArray(64*64*4)
    const [sx,sy]=shifted?drift[n]:[0,0]
    let ox=0, oy=0
    const p=(x,y,c,w=1,h=1)=>{
      x+=ox+sx; y+=oy+sy
      for (let row=y; row<y+h; row++) for (let col=x; col<x+w; col++) {
        if (col<0 || row<0 || row>=64 || col>=64) throw Error('cel outside bounds')
        body.set(colors[c],4*(row*64+col))
      }
    }
    const line=(x,y,toX,toY,c,size=1)=>{
      const count=Math.max(1,Math.abs(toX-x),Math.abs(toY-y))
      for (let i=0;i<=count;i++) p(Math.round(x+(toX-x)*i/count),Math.round(y+(toY-y)*i/count),c,size,size)
    }
    const poly=(c,...points)=>{
      const verts=[]
      for (let i=0;i<points.length;i+=2) verts.push([points[i],points[i+1]])
      const ys=verts.map(v=>v[1])
      for (let y=Math.min(...ys); y<=Math.max(...ys); y++) {
        const cuts=[]
        for (let i=0;i<verts.length;i++) {
          const [x1,y1]=verts[i], [x2,y2]=verts[(i+1)%verts.length]
          if ((y1>y)!==(y2>y)) cuts.push(x1+(x2-x1)*(y-y1)/(y2-y1))
        }
        cuts.sort((a,b)=>a-b)
        for (let i=0;i<cuts.length;i+=2) p(Math.round(cuts[i]),y,c,Math.round(cuts[i+1])-Math.round(cuts[i])+1)
      }
      for (let i=0;i<verts.length;i++) line(...verts[i],...verts[(i+1)%verts.length],c)
    }
    const bob=[0,-1,-1,0,1,1,0,0][n]
    const breeze=[0,2,3,2,0,-1,-2,-1][n]
    const tail=[7,6,6,8,10,12,9,8][n]
    // Boots and leather satchel.
    p(23,45,'k',17,6); p(22,50,'k',8,4); p(34,50,'k',9,4)
    p(23,50,'v',6,2); p(35,50,'v',6,2); p(25,50,'e',4); p(37,50,'e',4)
    p(26,49,'d',3); p(35,49,'d',3); p(41,51,'e')
    p(16,34,'k',11,12); p(15,36,'k',7,8); p(17,35,'u',8,9)
    p(16,37,'v',5,5); p(17,36,'c',5); p(18,37,'u',2,6); p(18,39,'y',2,2)
    poly('k',23,31,39,30,43,46,36,49,29,49,19,47)
    poly('s',24,32,38,32,41,45,35,47,22,46)
    poly('t',26,35,37,33,39,45,32,47,24,45)
    p(23,44,'m',3,2); p(38,41,'m',2,4)
    line(25,35,36,46,'k',3); line(25,35,36,46,'v',2)
    p(28,41,'k',9,4); p(29,42,'u',7,2); p(31,41,'y',4,4); p(32,42,'u',2,2); p(33,41,'w')
    poly('k',23,35,28,37,27,42,25,45,20,43,20,39)
    p(22,38,'m',4,3); p(21,40,'t',4,2); p(22,42,'c',3,2)
    p(38,38,'k',9,5); p(39,39,'g',6,2); p(43,39,'w',3,2)
    // An articulated lantern handle swings about the hand.
    const sway=[0,1,2,2,1,0,-1,-1][n]
    line(45,39,49+sway,37,'k',2); line(49+sway,37,51+sway,41,'k')
    line(48+sway,37,46+sway,41,'k')
    ox=sway;oy=bob
    p(45,40,'k',9,10); p(46,39,'k',7);p(46,50,'k',7)
    p(46,41,'v',7,1);p(46,43,'a',7,5);p(47,43,'y',5,5)
    p(48,44,'w',3,3);p(49,43,'f',1,4);p(47,49,'y',5);p(48,40,'y',3)
    ox=0;oy=0
    // Scarf streams away from the buckle, changing the alpha bounds.
    poly('k',24,33,16,32-breeze,tail,28-breeze,tail+1,33-breeze,tail,36-breeze,14,37-breeze,21,39,25,37)
    poly('o',23,34,16,33-breeze,tail+1,30-breeze,tail+3,33-breeze,tail+2,35-breeze,16,36-breeze,21,38)
    line(tail+2,31-breeze,16,34-breeze,'a');p(tail+4,33-breeze,'y',2,1)
    // Cat-eared hood and a sprout. The face moves independently.
    oy=bob
    poly('k',17,22,15,11,16,7,19,7,26,12,34,12,41,6,44,6,46,10,45,20,48,24,47,31,43,35,23,36,16,31,14,26)
    poly('s',18,22,16,11,17,8,19,8,26,14,35,13,42,7,44,8,45,11,44,20,46,25,45,31,39,34,24,34,17,30,16,25)
    poly('m',18,18,17,9,20,10,25,15,33,14,42,8,44,10,44,20,46,24,44,29,27,31,17,27)
    poly('k',18,11,23,15,18,18); poly('t',19,13,22,15,19,16)
    poly('k',38,14,43,9,42,17);poly('g',40,14,42,11,42,15)
    poly('g',18,22,24,15,33,13,42,17,43,20,34,17,26,17,21,23)
    line(26,15,32,14,'l');p(23,17,'l',3);p(19,23,'g',2,3)
    poly('k',23,23,27,19,39,18,45,21,46,27,45,31,41,34,29,34,23,30)
    poly('w',24,24,28,20,39,19,44,22,45,27,44,30,40,33,29,33,24,29)
    poly('e',24,24,28,20,39,19,43,21,36,22,33,24,31,22,25,26)
    p(25,27,'e',2,3); p(27,30,'a',3);p(42,29,'a',2)
    if (n===5) {p(29,27,'k',4);p(40,26,'k',4)}
    else {
      p(29,25,'k',4,5);p(40,24,'k',3,5)
      p(30,25,'f',2,2);p(41,24,'f',1,2);p(31,29,'z');p(41,28,'z')
    }
    p(35,29,'u',2); p(36,30,'u');p(33,31,'v',3);p(37,31,'v',2)
    p(20,25,'k',4,5);p(21,26,'y',2,3);p(22,26,'w')
    line(29,13,30+breeze,8,'s',2)
    poly('s',30+breeze,9,32+breeze,4,37+breeze,3,36+breeze,7,33+breeze,9)
    line(32+breeze,7,36+breeze,4,'g');p(34+breeze,5,'l',2)
    poly('s',30+breeze,9,25+breeze,9,22+breeze,5,27+breeze,5)
    line(24+breeze,6,28+breeze,8,'g')
    oy=0
    poly('k',21,32,29,34,41,34,41,38,34,39,23,37,20,35)
    poly('o',22,33,29,35,40,35,39,37,34,38,24,36)
    line(27,35,35,36,'a');p(37,35,'y',3)
    return body
  }
  return {draw,drift,badge}
})()
if (typeof module !== 'undefined') module.exports=Moss
