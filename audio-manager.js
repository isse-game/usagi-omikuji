/* Locally bundled sound; no remote stream or network required. */
class ShrineAudio {
 constructor(resolve){
  this.resolve=resolve;this.bgm=new Audio(resolve('audio/bgm.mp3'));this.bgm.loop=true;this.bgm.preload='auto';
  this.bgmVolume=.30;this.seVolume=.58;this.active=new Set();this.clips={};this.started=false;
  for(const n of ['click','shake','slide','bell','swirl','sparkle','grand']){
   const a=new Audio(resolve('audio/se/'+n+'.wav'));a.preload='auto';this.clips[n]=a;
  }
 }
 setVolumes(bgm,se){this.bgmVolume=Math.max(0,Math.min(1,bgm));this.seVolume=Math.max(0,Math.min(1,se));this.bgm.volume=this.bgmVolume;for(const a of this.active)a.volume=this.seVolume*(a._gain??1);}
 async start(){try{await this.bgm.play();this.started=true;return true;}catch(_){return false;}}
 play(name,gain=1){if(this.seVolume<=0||!this.clips[name])return;const a=this.clips[name].cloneNode(true);a._gain=gain;a.volume=Math.min(1,this.seVolume*gain);this.active.add(a);
  const cleanup=()=>this.active.delete(a);a.addEventListener('ended',cleanup,{once:true});a.addEventListener('error',cleanup,{once:true});
  try{Promise.resolve(a.play()).catch(cleanup)}catch(_){cleanup()}
 }
 stopEffects(){for(const a of this.active){a.pause();a.currentTime=0;}this.active.clear();}
}
