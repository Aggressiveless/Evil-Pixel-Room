'use strict';
const $=id=>document.getElementById(id), audio=$('audio');
let cfg={},busy=false,recording=null,history=[],playUrl='',pose='idle',f=0,seq=0;
const poses={idle:['idle',6],speaking:['waving',4],listening:['waiting',6],thinking:['review',6]};
const labels={idle:'在等你',speaking:'Evil 在说话',listening:'正在录音',thinking:'正在思考或合成语音'};
for(const [row,n] of Object.values(poses))for(let i=0;i<n;i++){const im=new Image();im.src='sprites/'+row+'-'+i+'.png';}
function draw(){const [row,n]=poses[pose];$('sprite').src='sprites/'+row+'-'+(f%n)+'.png';}
function state(s){pose=s;f=0;$('stage').dataset.state=s;$('state').textContent=labels[s];draw();}
setInterval(()=>{if(!matchMedia('(prefers-reduced-motion: reduce)').matches){f++;draw();}},170);
function note(s){$('notice').textContent=s}
function ui(){const lock=busy||!!recording;$('demo').disabled=lock||!cfg.voice;$('avatar').disabled=$('demo').disabled;$('record').disabled=busy||!cfg.asr;$('submit').disabled=lock||!cfg.chat;$('clear').disabled=lock;$('stop').hidden=!playUrl||audio.paused;$('replay').hidden=!playUrl||lock;}
function stop(){audio.pause();if(pose==='speaking')state('idle');ui();}
function release(){stop();if(playUrl)URL.revokeObjectURL(playUrl);playUrl='';audio.removeAttribute('src');ui();}
async function post(path,data,type='application/json'){
 const res=await fetch(path,{method:'POST',headers:{'Content-Type':type},body:type==='application/json'?JSON.stringify(data):data});
 if(!res.ok){const d=await res.json().catch(()=>({}));throw Error(d.error||'请求失败 HTTP '+res.status);}
 return res;
}
audio.onplay=()=>{state('speaking');ui()};audio.onpause=()=>{if(pose==='speaking')state('idle');ui()};audio.onended=()=>{state('idle');ui()};
async function speak(text){
 if(!cfg.voice){note('文本已返回，声音尚未配置。不会使用默认机械语音。');state('idle');return;}
 release();state('thinking');note('正在使用本机神经语音合成…');
 const res=await post('/tts',{text});playUrl=URL.createObjectURL(await res.blob());audio.src=playUrl;
 try{await audio.play();}catch{state('idle');note('语音已生成，点击「重播」听。');}
}
async function task(fn){
 if(busy||recording)return;busy=true;ui();stop();state('thinking');
 try{await fn();}catch(e){state('idle');note(e.message);}finally{busy=false;ui();}
}
$('demo').onclick=$('avatar').onclick=()=>task(async()=>{
 const text='哼，Andrew。给我换声音这件事，你总算干对了一次。才没有偷偷高兴呢！';
 $('caption').textContent=text;await speak(text);
});
$('stop').onclick=stop;$('replay').onclick=()=>{if(playUrl){audio.currentTime=0;audio.play().catch(()=>note('请检查声音播放权限。'));}};
$('form').onsubmit=e=>{
 e.preventDefault();const text=$('input').value.trim();if(!text||!cfg.chat)return;
 task(async()=>{
  $('heard').textContent='你：'+text;note('思考模型：'+cfg.model);
  const next=[...history,{role:'user',content:text}].slice(-12);
  const res=await post('/chat',{history:next});const d=await res.json();
  history=[...next,{role:'assistant',content:d.text}].slice(-12);
  $('input').value='';$('caption').textContent=d.text;await speak(d.text);
 });
};
$('clear').onclick=()=>{history=[];$('heard').textContent='';release();$('caption').textContent='这轮聊天记忆清空了。';};
$('record').onclick=async()=>{
 if(recording){if(recording.rec.state==='recording')recording.rec.stop();return;}
 if(busy||!cfg.asr)return;busy=true;ui();stop();
 let stream,timer;
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
  const rec=new MediaRecorder(stream);const chunks=[];
  recording={rec,stream};rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  rec.onstop=async()=>{
   clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());recording=null;$('record').textContent='◎ 开始录音';
   busy=false;ui();
   await task(async()=>{
    note('在本地把录音识别为文字…');
    const t=rec.mimeType||'audio/webm';
    const res=await post('/asr',new Blob(chunks,{type:t}),t);const result=await res.json();
    $('input').value=result.text;state('idle');
    note(result.text?'识别完成。请检查文字，再点发送。':'没听清，请再录一次。');
   });
  };
  rec.onerror=()=>{clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());recording=null;busy=false;state('idle');note('录音失败');ui()};
  rec.start();timer=setTimeout(()=>{if(rec.state==='recording')rec.stop()},30000);
  $('record').textContent='■ 停止录音';state('listening');note('录音中（最长30秒）。停止后再确认文字。');
 }catch(e){stream?.getTracks().forEach(t=>t.stop());recording=null;state('idle');note('麦克风未授权或不可用：'+e.message);}
 finally{busy=false;ui();}
};
window.addEventListener('pagehide',()=>{recording?.stream.getTracks().forEach(t=>t.stop());release()});
fetch('/config').then(r=>r.json()).then(x=>{
 cfg=x;ui();$('mode').textContent=cfg.chat?cfg.model:'等待模型配置';
 note((cfg.chat?(cfg.remote?'已配置外部思考模型，发送的文字会传给该服务。':'思考模型在本机。'):'未配置思考模型。')+(cfg.voice?' 本地神经语音已配置（待连接）。':' 未配置语音，查看 README。'));
}).catch(()=>note('无法读取本地配置'));
