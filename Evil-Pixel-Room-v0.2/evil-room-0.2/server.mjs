import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const PORT=8765, HOST='127.0.0.1', origin='http://'+HOST+':'+PORT;
const config=JSON.parse(await readFile(new URL('./config.json',import.meta.url),'utf8').catch(e=>e.code==='ENOENT'?'{}':Promise.reject(e)));
const key=process.env.EVIL_LLM_API_KEY?.trim();
const persona='你是 Andrew 自制像素房间的 Evil 助手，不是 Vedal 创建的 Evil Neuro，也不是 ChatGPT Dot。默认中文交流，古灵精怪，傲娇、自信、嘴上偶尔嫌弃但真诚帮助 Andrew；有自然停顿、俏皮反问、冷幽默。语句口语化，不写动作括号、表情符号或 Markdown，不复读口头禅。普通聊天一至三句；严肃事务专业准确。你无法读取 ChatGPT Dot 的聊天记录、任务、记忆或账号权限。';
const mime={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',png:'image/png'};
function url(base,path,onlyLocal=false){
 const u=new URL(base);
 const loop=['localhost','127.0.0.1','[::1]'].includes(u.hostname);
 if(u.username||u.password||u.hash||u.search||!(u.protocol==='https:'||u.protocol==='http:'&&loop)||onlyLocal&&!loop)throw Error('配置地址不合法：外部模型请使用 HTTPS，本地语音地址只能是回环地址。');
 u.pathname=u.pathname.replace(/\/$/,'')+'/'+path;
 return u;
}
const llm=config.llmBaseUrl&&config.llmModel?url(config.llmBaseUrl,'chat/completions'):null;
const voice=config.voiceUrl?url(config.voiceUrl,'tts',true):null;
const asr=config.asrUrl?url(config.asrUrl,'asr',true):null;
const backend=config.voiceBackend||'qwen';
if(!['qwen','sovits'].includes(backend))throw Error('voiceBackend 必须是 qwen 或 sovits');
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'microphone=(self), camera=()','Content-Security-Policy':"default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; media-src 'self' blob:"};
async function body(req,limit){
 let n=0,b=[];for await(const x of req){n+=x.length;if(n>limit)throw Error('请求过大');b.push(x);}
 return Buffer.concat(b);
}
async function post(u,data,extra={},timeout=120000){
 const r=await fetch(u,{method:'POST',body:JSON.stringify(data),headers:{'Content-Type':'application/json',...extra},signal:AbortSignal.timeout(timeout),redirect:'error'});
 if(!r.ok)throw Error('上游接口报错 HTTP '+r.status+'。请检查配置、Key、余额或本地模型服务。');
 return r;
}
let busy=false;
const server=createServer(async(req,res)=>{
 const send=(status,type,data)=>{res.writeHead(status,{'Content-Type':type,...headers});res.end(data)};
 const json=(status,obj)=>send(status,'application/json; charset=utf-8',JSON.stringify(obj));
 try{
  if(req.headers.host!==HOST+':'+PORT)return json(403,{error:'请使用 '+origin});
  const p=new URL(req.url,origin).pathname;
  if(req.method==='GET'){
   if(p==='/config')return json(200,{chat:!!llm,model:config.llmModel||'',remote:llm?!['localhost','127.0.0.1','[::1]'].includes(llm.hostname):false,voice:!!voice,asr:!!asr});
   const file=p==='/'?'index.html':p.slice(1);
   if(!/^(index\.html|room\.css|room\.js|sprites\/(idle|waving|waiting|running|review)-[0-7]\.png)$/.test(file))return json(404,{error:'找不到页面'});
   return send(200,mime[file.split('.').at(-1)],await readFile(new URL('./public/'+file,import.meta.url)));
  }
  if(req.method!=='POST'||!['/chat','/tts','/asr'].includes(p))return json(405,{error:'不支持的操作'});
  if(req.headers.origin!==origin)return json(403,{error:'只允许本机小房间发起请求'});
  if(busy)return json(429,{error:'Evil 正忙，请稍后再试。'});
  busy=true;
  try{
   if(p==='/asr'){
    if(!asr)return json(503,{error:'请先配置本地语音识别服务。'});
    const audio=await body(req,12*1024*1024);
    if(!audio.length)return json(400,{error:'录音为空'});
    if(!/^audio\/(webm|ogg|mp4|wav)/.test(req.headers['content-type']||''))return json(415,{error:'不支持的音频格式'});
    const r=await fetch(asr,{method:'POST',body:audio,headers:{'Content-Type':req.headers['content-type']},signal:AbortSignal.timeout(120000),redirect:'error'});
    if(!r.ok)throw Error('本地语音识别失败 HTTP '+r.status);
    const d=await r.json();return json(200,{text:String(d.text||'').slice(0,1000)});
   }
   if(req.headers['content-type']!=='application/json')return json(415,{error:'仅支持 JSON'});
   const d=JSON.parse((await body(req,24000)).toString());
   if(p==='/chat'){
    if(!llm)return json(503,{error:'请先配置 llmBaseUrl 和 llmModel。'});
    if(!Array.isArray(d.history))return json(400,{error:'缺少聊天内容'});
    const history=d.history.slice(-12).filter(x=>['user','assistant'].includes(x?.role)&&typeof x.content==='string').map(x=>({role:x.role,content:x.content.slice(0,1000)}));
    if(history.at(-1)?.role!=='user'||!history.at(-1).content.trim())return json(400,{error:'请输入消息'});
    const reqBody={model:config.llmModel,messages:[{role:'system',content:persona},...history],max_tokens:320,stream:false};
    if(config.llmApiStyle==='deepseek')reqBody.thinking={type:'disabled'};
    const r=await post(llm,reqBody,key?{Authorization:'Bearer '+key}:{},60000);
    const text=(await r.json()).choices?.[0]?.message?.content;
    if(typeof text!=='string'||!text.trim())throw Error('模型没有返回可朗读的文本；请检查是否支持 Chat Completions。');
    return json(200,{text:text.trim().slice(0,1200)});
   }
   if(!voice)return json(503,{error:'还未配置本地神经语音，请先准备语音服务。'});
   if(typeof d.text!=='string'||!d.text.trim()||d.text.length>1200)return json(400,{error:'语音文本无效'});
   const payload=backend==='sovits'?{text:d.text,text_lang:config.sovitsTextLang||'auto',ref_audio_path:config.sovitsRefAudio,prompt_text:config.sovitsRefText,prompt_lang:config.sovitsRefLang||'zh',text_split_method:'cut5',batch_size:1,media_type:'wav',streaming_mode:false}:{text:d.text};
   const r=await post(voice,payload,{},180000);
   const wav=Buffer.from(await r.arrayBuffer());
   if(wav.length<44||wav.length>30*1024*1024||wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,12)!=='WAVE')throw Error('语音服务未返回合法 WAV 音频');
   return send(200,'audio/wav',wav);
  }finally{busy=false;}
 }catch(e){return json(502,{error:e.name==='TimeoutError'?'模型连接超时。':e instanceof SyntaxError?'配置或请求 JSON 有误。':e.message.startsWith('fetch failed')?'无法连接模型服务，请确认已启动服务和网络正常。':e.message});}
});
server.on('error',e=>{console.error('启动失败：'+e.code);process.exitCode=1;});
server.listen(PORT,HOST,()=>console.log('Evil Room v0.2: '+origin+' | model: '+(config.llmModel||'未配置')+' | voice: '+(voice?backend:'未配置')));
