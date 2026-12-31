/* Offline VOICEVOX WAV playback + subtitle and precomputed 3-state lip sync. */
const USAGI_VOICE_TIMING=Object.freeze({gapMs:2500,resultLeadMs:1000,completeFinalGapMs:3000,duplicateChance:0.15,viewCommentChance:0.20,idleMs:30000});
function voiceWait(ms,signal){
 if(signal.aborted)return Promise.resolve(false);
 if(ms<=0)return Promise.resolve(true);
 return new Promise(resolve=>{
  let timer;
  const finish=ok=>{clearTimeout(timer);signal.removeEventListener('abort',abort);resolve(ok);};
  const abort=()=>finish(false);
  signal.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>finish(true),ms);
 });
}
class UsagiVoicePlayer {
 constructor(rig,data,{audio=new Audio(),subtitle=null,onLine=()=>{},onStatus=()=>{},onFinish=()=>{},raf=(callback)=>window.requestAnimationFrame(callback),now=()=>performance.now()}={}){
  this.rig=rig;this.data=data;this.audio=audio;this.subtitle=subtitle;this.onLine=onLine;this.onStatus=onStatus;this.onFinish=onFinish;this.raf=raf;this.now=now;this.resolveAsset=(path)=>typeof USAGI_EMBEDDED_ASSETS!=='undefined'?USAGI_EMBEDDED_ASSETS[path]||path:path;
  this.session=null;this.line=null;this.blinkEnabled=true;this.lastBlink=null;this.blinkStart=null;this.nextBlink=this.now()+2300;this.loop=this.loop.bind(this);this.raf(this.loop);
 }
 setBlinkEnabled(on){this.blinkEnabled=!!on;this.blinkStart=null;this.nextBlink=this.now()+2300;this.lastBlink=null;this.rig.setBlink(null)}
 setVolume(n){this.audio.volume=Math.max(0,Math.min(1,Number(n)||0))}
 eventIds(key){let e=this.data.events[key];if(!e)throw Error('Unknown event: '+key);return e.mode==='random'?[e.ids[Math.floor(Math.random()*e.ids.length)]]:[...e.ids]}
 playEvent(key){return this.play(this.eventIds(key))}
 playLine(id){return this.play([String(id).padStart(3,'0')])}
 stop(){
  if(this.session){this.session.abort();this.session=null}
  this.audio.pause();this.line=null;this.rig.setTalking(0);if(this.subtitle)this.subtitle.textContent='';this.onStatus('停止');
 }
 async play(ids,{leadMs=0,gapMs=USAGI_VOICE_TIMING.gapMs,gapBefore={}}={}){
  if(!Array.isArray(ids)||!ids.length||ids.some(id=>!this.data.lines[id]))throw Error('Unknown voice ID');
  this.stop();const controller=new AbortController();this.session=controller;let completed=false;
  try{
   if(leadMs>0){this.onStatus('待機中');if(!await voiceWait(leadMs,controller.signal))return false;}
   for(let idx=0;idx<ids.length;idx++){
    if(controller.signal.aborted)return false;
    const line=this.data.lines[ids[idx]];
    if(idx>0){this.onStatus('待機中');if(!await voiceWait(gapBefore[line.id]??gapMs,controller.signal))return false;}
    await this.one(line,controller.signal);if(controller.signal.aborted)return false;
   }
   completed=true;return true;
  } catch(e){if(!controller.signal.aborted){this.onStatus('音声再生エラー：'+e.message);return false}return false}
  finally{if(this.session===controller){this.session=null;this.line=null;this.rig.setTalking(0);if(completed){this.onStatus('再生完了');this.onFinish(ids)}}}
 }
 one(line,signal){
  return new Promise((resolve,reject)=>{
   let done=false; const a=this.audio;
   const clean=()=>{a.removeEventListener('ended',end);a.removeEventListener('error',fail);signal.removeEventListener('abort',abort)}
   const finish=(err)=>{if(done)return;done=true;clean();if(this.line===line){this.rig.setTalking(0);this.line=null}err?reject(err):resolve()};
   const end=()=>finish(), fail=()=>finish(Error('WAVを開けません: '+line.file)), abort=()=>{a.pause();finish()};
   if(signal.aborted){resolve();return}
   a.addEventListener('ended',end);a.addEventListener('error',fail);signal.addEventListener('abort',abort,{once:true});
   this.line=line;this.rig.pose(line.pose);this.rig.expression(line.expression);this.rig.setTalking(0);
   if(this.subtitle)this.subtitle.textContent=line.subtitle;this.onLine(line);this.onStatus('再生中 '+line.id);
   a.src=this.resolveAsset(line.file);Promise.resolve(a.play()).catch(e=>finish(e));
  });
 }
 loop(t){
  // Use the actual WAV playback position, not elapsed wall time. Works during seeking, pausing and tab suspension.
  const a=this.audio;
  if(this.line&&!a.paused&&!a.ended&&!a.seeking){
   const i=Math.floor(a.currentTime*1000/this.data.stepMs);const frame=this.line.mouth[i]||'0';
   this.rig.setTalking(frame==='2'?0.75:frame==='1'?0.26:0);
  }else this.rig.setTalking(0);
  if(this.blinkEnabled){
   if(this.blinkStart===null&&t>=this.nextBlink)this.blinkStart=t;
   if(this.blinkStart!==null){let d=t-this.blinkStart,b=d<65?'half':d<155?'closed':d<225?'half':null;
    if(b!==this.lastBlink){this.rig.setBlink(b);this.lastBlink=b}
    if(d>=225){this.blinkStart=null;this.nextBlink=t+2500+Math.random()*1900}
   }
  }
  this.raf(this.loop);
 }
}
if(typeof window!=='undefined')window.UsagiVoicePlayer=UsagiVoicePlayer;
/* At most one special event replaces the second fortune line. */
function usagiMilestoneEvents({total=0,consecutiveDaikyo=0,newlyCompleted=false}={}){
 if(newlyCompleted)return ['complete'];
 if(consecutiveDaikyo===5)return ['daikyo5'];
 if(consecutiveDaikyo===3)return ['daikyo3'];
 if([10,50,100].includes(total))return ['draw'+total];
 return [];
}
function randomVoice(ids,random=Math.random){return ids[Math.min(ids.length-1,Math.max(0,Math.floor(random()*ids.length)))];}
function planResultVoices(outcome,data,random=Math.random){
 const rank=data.events[outcome.fortune.id].ids;
 const special=usagiMilestoneEvents(outcome)[0];
 if(special)return [rank[0],...data.events[special].ids];
 if(!outcome.isNew&&random()<USAGI_VOICE_TIMING.duplicateChance)return [rank[0],randomVoice(data.events.duplicate.ids,random)];
 return [...rank];
}
function planViewerVoices({isNew=false,almost=false}={},data,random=Math.random){
 const ids=[];
 if(isNew)ids.push(...data.events.new.ids);
 if(almost)ids.push(...data.events.almost.ids);
 else if(random()<USAGI_VOICE_TIMING.viewCommentChance)ids.push(...data.events.viewComment.ids);
 return ids;
}
if(typeof module!=='undefined')module.exports={UsagiVoicePlayer,voiceWait,USAGI_VOICE_TIMING,usagiMilestoneEvents,planResultVoices,planViewerVoices};
