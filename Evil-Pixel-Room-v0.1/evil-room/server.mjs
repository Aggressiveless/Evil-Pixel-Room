import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const PORT=8765, HOST='127.0.0.1', origin='http://'+HOST+':'+PORT;
const key=process.env.OPENAI_API_KEY?.trim();
const model=process.env.OPENAI_REALTIME_MODEL || 'gpt-realtime-2.1';
const session={type:'realtime',model,instructions:'你是 Andrew 的像素房间助手 Evil，不是 Vedal 的原版 Evil Neuro，也不是 ChatGPT Dot。用中文自然简短地回答，自信、俏皮、偶尔傲娇吐槽，但不贬低人。遇到严肃话题时专业、诚实。你没有 Dot 的聊天记忆、任务或账号权限。闲聊优先一到三句。',audio:{input:{transcription:{model:'gpt-4o-mini-transcribe',language:'zh'},turn_detection:{type:'server_vad',create_response:true,interrupt_response:true}},output:{voice:'shimmer'}}};
const mime={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',png:'image/png'};
let pending=false;
const server=createServer(async(req,res)=>{
 const send=(status,type,body)=>{if(!res.headersSent)res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'microphone=(self), camera=()','Content-Security-Policy':"default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; media-src 'self' blob:"});res.end(body)};
 const json=(status,data)=>send(status,'application/json; charset=utf-8',JSON.stringify(data));
 try {
  if(req.headers.host!==HOST+':'+PORT)return json(403,{error:'请通过 '+origin+' 访问。'});
  const p=new URL(req.url,origin).pathname;
  if(req.method==='GET'){
   if(p==='/config')return json(200,{live:Boolean(key)});
   const file=p==='/'?'index.html':p.slice(1);
   if(!/^(index\.html|room\.css|room\.js|sprites\/(idle|waving|waiting|running|review)-[0-7]\.png)$/.test(file))return json(404,{error:'找不到页面'});
   return send(200,mime[file.split('.').at(-1)],await readFile(new URL('./public/'+file,import.meta.url)));
  }
  if(p!=='/session'||req.method!=='POST')return json(405,{error:'不支持该操作'});
  if(req.headers.origin!==origin||req.headers['content-type']!=='application/sdp')return json(403,{error:'语音连接必须由本机页面发起。'});
  if(!key)return json(503,{error:'没配置 API Key；可以先试本机演示。'});
  if(pending)return json(429,{error:'正在连接，请稍后再试。'});
  pending=true;
  try{
   let offer='';
   for await(const b of req){offer+=b.toString();if(offer.length>65536)return json(413,{error:'连接数据过大'});}
   if(!offer.startsWith('v=0'))return json(400,{error:'无效的声音连接请求。'});
   const body=new FormData();body.set('sdp',offer);body.set('session',JSON.stringify(session));
   const upstream=await fetch('https://api.openai.com/v1/realtime/calls',{method:'POST',headers:{Authorization:'Bearer '+key},body,signal:AbortSignal.timeout(22000)});
   if(!upstream.ok){
    const tips={401:'API Key 无效或已撤销。',403:'该项目没有所需的 API 权限。',429:'API 请求受限，请检查项目余额或限额。'};
    const data=await upstream.json().catch(()=>({}));
    const code=String(data.error?.code||'').replace(/[^a-z0-9_]/gi,'').slice(0,60);
    return json(502,{error:(tips[upstream.status]||'OpenAI 拒绝连接，请检查项目的模型访问权限与配置。')+' HTTP '+upstream.status+(code?' / '+code:'')});
   }
   return send(200,'application/sdp',await upstream.text());
  }finally{pending=false;}
 }catch(e){return json(500,{error:e.name==='TimeoutError'?'连接 OpenAI 超时。':'本机服务或网络异常。'});}
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'端口 8765 已被占用，请先关闭原窗口。':'启动失败：'+e.code);process.exitCode=1;});
server.listen(PORT,HOST,()=>console.log('Evil room: '+origin+'  ['+(key?'live API':'local demo')+']'));
