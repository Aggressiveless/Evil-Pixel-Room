import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../public/room.js',import.meta.url),'utf8');
test('Text-to-model-to-voice and no system TTS fallback',async()=>{
 const els={input:{value:'你好吗'},audio:{paused:true,play(){this.paused=false;this.onplay();return Promise.resolve()},pause(){this.paused=true;this.onpause?.()},removeAttribute(){}}};
 const paths=[];
 const ctx={
  document:{getElementById(id){return els[id]??={dataset:{}};}},
  window:{addEventListener(){}},URL:{createObjectURL(){return'blob:fake'},revokeObjectURL(){}},
  Image:class{},setInterval(){},matchMedia:()=>({matches:false}),
  fetch:async(path,opts)=>{paths.push(path);if(path==='/config')return{json:async()=>({chat:true,voice:true,asr:false,model:'fake'})};
   if(path==='/chat'){assert.equal(JSON.parse(opts.body).history.at(-1).content,'你好吗');return{ok:true,json:async()=>({text:'哼，我很好。'})}}
   if(path==='/tts'){assert.equal(JSON.parse(opts.body).text,'哼，我很好。');return{ok:true,blob:async()=>({})};}throw Error('unexpected') }
 };
 vm.runInNewContext(code,ctx);
 await new Promise(setImmediate);
 els.form.onsubmit({preventDefault(){}});
 await new Promise(setImmediate);
 assert.deepEqual(paths,['/config','/chat','/tts']);
 assert.equal(els.caption.textContent,'哼，我很好。');assert.equal(els.stage.dataset.state,'speaking');
 els.stop.onclick();assert.equal(els.audio.paused,true);
});
