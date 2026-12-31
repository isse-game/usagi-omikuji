/* Offline-only state. Seven fortunes; variable number of independent pictures. */
const FORTUNES=[
 {id:'daikyo',name:'大凶',weight:35,color:'#616680',desc:'今年はのんびり過ごそう。'},
 {id:'kyo',name:'凶',weight:25,color:'#526f8c',desc:'焦らず、ひと休みしてから進もう。'},
 {id:'suekichi',name:'末吉',weight:17,color:'#598477',desc:'小さな幸せを大切に。'},
 {id:'kichi',name:'吉',weight:11,color:'#b27352',desc:'穏やかな一年になりそう。'},
 {id:'shokichi',name:'小吉',weight:7,color:'#b54767',desc:'ちょっといいことがあるかも。'},
 {id:'chukichi',name:'中吉',weight:4,color:'#9b4b9a',desc:'思いがけない幸運が訪れそう。'},
 {id:'daikichi',name:'大吉',weight:1,color:'#ae7018',desc:'素敵な一年になりますように。'}
];
const slotText=n=>String(n).padStart(2,'0');
const DEFAULT_TITLES={daikyo:'遊園地のお仕事',kyo:'桜茶屋のおもてなし',suekichi:'おうちでひと休み',kichi:'突然の雨宿り',shokichi:'おやすみ前のひととき',chukichi:'ひまわり畑の思い出',daikichi:'夏の海辺'};
function pictureTitle(f,e){const title=typeof e.title==='string'?e.title.trim():'';const fallback=e.slot===1?DEFAULT_TITLES[f.id]:f.name+'の思い出';return !title||/^\d+$/.test(title)||title===f.name+' '+slotText(e.slot)?fallback:title.replace(/^\d+[_ -]+/,'').slice(0,120);}
function createCatalog(raw=[]){
 const result=[];
 for(const f of FORTUNES){
  const seen=new Set(), entries=[];
  for(const e of Array.isArray(raw)?raw:[]){
   if(!e||e.rankId!==f.id||!Number.isSafeInteger(e.slot)||e.slot<1||e.slot>999999||seen.has(e.slot))continue;
   const pre='gallery/'+f.name+'/';
   const path=typeof e.img==='string'&&e.img.startsWith(pre)&&!e.img.slice(pre.length).includes('/')&&/\.(png|jpe?g|webp)$/i.test(e.img)?e.img:null;
   const number=slotText(e.slot);
   entries.push({id:f.id+'/'+number,rankId:f.id,slot:e.slot,number,name:f.name,title:pictureTitle(f,e),img:path,weight:f.weight,color:f.color,portrait:['kichi','daikichi'].includes(f.id)});
   seen.add(e.slot);
  }
  if(!entries.length)entries.push({id:f.id+'/01',rankId:f.id,slot:1,number:'01',name:f.name,title:DEFAULT_TITLES[f.id],img:null,weight:f.weight,color:f.color,portrait:['kichi','daikichi'].includes(f.id)});
  result.push(...entries.sort((a,b)=>a.slot-b.slot));
 }
 return result;
}
const GALLERY_ITEMS=createCatalog(typeof USAGI_GALLERY!=='undefined'?USAGI_GALLERY:[]);
const freshState=()=>({version:2,counts:Object.fromEntries(FORTUNES.map(f=>[f.id,0])),imageCounts:{},consecutiveDaikyo:0,introSeen:false,volume:0.85,bgmVolume:0.30,seVolume:0.58,subtitles:true,newVoicePending:[],almostVoicePending:null,afterCompleteVoicePlayed:false});
const totalDraws=s=>FORTUNES.reduce((a,f)=>a+s.counts[f.id],0);
const pictureCount=(s,item)=>s.imageCounts[item.id]||0;
const unlockedCount=(s,catalog=GALLERY_ITEMS)=>catalog.filter(item=>pictureCount(s,item)>0).length;
function validateState(s){
 if(!s||![1,2].includes(s.version)||typeof s.counts!=='object'||!s.counts)throw Error('セーブ形式が違います。');
 const n=freshState();
 for(const f of FORTUNES){let v=s.counts[f.id];if(!Number.isSafeInteger(v)||v<0||v>1e9)throw Error('取得数が不正です。');n.counts[f.id]=v;
  // The v1 save had one picture per rank. Carry that picture over to slot 01.
  if(s.version===1&&v)n.imageCounts[f.id+'/01']=v;
 }
 if(s.version===2){
  if(!s.imageCounts||typeof s.imageCounts!=='object'||Array.isArray(s.imageCounts))throw Error('画像の取得記録が不正です。');
  for(const [key,value] of Object.entries(s.imageCounts)){
   const match=/^(daikyo|kyo|suekichi|kichi|shokichi|chukichi|daikichi)\/(\d{2,6})$/.exec(key);
   if(!match||Number(match[2])<1||slotText(Number(match[2]))!==match[2]||!Number.isSafeInteger(value)||value<0||value>1e9)throw Error('画像の取得記録が不正です。');
   if(value)n.imageCounts[key]=value;
  }
 }
 n.introSeen=s.introSeen===true;n.consecutiveDaikyo=Number.isSafeInteger(s.consecutiveDaikyo)?Math.max(0,Math.min(n.counts.daikyo,s.consecutiveDaikyo)):0;
 n.volume=typeof s.volume==='number'&&Number.isFinite(s.volume)?Math.min(1,Math.max(0,s.volume)):0.85;n.bgmVolume=typeof s.bgmVolume==='number'&&Number.isFinite(s.bgmVolume)?Math.min(1,Math.max(0,s.bgmVolume)):0.30;n.seVolume=typeof s.seVolume==='number'&&Number.isFinite(s.seVolume)?Math.min(1,Math.max(0,s.seVolume)):0.58;n.subtitles=s.subtitles!==false;
 // Added fields are optional so existing v1/v2 saves keep their original counts.
 n.newVoicePending=Array.isArray(s.newVoicePending)?[...new Set(s.newVoicePending.filter(id=>typeof id==='string'&&Object.hasOwn(n.imageCounts,id)&&n.imageCounts[id]>0))]:[];
 n.almostVoicePending=typeof s.almostVoicePending==='string'&&Object.hasOwn(n.imageCounts,s.almostVoicePending)&&n.imageCounts[s.almostVoicePending]>0?s.almostVoicePending:null;
 n.afterCompleteVoicePlayed=s.afterCompleteVoicePlayed===true;
 return n;
}
function chooseFortune(random=Math.random){let v=random()*100;for(const f of FORTUNES){v-=f.weight;if(v<0)return f;}return FORTUNES.at(-1);}
function chooseIllustration(f,random=Math.random,catalog=GALLERY_ITEMS){
 const pool=catalog.filter(item=>item.rankId===f.id);if(!pool.length)throw Error('抽選対象がありません。');
 return pool[Math.min(pool.length-1,Math.floor(Math.max(0,random())*pool.length))];
}
function recordDraw(s,f,item,catalog=GALLERY_ITEMS){
 if(!item||item.rankId!==f.id||!catalog.some(x=>x.id===item.id))throw Error('抽選画像が不正です。');
 const before=unlockedCount(s,catalog),wasComplete=before===catalog.length,isNew=pictureCount(s,item)===0;
 s.counts[f.id]++;s.imageCounts[item.id]=pictureCount(s,item)+1;
 s.consecutiveDaikyo=f.id==='daikyo'?s.consecutiveDaikyo+1:0;
 const after=unlockedCount(s,catalog),newlyCompleted=!wasComplete&&after===catalog.length,newlySixExceptDaikichi=before<catalog.length-1&&after===catalog.length-1;
 if(!Array.isArray(s.newVoicePending))s.newVoicePending=[];
 if(isNew&&!s.newVoicePending.includes(item.id))s.newVoicePending.push(item.id);
 if(newlySixExceptDaikichi)s.almostVoicePending=item.id;
 if(newlyCompleted){s.almostVoicePending=null;s.afterCompleteVoicePlayed=false;}
 return {fortune:f,illustration:item,isNew,total:totalDraws(s),consecutiveDaikyo:s.consecutiveDaikyo,newlyCompleted,wasComplete,newlySixExceptDaikichi};
}
if(typeof module!=='undefined')module.exports={FORTUNES,createCatalog,freshState,totalDraws,pictureCount,unlockedCount,validateState,chooseFortune,chooseIllustration,recordDraw};
