import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';


const $=id=>document.getElementById(id);
let sourceFile=null,sourceUrl=null,outputUrl=null,engine=null,working=false,cancelRequested=false,currentStage='Ready';
const MAX_BYTES=180*1024*1024;
const setStatus=(message,percent)=>{$('status').textContent=message;if(percent!==undefined){$('bar').style.width=Math.max(0,Math.min(100,percent))+'%';}};
const formatSize=n=>n<1048576?(n/1024).toFixed(0)+' KB':(n/1048576).toFixed(1)+' MB';
function cleanupOutput(){if(outputUrl){URL.revokeObjectURL(outputUrl);outputUrl=null;}$('result').classList.remove('show');}
function clearSource(){sourceFile=null;if(sourceUrl)URL.revokeObjectURL(sourceUrl);sourceUrl=null;$('file').value='';$('fileMeta').classList.remove('show');$('previewWrap').innerHTML='<div class="preview-placeholder">Your selected video preview will appear here.</div>';$('start').disabled=true;cleanupOutput();setStatus('Ready when you are. Choose a video to begin.',0);}
function acceptFile(file){if(!file)return;if(!file.type.startsWith('video/')){setStatus('Please choose a supported video file.');return;}if(file.size>MAX_BYTES){setStatus('This file is over 180 MB. Choose a smaller clip for browser editing.');return;}clearSource();sourceFile=file;sourceUrl=URL.createObjectURL(file);$('thumb').src=sourceUrl;$('fileName').textContent=file.name;$('fileSize').textContent=formatSize(file.size);$('fileMeta').classList.add('show');const v=document.createElement('video');v.className='preview';v.src=sourceUrl;v.controls=true;v.playsInline=true;v.preload='metadata';$('previewWrap').replaceChildren(v);$('start').disabled=false;setStatus('Video ready. Choose your style and create.',0);}
$('choose').addEventListener('click',()=>$('file').click());$('file').addEventListener('change',e=>acceptFile(e.target.files[0]));$('remove').addEventListener('click',clearSource);
const drop=$('drop');['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('drag');}));['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('drag');}));drop.addEventListener('drop',e=>acceptFile(e.dataTransfer.files[0]));
async function loadEngine(){
 if(engine)return engine;
 currentStage='Loading video engine';
 setStatus('Loading the video engine… keep internet connected.',2);
 const sources=[
  'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd',
  'https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd'
 ];
 let lastError=null;
 for(const base of sources){
  const ff=new FFmpeg();
  ff.on('progress',({progress})=>{if(working)setStatus('Rendering your video…',Math.min(96,10+progress*85));});
  ff.on('log',({message})=>{if(message&&/error/i.test(message))console.warn('[FFmpeg]',message);});
  try{
   const coreURL=await toBlobURL(base+'/ffmpeg-core.js','text/javascript');
   const wasmURL=await toBlobURL(base+'/ffmpeg-core.wasm','application/wasm');
   await ff.load({coreURL,wasmURL});
   engine=ff;
   return ff;
  }catch(error){
   lastError=error;
   console.warn('FFmpeg CDN failed:',base,error);
   try{ff.terminate();}catch{}
  }
 }
 throw new Error('Video engine could not load from either CDN. Check internet connection or try again. Details: '+(lastError?.message||String(lastError||'unknown load error')));
}
function selected(name){return document.querySelector('input[name="'+name+'"]:checked').value;}
function makeFilter(){const format=selected('format'),style=selected('style'),h=Number($('resolution').value);let w,oh;if(format==='portrait'){oh=h===1080?1920:1280;w=Math.round(oh*9/16);}else if(format==='square'){oh=h;w=h;}else{oh=h;w=Math.round(h*16/9);}let vf='scale='+w+':'+oh+':force_original_aspect_ratio=increase,crop='+w+':'+oh+',setsar=1,fps=30';if(style==='cinematic')vf+=',eq=contrast=1.12:saturation=0.92:brightness=-0.015';if(style==='vibrant')vf+=',eq=contrast=1.08:saturation=1.28:brightness=0.01';if(style==='natural')vf+=',eq=contrast=1.03:saturation=1.04';return {vf,w,oh};}
async function runEdit(){if(!sourceFile||working)return;working=true;cancelRequested=false;currentStage='Starting';$('start').disabled=true;$('cancel').disabled=false;$('result').classList.remove('show');$('bar').style.width='0%';let ff=null;try{ff=await loadEngine();if(cancelRequested)throw new Error('Export cancelled.');currentStage='Preparing video file';setStatus('Preparing your video…',8);const input='source_'+Date.now()+'.mp4',output='edited_'+Date.now()+'.mp4';const bytes=new Uint8Array(await sourceFile.arrayBuffer());currentStage='Copying video into editor memory';await ff.writeFile(input,bytes);if(cancelRequested)throw new Error('Export cancelled.');currentStage='Applying edit settings';const {vf}=makeFilter();const args=['-i',input,'-vf',vf,'-map','0:v:0'];if($('sound').value==='mute')args.push('-an');else args.push('-map','0:a?','-c:a','aac','-b:a','128k');args.push('-c:v','libx264','-threads','1','-filter_threads','1','-preset','ultrafast','-crf','24','-pix_fmt','yuv420p','-movflags','+faststart','-metadata','comment=Created with Video Transformer Studio Pro',output);currentStage='Rendering video';setStatus('Starting automatic render…',10);const code=await ff.exec(args);if(cancelRequested)throw new Error('Export cancelled.');if(code!==0)throw new Error('Video rendering failed. Try a shorter clip or 720p.');currentStage='Preparing download';setStatus('Preparing your download…',98);const data=await ff.readFile(output);const blob=new Blob([data.buffer],{type:'video/mp4'});cleanupOutput();outputUrl=URL.createObjectURL(blob);$('download').href=outputUrl;$('resultInfo').textContent='Export complete · '+formatSize(blob.size)+' · '+$('resolution').value+'p';$('result').classList.add('show');setStatus('Your edited video is ready.',100);try{await ff.deleteFile(input);await ff.deleteFile(output);}catch{} }catch(err){console.error('Video export failed at stage:',currentStage,err);const detail=err?.message||err?.toString?.()||String(err)||'Unknown error';setStatus('Failed during '+currentStage+': '+detail.slice(0,220),0);}finally{working=false;$('start').disabled=!sourceFile;$('cancel').disabled=true;}}
$('start').addEventListener('click',runEdit);$('cancel').addEventListener('click',()=>{if(!working)return;cancelRequested=true;setStatus('Cancelling…');if(engine){engine.terminate();engine=null;}working=false;$('start').disabled=!sourceFile;$('cancel').disabled=true;});
window.addEventListener('beforeunload',()=>{if(sourceUrl)URL.revokeObjectURL(sourceUrl);if(outputUrl)URL.revokeObjectURL(outputUrl);});
