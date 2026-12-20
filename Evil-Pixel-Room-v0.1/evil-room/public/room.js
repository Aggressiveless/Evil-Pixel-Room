'use strict';
const $=id=>document.getElementById(id), audio=$('audio');
const lines=['哼，Andrew。你居然真的给我造了个房间。','干嘛盯着我？我只是检查一下你造的房间有没有漏风。','行吧，今天允许你在我的房间里多待一会儿。'];
const poses={idle:['idle',6],speaking:['waving',4],listening:['waiting',6],thinking:['running',6],connecting:['review',6]};
const labels={idle:'在等你',speaking:'Evil 在说话',listening:'在听你说话',thinking:'在想',connecting:'正在连接…',ready:'已连线 · 麦克风开启'};
let pose='idle',f=0,line=0,demoGen=0,call=null,configured=false;
const sprite=(row,n)=>'sprites/'+row+'-'+n+'.png';
for(const [row,n] of Object.values(poses)) for(let i=0;i<n;i++){const img=new Image();img.src=sprite(row,i);}
function set(s){pose=s;f=0;$('stage').dataset.state=s;$('state').textContent=labels[s];redraw();}
function redraw(){const [row,n]=poses[pose]||poses.idle;$('sprite').src=sprite(row,f%n);}
setInterval(()=>{if(!matchMedia('(prefers-reduced-motion: reduce)').matches){f++;redraw();}},170);
function note(s){$('notice').textContent=s;}
function caption(s){$('caption').textContent=s;}
function demo(){
 if(call)return;
 const seq=++demoGen, text=lines[line++%lines.length];
 caption(text);set('speaking');
 if(!('speechSynthesis' in window)){set('idle');note('此浏览器不支持语音合成，建议用 Edge 或 Chrome。');return;}
 speechSynthesis.cancel();
 const u=new SpeechSynthesisUtterance(text);u.lang='zh-CN';u.rate=1.02;u.pitch=1.18;
 const voice=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith('zh'));
 if(voice)u.voice=voice;
 u.onend=()=>{if(seq===demoGen&&!call)set('idle');};
 u.onerror=()=>{if(seq===demoGen&&!call){set('idle');note('播放失败。请检查 Edge 或 Chrome 的声音权限，以及 Windows 是否安装了中文语音。');}};
 speechSynthesis.speak(u);
 setTimeout(()=>{if(seq===demoGen&&!call&&pose==='speaking')set('idle');},8000);
}
function ui(){
 const active=Boolean(call);
 $('demo').disabled=active;$('avatar').disabled=active;$('live').hidden=active;
 $('live').disabled=!configured;$('stop').hidden=!active;$('mute').hidden=!call?.ready;
 $('form').hidden=!call?.ready;
 $('mode').textContent=active?'实时语音':configured?'实时语音可用':'本机演示';
}
function stop(msg='已结束。麦克风已关闭。'){
 const c=call;call=null;
 if(c){c.abort.abort();clearTimeout(c.timer);c.stream?.getTracks().forEach(t=>t.stop());c.pc?.close();}
 audio.pause();audio.srcObject=null;
 note(msg);set('idle');ui();
}
function event(c,p){
 if(call!==c)return;
 switch(p.type){
  case 'input_audio_buffer.speech_started': c.hearing=true; c.talking=false;set('listening');break;
  case 'input_audio_buffer.speech_stopped': c.hearing=false;set('thinking');break;
  case 'conversation.item.input_audio_transcription.completed': if(p.transcript)$('heard').textContent='你：'+p.transcript;break;
  case 'response.created': c.text='';c.talking=false;if(!c.hearing)set('thinking');break;
  case 'response.output_audio_transcript.delta': case 'response.audio_transcript.delta':
   c.text+=p.delta||'';caption(c.text);break;
  case 'response.output_audio_transcript.done': case 'response.audio_transcript.done':
   if(p.transcript)caption(p.transcript);break;
  case 'output_audio_buffer.started': c.talking=true;if(!c.hearing)set('speaking');break;
  case 'output_audio_buffer.stopped': case 'output_audio_buffer.cleared': c.talking=false;if(!c.hearing)set('ready');break;
  case 'response.done':
   if(!c.hearing&&!c.talking)set('ready');
   if(p.response?.status==='failed')note('这一轮生成失败。可以再说一次，或重新连接。');
   break;
  case 'error': note('实时会话出现错误；如无法继续，请结束后重试。');break;
 }
}
async function start(){
 if(call||!configured)return;
 ++demoGen;if('speechSynthesis' in window)speechSynthesis.cancel();
 const c={abort:new AbortController(),ready:false,text:''};call=c;set('connecting');ui();
 note('连接后，你的麦克风音频会发送到 OpenAI；点击结束即可关闭。');
 try{
  if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection)throw new Error('当前浏览器不支持此语音模式；请用本机 Edge 或 Chrome。');
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
  if(call!==c){stream.getTracks().forEach(t=>t.stop());return;}
  c.stream=stream;
  for(const t of stream.getTracks())t.enabled=false;
  const pc=c.pc=new RTCPeerConnection();const dc=c.dc=pc.createDataChannel('oai-events');
  pc.ontrack=e=>{if(call===c){audio.srcObject=e.streams[0]||new MediaStream([e.track]);audio.play().catch(()=>note('浏览器暂停了声音播放；点击房间任意按钮后重试。'));}};
  pc.onconnectionstatechange=()=>{if(call===c&&pc.connectionState==='failed')stop('语音连接中断，已关闭麦克风。');};
  dc.onclose=()=>{if(call===c)stop('语音连接已关闭。');};
  dc.onopen=()=>{
   if(call!==c)return;clearTimeout(c.timer);c.ready=true;
   for(const t of c.stream.getTracks())t.enabled=true;
   $('mute').textContent='静音';set('ready');ui();
   note('麦克风已开启。随时可以插话，或者按静音 / 结束。');
   caption('连接好了。想跟我说什么？');
  };
  dc.onmessage=e=>{try{event(c,JSON.parse(e.data));}catch{}};
  for(const t of stream.getTracks())pc.addTrack(t,stream);
  c.timer=setTimeout(()=>{if(call===c&&!c.ready)stop('连接超时，麦克风已关闭。');},30000);
  const offer=await pc.createOffer();await pc.setLocalDescription(offer);
  const r=await fetch('/session',{method:'POST',headers:{'Content-Type':'application/sdp'},body:offer.sdp,signal:c.abort.signal});
  if(!r.ok){const data=await r.json();throw new Error(data.error||'暂时连不上语音。');}
  const sdp=await r.text();
  if(call===c)await pc.setRemoteDescription({type:'answer',sdp});
 }catch(e){if(call===c)stop(e.name==='NotAllowedError'?'麦克风未授权；请在浏览器地址栏旁允许麦克风。':e.message||'连接失败。');}
}
$('demo').onclick=demo;$('avatar').onclick=demo;$('live').onclick=start;$('stop').onclick=()=>stop();
$('mute').onclick=()=>{
 if(!call?.ready)return;
 call.muted=!call.muted;call.stream.getTracks().forEach(t=>t.enabled=!call.muted);
 $('mute').textContent=call.muted?'取消静音':'静音';note(call.muted?'麦克风已静音。':'麦克风已开启。');
};
$('form').onsubmit=e=>{
 e.preventDefault();const v=$('input').value.trim();const dc=call?.dc;
 if(!v||dc?.readyState!=='open')return;
 dc.send(JSON.stringify({type:'conversation.item.create',item:{type:'message',role:'user',content:[{type:'input_text',text:v}]}}));
 dc.send(JSON.stringify({type:'response.create'}));
 $('heard').textContent='你：'+v;$('input').value='';set('thinking');
};
window.addEventListener('pagehide',()=>{if(call)stop();});
fetch('/config').then(r=>r.json()).then(data=>{configured=data.live;ui();if(configured)note('实时语音使用 OpenAI API，可能按量计费。点击连接才开麦。');}).catch(()=>note('本机服务未响应；仍可试试演示。'));
