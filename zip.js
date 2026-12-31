function zip(files){
 let enc=new TextEncoder(),local=[],central=[],offset=0,size=0
 for(let [file,data] of files){
 let n=enc.encode(file),crc=-1
 for(let v of data){crc^=v;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 let h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);h[4]=20;h[12]=33;v.setUint32(14,~crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);h[26]=n.length;h.set(n,30)
 let ch=new Uint8Array(46+n.length),w=new DataView(ch.buffer);w.setUint32(0,0x02014b50,true);ch[4]=20;ch.set(h.slice(4,30),6);w.setUint32(42,offset,true);ch.set(n,46)
 local.push(h,data);central.push(ch);offset+=h.length+data.length;size+=ch.length
 }
 let end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);end[8]=end[10]=files.length;v.setUint32(12,size,true);v.setUint32(16,offset,true)
 return new Blob([...local,...central,end],{type:'application/zip'})
}
