/* No external libraries; works from file://. One full-size base and aligned overlays. */
class UsagiSprite {
 constructor(container, config){this.container=container;this.config=config;this.currentPose='A';this.state={};this.images={};this.blink=null;this.talking=0;
 for(const group of ['body',...config.order]){let img=document.createElement('img');img.alt='';img.draggable=false;container.append(img);this.images[group]=img;if(group!=='body')this.state[group]='normal'}
 this.preloaded=[];for(const pose of Object.keys(config.poses)){for(const group of config.order){for(const name of Object.keys(config.parts[group])){const pic=new Image();pic.src=this.path(pose,group,name);this.preloaded.push(pic)}}const pic=new Image();pic.src=this.path(pose,'body');this.preloaded.push(pic)}
 this.render();}
 path(pose,group,name){const p='parts/'+pose+'/'+group+(group==='body'?'':'_'+name)+'.png';return typeof USAGI_EMBEDDED_ASSETS!=='undefined'?USAGI_EMBEDDED_ASSETS[p]||p:p}
 pose(pose){if(!this.config.poses[pose])return;this.currentPose=pose;this.render()}
 expression(key){const preset=this.config.presets[key];if(!preset)return;Object.assign(this.state,preset.parts);this.render()}
 set(group,value){if(!this.config.parts[group]?.[value])return;this.state[group]=value;this.render()}
 setBlink(value){if(value===this.blink)return;this.blink=value;this.render()}
 setTalking(level){const code=level>.42?2:level>.09?1:0;if(code===this.talking)return;this.talking=code;this.render()}
 render(){const pose=this.currentPose;for(const [group,img] of Object.entries(this.images)){let val=this.state[group];
 if(group==='eyes'&&this.blink&&val!=='smile'&&val!=='closed'&&val!=='comic')val=this.blink;
 if(group==='mouth'&&this.talking){const smiling=['smile','smile2','smile_half','smile_open'].includes(val);val=smiling?(this.talking===2?'smile_open':'smile_half'):(this.talking===2?'open':'half');}
 const url=this.path(pose,group,val);if(img.getAttribute('src')!==url)img.src=url;}}
}
window.UsagiSprite=UsagiSprite;
