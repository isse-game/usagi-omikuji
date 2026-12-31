/* Local gallery manifest generation. No network, no image uploads. */
const GALLERY_RANK_NAMES=[['daikyo','大凶'],['kyo','凶'],['suekichi','末吉'],['kichi','吉'],['shokichi','小吉'],['chukichi','中吉'],['daikichi','大吉']];
function buildGalleryManifest(files){
 const rows=[],warnings=[],counts={},missing=[];
 const cmp=(a,b)=>a<b?-1:a>b?1:0;
 for(const [rankId,name] of GALLERY_RANK_NAMES){
  const slots=new Map(),automatic=[];
  for(const file of files){
   const parts=String(file.path||'').replace(/\\/g,'/').split('/');
   if(parts.length!==3||parts[0]!=='gallery'||parts[1]!==name)continue;
   const filename=parts[2], stem=filename.replace(/\.(png|jpe?g|webp)$/i,'');
   if(stem===filename)continue;
   const match=/^(\d{1,6})(?:[_ -](.+))?$/.exec(stem);
   const slot=match?Number(match[1]):0;
   const candidate={rankId,slot,title:slot?(match[2]||name+' '+String(slot).padStart(2,'0')):stem,img:parts.join('/'),stamp:Number(file.lastModified)||0,filename};
   if(slot>0){const list=slots.get(slot)||[];list.push(candidate);slots.set(slot,list);}
   else automatic.push(candidate);
  }
  automatic.sort((a,b)=>cmp(a.filename,b.filename));
  let next=1;
  for(const item of automatic){while(slots.has(next))next++;item.slot=next;slots.set(next,[item]);next++;}
  for(const [slot,list] of [...slots.entries()].sort((a,b)=>a[0]-b[0])){
   list.sort((a,b)=>b.stamp-a.stamp||cmp(a.filename,b.filename));
   if(list.length>1)warnings.push(name+' '+String(slot).padStart(2,'0')+'：同じ番号の画像が複数あるため、新しい画像を採用：'+list[0].filename);
   const {rankId,slot:slotNum,title,img}=list[0];rows.push({rankId,slot:slotNum,title,img});
  }
  if(!slots.size){missing.push(name);warnings.push(name+'：画像がありません。1枚以上入れてください。');}
  if(automatic.length>0&&slots.size>1)warnings.push(name+'：複数画像の取得記録を維持するには、各画像に01、02などの番号を付けてください。');
  counts[name]=slots.size;
 }
 return {rows,warnings,counts,missing};
}
function galleryManifestSource(rows){return 'const USAGI_GALLERY = '+JSON.stringify(rows)+';\n';}
if(typeof module!=='undefined')module.exports={GALLERY_RANK_NAMES,buildGalleryManifest,galleryManifestSource};
