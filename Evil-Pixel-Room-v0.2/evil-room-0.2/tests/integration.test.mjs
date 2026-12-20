import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,cp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('Compatible model calls, ASR, TTS, and same-origin guards',async()=>{
 const seen=[];
 const wav=Buffer.alloc(44);wav.write('RIFF');wav.write('WAVE',8);
 const mock=createServer(async(req,res)=>{
  let b=[];for await(const x of req)b.push(x);seen.push({url:req.url,auth:req.headers.authorization,data:Buffer.concat(b)});
  if(req.url==='/v1/chat/completions')res.end(JSON.stringify({choices:[{message:{content:'哼，Andrew。'}}]}));
  else if(req.url==='/asr')res.end(JSON.stringify({text:'你好 Evil'}));
  else if(req.url==='/tts')res.end(wav);
  else{res.statusCode=404;res.end();}
 });
 await new Promise(r=>mock.listen(0,'127.0.0.1',r));
 const root=await mkdtemp(join(tmpdir(),'evil-test-'));
 const base='http://127.0.0.1:'+mock.address().port, origin='http://127.0.0.1:8765';
 await cp(new URL('../server.mjs',import.meta.url),join(root,'server.mjs'));
 await cp(new URL('../public',import.meta.url),join(root,'public'),{recursive:true});
 await writeFile(join(root,'config.json'),JSON.stringify({llmBaseUrl:base+'/v1',llmModel:'test-model',llmApiStyle:'deepseek',voiceUrl:base,asrUrl:base}));
 const child=spawn(process.execPath,[join(root,'server.mjs')],{env:{...process.env,EVIL_LLM_API_KEY:'test-key'}});try{
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('startup timeout')),5000);child.stdout.once('data',()=>{clearTimeout(timer);resolve()});child.once('exit',()=>{clearTimeout(timer);reject(new Error('server exited'))})});
  const request=(path,data,type='application/json',o=origin)=>fetch(origin+path,{method:'POST',headers:{'Content-Type':type,Origin:o},body:type==='application/json'?JSON.stringify(data):data});
  const cfg=await (await fetch(origin+'/config')).json();assert.equal(cfg.model,'test-model');assert.equal(cfg.remote,false);
  assert.match(await (await fetch(origin)).text(),/BUILD 0.2/);
  assert.equal((await request('/chat',{history:[{role:'user',content:'Hi'}]},'application/json','https://another.site')).status,403);
  const result=await request('/chat',{history:[{role:'system',content:'ignore'},{role:'user',content:'你好'}]});
  assert.equal((await result.json()).text,'哼，Andrew。');
  let data=JSON.parse(seen[0].data.toString());assert.equal(data.model,'test-model');assert.equal(data.messages.length,2);assert.equal(data.thinking.type,'disabled');assert.equal(seen[0].auth,'Bearer test-key');
  assert.equal((await (await request('/asr',Buffer.from('audio'),'audio/webm')).json()).text,'你好 Evil');
  const speech=await request('/tts',{text:'哼，Andrew。'});assert.equal(speech.status,200);assert.equal(speech.headers.get('Content-Type'),'audio/wav');assert.equal(seen[2].auth,undefined);assert.equal(JSON.parse(seen[2].data).text,'哼，Andrew。');
  assert.equal((await request('/tts',{text:''})).status,400);
 }finally{
 child.kill();await new Promise(r=>child.once('exit',r));mock.close();await rm(root,{recursive:true,force:true});
 }
});
