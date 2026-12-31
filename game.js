'use strict';
const $=id=>document.getElementById(id);
const asset=p=>typeof USAGI_EMBEDDED_ASSETS!=='undefined'&&USAGI_EMBEDDED_ASSETS[p]?USAGI_EMBEDDED_ASSETS[p]:p.split('/').map(encodeURIComponent).join('/');
const setBg=(el,p)=>el.style.backgroundImage='url("'+asset(p)+'")';
const storeKey='usagi-omikuji-shrine-v2';
let titleSeen=false,titleTimer=null,drawControl=null,revealTimer=null,idleVoiceTimer=null,idleVoiceSpoken=false;
let saveOK=true,s=freshState(),current=null,busy=false,screen='title',galleryReturn='main',viewerReturn='gallery',settingsReturn='title',speechToken=0,viewerFortune=null,galleryFilter='all',galleryPage=0;
try{const old=localStorage.getItem(storeKey)||localStorage.getItem('usagi-omikuji-shrine-v1');if(old)s=validateState(JSON.parse(old));}catch(e){saveOK=false;}
function updateStats(){const t=totalDraws(s),c=unlockedCount(s);$('total').textContent=t;$('collected').textContent=c;$('galleryCount').textContent=c+'/'+GALLERY_ITEMS.length;$('collectTotal').textContent=GALLERY_ITEMS.length;$('titleTotal').textContent=GALLERY_ITEMS.length;}
function save(){try{localStorage.setItem(storeKey,JSON.stringify(s));saveOK=true;}catch(e){saveOK=false;}
 $('saveStatus').textContent=saveOK?'抽選記録はブラウザ内に自動保存されます。':'この環境では自動保存できません。セーブを書き出してください。';$('saveStatus').classList.toggle('saveWarning',!saveOK);updateStats();}
for(const el of document.querySelectorAll('[data-asset]'))el.src=asset(el.dataset.asset);
setBg($('scenery'),'assets/shrine.png');setBg($('cardArt'),'assets/card.png');
const sound=new ShrineAudio(asset);
const rig=new UsagiSprite($('character'),USAGI_CONFIG);rig.expression('normal');
const player=new UsagiVoicePlayer(rig,USAGI_VOICES,{subtitle:$('subtitle'),onLine:()=>{$('voiceStatus').textContent='音声再生中';$('skipVoice').disabled=false;},onStatus:(v)=>{$('voiceStatus').textContent=v.startsWith('音声再生エラー')?'音声を再生できませんでした':v==='再生完了'?'':' ';if(v==='停止'||v==='再生完了'||v.startsWith('音声再生エラー'))$('skipVoice').disabled=true;else if(v==='待機中')$('skipVoice').disabled=false;},onFinish:()=>{$('skipVoice').disabled=true;}});
function applySettings(){player.setVolume(s.volume);sound.setVolumes(s.bgmVolume,s.seVolume);$('bgmVolume').value=Math.round(s.bgmVolume*100);$('bgmVolumeText').textContent=Math.round(s.bgmVolume*100)+'%';$('seVolume').value=Math.round(s.seVolume*100);$('seVolumeText').textContent=Math.round(s.seVolume*100)+'%';$('volume').value=Math.round(s.volume*100);$('volumeText').textContent=Math.round(s.volume*100)+'%';$('subToggle').checked=s.subtitles;$('subtitle').style.visibility=s.subtitles?'visible':'hidden';}
applySettings();updateStats();save();
for(let i=0;i<8;i++){let petal=document.createElement('span');petal.className='petal';petal.style.left=(15+i*11)+'%';petal.style.animationDelay=(-i*1.3)+'s';petal.style.animationDuration=(11+i%3*2)+'s';$('game').append(petal);}
function stopVoice(){speechToken++;player.stop();$('skipVoice').disabled=true;}
function speakIds(ids,options={}){
 if(!ids.length)return Promise.resolve(true);
 const token=++speechToken;
 return player.play(ids,options).then(ok=>{if(token===speechToken){$('skipVoice').disabled=true;if(ok)$('voiceStatus').textContent='';}return ok;});
}
function speak(keys,options={}){
 let ids=[];for(const k of keys)ids.push(...player.eventIds(k).filter(id=>k!=='intro'||GALLERY_ITEMS.length===7||id!=='004'));
 return speakIds(ids,options);
}
function clearIdleVoice(){clearTimeout(idleVoiceTimer);idleVoiceTimer=null;}
function armIdleVoice(){
 clearIdleVoice();
 if(screen!=='main'||busy||idleVoiceSpoken)return;
 idleVoiceTimer=setTimeout(()=>{
  if(screen!=='main'||busy||idleVoiceSpoken)return;
  if(player.session){armIdleVoice();return;}
  idleVoiceSpoken=true;speak(['ready']);
 },USAGI_VOICE_TIMING.idleMs);
}
function maybeAfterComplete(){
 if(unlockedCount(s)!==GALLERY_ITEMS.length||s.afterCompleteVoicePlayed)return false;
 s.afterCompleteVoicePlayed=true;save();speak(['afterComplete']);return true;
}
function sayStatic(text){$('subtitle').textContent=text;}
function show(which){clearIdleVoice();if(which!=='result'&&!busy)clearDrawEffects();$('fullArtModal').hidden=true;screen=which;for(const name of ['title','result','gallery','image','settings'])$(name+'Modal').hidden=name!==which;const isMain=which==='main';$('drawBtn').disabled=!isMain||busy;$('galleryBtn').disabled=busy;$('settingsBtn').disabled=busy;$('homeBtn').disabled=busy||which==='title';if(which==='title'||which==='settings')$('caption').hidden=true;else $('caption').hidden=false;if(which==='title')titleEntrance();}
function main({allowFarewell=true}={}){
 current=null;show('main');rig.pose('A');rig.expression('normal');
 sayStatic('おみくじを引いてみる？');idleVoiceSpoken=false;
 if(allowFarewell)maybeAfterComplete();
 armIdleVoice();
}
function start(){
 if(busy)return;finishTitle();startBgm();stopVoice();main({allowFarewell:false});
 if(!s.introSeen){s.introSeen=true;save();speak(['intro']);}
 else if(!maybeAfterComplete())speak(['ready']);
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function reduced(){return typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;}
// Start with the background; the cutout, logo and controls enter in sequence.
function finishTitle(){
 titleSeen=true;clearTimeout(titleTimer);$('titleModal').classList.add('title-started','title-done');
 $('titleMenu').inert=false;$('titleSkip').hidden=true;
}
function titleEntrance(){
 const root=$('titleModal');if(titleSeen||reduced()){finishTitle();return;}
 root.classList.remove('title-started','title-done');$('titleMenu').inert=true;$('titleSkip').hidden=false;
 clearTimeout(titleTimer);void root.offsetWidth;
 setTimeout(()=>{if(screen==='title'&&!titleSeen){root.classList.add('title-started');}},55);
 titleTimer=setTimeout(finishTitle,5100);
}
async function startBgm(){if(sound.started)return;const ok=await sound.start();$('titleSound').hidden=ok;}
for(let i=0;i<13;i++){
 const el=document.createElement('i');el.style.left=((i*19+8)%100)+'%';el.style.animationDelay=(-i*1.21)+'s';el.style.animationDuration=(8+i%5*1.1)+'s';$('titlePetals').append(el);
}
$('titleSkip').onclick=()=>{finishTitle();startBgm();};
$('titleSound').onclick=startBgm;
document.addEventListener('pointerdown',()=>{if(!sound.started)startBgm();if(screen==='main'&&!busy)armIdleVoice();},{passive:true});
document.addEventListener('keydown',()=>{if(!sound.started)startBgm();if(screen==='main'&&!busy)armIdleVoice();});
document.addEventListener('click',e=>{const b=e.target.closest?.('button');if(b&&!b.disabled&&b.id!=='drawSkip')sound.play('click',.43);},true);
const rankFX=[
 {color:'#a9acbd',flash:'#b6bac655',count:8,rings:0},
 {color:'#74b6ed',flash:'#88baf455',count:12,rings:1},
 {color:'#a7dbb1',flash:'#b8eabd66',count:15,rings:1},
 {color:'#ffc16d',flash:'#ffd28a77',count:20,rings:1},
 {color:'#f7a9cf',flash:'#ffc3dd88',count:26,rings:2,petals:true},
 {color:'#d8adff',flash:'#caa4ff88',count:35,rings:2,petals:true},
 {color:'#ffe29b',flash:'#ffe3a1aa',count:56,rings:3,petals:true,gold:true}
];
function clearDrawEffects(){
 clearTimeout(revealTimer);const root=$('drawEffects');root.replaceChildren();root.hidden=true;root.classList.remove('revealing');
 $('drawAtmosphere').hidden=true;$('drawAtmosphere').classList.remove('active');$('flash').hidden=true;
}
function particleBurst(fx,x,y,pre=false){
 if(reduced())return;
 const root=$('drawEffects');root.hidden=false;root.style.setProperty('--fortuneGlow',fx.color);
 const count=pre?10:fx.count;
 for(let i=0;i<count;i++){
  const p=document.createElement('i'),angle=(i/count)*Math.PI*2;
  const dist=(pre?4:12)+(i%7)*(pre ? .7 : 2);
  p.className='particle'+(!pre&&fx.petals&&i%3===0?' sakura':'');
  p.style.setProperty('--x',x+'%');p.style.setProperty('--y',y+'%');
  p.style.setProperty('--dx',(Math.cos(angle)*dist)+'cqw');p.style.setProperty('--dy',(Math.sin(angle)*dist*.9)+'cqh');
  p.style.setProperty('--size',(3+(i%4)*2.2)+'px');p.style.setProperty('--dur',(pre?1.25:1.4+i%4*.22)+'s');
  p.style.setProperty('--delay',(i%5*.085)+'s');p.style.setProperty('--rot',(i%2?240:-180)+'deg');root.append(p);
 }
 if(!pre){
  for(let i=0;i<fx.rings;i++){const ring=document.createElement('i');ring.className='ring';ring.style.setProperty('--delay',(i*.17)+'s');root.append(ring);}
  if(fx.gold){const glow=document.createElement('i');glow.className='goldPillar';root.append(glow);}
 }
}
function newDrawControl(){
 let resolveSkip;const promise=new Promise(resolve=>{resolveSkip=resolve;});
 return {skipped:false,promise,skip(){if(this.skipped)return;this.skipped=true;resolveSkip(false);}};
}
async function drawDelay(ms,control){
 if(control.skipped)return false;
 let timeout;const timer=new Promise(resolve=>{timeout=setTimeout(()=>resolve(true),reduced()?30:ms);});
 const ok=await Promise.race([timer,control.promise]);clearTimeout(timeout);return ok&&!control.skipped;
}
async function animateDraw(f,control){
 const box=$('boxstage'),paper=$('zoomPaper'),flash=$('flash'),game=$('game');
 const fx=rankFX[FORTUNES.indexOf(f)],b=box.getBoundingClientRect(),g=game.getBoundingClientRect();
 const x=(b.left-g.left+b.width*(655/1312))/g.width*100;
 const y=(b.top-g.top+b.height*(464.5/1600))/g.height*100;
 const h=b.height*(325/1600)/g.height*100;
 paper.style.setProperty('--paper-x',x+'%');paper.style.setProperty('--paper-y',y+'%');paper.style.setProperty('--paper-h',h+'%');
 box.className='boxstage shake';sound.play('shake',.8);particleBurst({color:'#ffe2a5'},x,y,true);
 if(!await drawDelay(1300,control))return;
 box.className='boxstage rise';sound.play('slide',.9);
 if(!await drawDelay(1500,control))return;
 sound.play('bell',.58);$('drawAtmosphere').hidden=false;void $('drawAtmosphere').offsetWidth;$('drawAtmosphere').classList.add('active');
 if(fx.gold){particleBurst({color:fx.color},x,y,true);}
 if(!await drawDelay(700,control))return;
 box.classList.add('hideSlip');paper.hidden=false;paper.classList.add('fly');sound.play('swirl',.77);
 if(!await drawDelay(1300,control))return;
 flash.style.setProperty('--flashColor',fx.flash);flash.hidden=false;
 $('drawEffects').replaceChildren();particleBurst(fx,55,41);$('drawEffects').classList.add('revealing');
 sound.play(fx.gold?'grand':FORTUNES.indexOf(f)>=3?'sparkle':'bell',fx.gold ? .95 : .72);
 if(!await drawDelay(700,control))return;
}
function skipDraw(){if(!busy||!drawControl)return;drawControl.skip();sound.stopEffects();stopVoice();clearDrawEffects();}
$('drawSkip').onclick=skipDraw;
async function draw(){
 if(busy||!['main','result','image'].includes(screen))return;
 stopVoice();sound.stopEffects();clearDrawEffects();show('main');busy=true;show('main');$('game').classList.add('busy');$('drawSkip').hidden=false;
 const control=newDrawControl();drawControl=control;
 const result=chooseFortune(),illustration=chooseIllustration(result),outcome=recordDraw(s,result,illustration);save();
 const speech=speak(['drawing']);
 try{await animateDraw(result,control);if(!control.skipped)await Promise.race([speech,control.promise]);}
 catch(e){$('fatal').hidden=false;$('fatal').textContent='演出エラー：'+e.message;}
 finally{
  busy=false;drawControl=null;$('drawSkip').hidden=true;$('game').classList.remove('busy');
  $('boxstage').className='boxstage';$('zoomPaper').hidden=true;$('zoomPaper').classList.remove('fly');
  $('drawAtmosphere').hidden=true;$('drawAtmosphere').classList.remove('active');$('flash').hidden=true;
 }
 current=outcome;showResult(outcome);
 if(control.skipped){clearDrawEffects();sound.play('bell',.48);}
 else{revealTimer=setTimeout(clearDrawEffects,1700);}
 const ids=planResultVoices(outcome,USAGI_VOICES);
 speakIds(ids,{leadMs:USAGI_VOICE_TIMING.resultLeadMs,gapBefore:{'038':USAGI_VOICE_TIMING.completeFinalGapMs}});
}
function showResult(outcome){
 const f=outcome.fortune,item=outcome.illustration;const rank=$('rankText');
 $('cardArt').dataset.rank=f.id;rank.textContent=f.name;rank.dataset.level=FORTUNES.indexOf(f);rank.style.setProperty('--rank',f.color);rank.style.animation='none';void rank.offsetWidth;rank.style.animation='';
 $('newTag').textContent=outcome.newlyCompleted?'全'+GALLERY_ITEMS.length+'枚コンプリート！':outcome.isNew?'初獲得！':'獲得済み';
 $('resultTitle').textContent=item.title;$('resultDesc').textContent=f.desc;
 $('resultRate').textContent='運勢の出現率 '+f.weight+'%　画像の取得 '+pictureCount(s,item)+' 回';show('result');
}
function showPlaceholder(el,item){
 const box=document.createElement('div');box.className='placeholderArt'+(item.portrait?' portraitSlot':'');
 const title=document.createElement('strong');title.textContent=item.name;
 const msg=document.createElement('small');msg.textContent='画像を読み込めません。galleryフォルダを確認してください。';
 box.append(title,msg);
 if(item.portrait){const size=document.createElement('small');size.textContent='1024 × 1536';box.append(size);}
 el.replaceChildren(box);
}
function fillArt(el,item){
 el.dataset.format=item.portrait?'portrait':'natural';
 if(!item.img){showPlaceholder(el,item);return;}
 const im=document.createElement('img');im.dataset.galleryImage='true';im.alt=item.title;im.draggable=false;
 im.onerror=()=>showPlaceholder(el,item);im.src=asset(item.img);el.replaceChildren(im);
}
function openGallery(){
 if(busy)return;galleryReturn=screen==='title'?'title':'main';stopVoice();
 galleryFilter='all';galleryPage=0;$('rankFilter').value='all';renderGallery();show('gallery');speak(['gallery']);
}
function galleryPageSize(){return typeof matchMedia==='function'&&matchMedia('(max-width:660px) and (orientation:portrait)').matches?8:16;}
function filteredItems(){return galleryFilter==='all'?GALLERY_ITEMS:GALLERY_ITEMS.filter(item=>item.rankId===galleryFilter);}
function renderGallery(){
 updateStats();const root=$('galleryGrid');root.replaceChildren();
 const filtered=filteredItems(),size=galleryPageSize(),pages=Math.max(1,Math.ceil(filtered.length/size));
 root.dataset.singleRow=String(galleryFilter==='all'&&filtered.length===7);$('galleryPaging').hidden=pages===1;
 galleryPage=Math.max(0,Math.min(galleryPage,pages-1));$('pageLabel').textContent=(galleryPage+1)+' / '+pages;
 $('galleryPrev').disabled=galleryPage===0;$('galleryNext').disabled=galleryPage>=pages-1;
 $('galleryFilterStats').textContent=filtered.filter(item=>pictureCount(s,item)>0).length+' / '+filtered.length+' 枚';
 for(const item of filtered.slice(galleryPage*size,(galleryPage+1)*size)){
  const count=pictureCount(s,item);const tile=document.createElement('button');tile.className='tile';
  const art=document.createElement('div');art.className='art';if(count)fillArt(art,item);else{art.classList.add('lockedArt');art.textContent='？';}
  const rank=document.createElement('strong');rank.textContent=item.name;rank.style.color=item.color;
  const info=document.createElement('small');info.textContent=count?count+' 回':'未解放';
  const note=document.createElement('small');note.textContent=item.img?'':'仮枠';
  tile.append(art,rank,info,note);tile.setAttribute('aria-label',item.name+' '+info.textContent);
  tile.onclick=()=>{if(pictureCount(s,item))openViewer(item,'gallery');else speak(['locked']);};root.append(tile);
 }
}
function openViewer(item,from){
 viewerFortune=item;viewerReturn=from;fillArt($('viewerArt'),item);
 $('viewerRank').textContent=item.name;$('viewerTitle').textContent=item.title;
 $('viewerCount').textContent='取得回数：'+pictureCount(s,item)+' 回';$('viewerDraw').hidden=from!=='result';
 stopVoice();show('image');sayStatic(item.title);
 const isNew=s.newVoicePending.includes(item.id);
 const almost=s.almostVoicePending===item.id&&unlockedCount(s)===GALLERY_ITEMS.length-1;
 if(isNew)s.newVoicePending=s.newVoicePending.filter(id=>id!==item.id);
 if(s.almostVoicePending===item.id)s.almostVoicePending=null;
 if(isNew||almost)save();
 const ids=planViewerVoices({isNew,almost},USAGI_VOICES);
 if(ids.length)speakIds(ids);
}
function zoomViewer(){if(screen!=='image'||!viewerFortune)return;fillArt($('fullArt'),viewerFortune);$('fullArtTitle').textContent=viewerFortune.name+'　'+viewerFortune.title;$('fullArtModal').hidden=false;}
function closeZoom(){$('fullArtModal').hidden=true;$('fullArt').replaceChildren();}
function closeViewer(){stopVoice();closeZoom();if(viewerReturn==='result'&&current){showResult(current);}else{renderGallery();show('gallery');}}
function closeGallery(){stopVoice();if(galleryReturn==='title')show('title');else main();}
function finishResult(){stopVoice();main();}
function openSettings(){if(busy)return;settingsReturn=screen;stopVoice();show('settings');}
function closeSettings(){if(settingsReturn==='result'&&current)showResult(current);else if(settingsReturn==='gallery'){renderGallery();show('gallery');}else if(settingsReturn==='image')show('image');else if(settingsReturn==='title')show('title');else main();}
$('titleSettings').onclick=$('settingsBtn').onclick=openSettings;
$('closeSettings').onclick=closeSettings;
$('startBtn').onclick=start;
$('galleryBtn').onclick=$('titleGallery').onclick=openGallery;
$('closeGallery').onclick=closeGallery;
$('drawBtn').onclick=$('againBtn').onclick=$('viewerDraw').onclick=draw;
$('viewReward').onclick=()=>{if(current)openViewer(current.illustration,'result');};
$('rankFilter').onchange=()=>{galleryFilter=$('rankFilter').value;galleryPage=0;renderGallery();};
$('galleryPrev').onclick=()=>{galleryPage--;renderGallery();};
$('galleryNext').onclick=()=>{galleryPage++;renderGallery();};
window.addEventListener('resize',()=>{if(screen==='gallery')renderGallery();});
$('finishResult').onclick=finishResult;
$('viewerClose').onclick=closeViewer;
$('viewerZoom').onclick=$('viewerArt').onclick=zoomViewer;
$('closeFullArt').onclick=$('fullArt').onclick=closeZoom;
$('skipVoice').onclick=()=>{stopVoice();sayStatic('');};
$('homeBtn').onclick=()=>{if(busy)return;stopVoice();current=null;show('title');};
$('volume').oninput=()=>{s.volume=Number($('volume').value)/100;applySettings();save();};
$('bgmVolume').oninput=()=>{s.bgmVolume=Number($('bgmVolume').value)/100;applySettings();save();if(!sound.started)startBgm();};
$('seVolume').oninput=()=>{s.seVolume=Number($('seVolume').value)/100;applySettings();save();};
$('seVolume').onchange=()=>sound.play('click',.6);
$('subToggle').onchange=()=>{s.subtitles=$('subToggle').checked;applySettings();save();};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('game').requestFullscreen)await $('game').requestFullscreen();else $('saveStatus').textContent='このブラウザでは全画面表示に対応していません。';}catch(e){$('saveStatus').textContent='全画面表示に切り替えられませんでした。';}};
$('introBtn').onclick=()=>{stopVoice();s.introSeen=true;save();main({allowFarewell:false});speak(['intro']);};
$('exportSave').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(s,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='usagi_omikuji_save.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
$('importSave').onclick=()=>$('fileInput').click();
$('fileInput').onchange=async()=>{const file=$('fileInput').files[0];if(!file)return;try{const next=validateState(JSON.parse(await file.text()));if(confirm('現在の記録を読み込んだセーブで上書きしますか？')){s=next;save();applySettings();$('saveStatus').textContent='セーブを読み込みました。';settingsReturn='main';current=null;}}catch(e){$('saveStatus').textContent='読み込み失敗：'+e.message;}finally{$('fileInput').value='';}};
$('resetSave').onclick=()=>{if(!confirm('全ての抽選・収集記録を初期化しますか？'))return;s=freshState();save();applySettings();current=null;settingsReturn='title';$('saveStatus').textContent='記録を初期化しました。';};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&busy){skipDraw();return;}if(e.key==='Escape'&&screen==='title'){finishTitle();return;}if(e.key==='Escape'&&!busy){if(!$('fullArtModal').hidden){closeZoom();return;}if(screen==='settings')closeSettings();else if(screen==='image')closeViewer();else if(screen==='gallery')closeGallery();else if(screen==='result')finishResult();}});
window.addEventListener('unhandledrejection',e=>{const p=$('fatal');p.hidden=false;p.textContent='処理エラー：'+String(e.reason?.message||e.reason);});
show('title');$('skipVoice').disabled=true;startBgm();
