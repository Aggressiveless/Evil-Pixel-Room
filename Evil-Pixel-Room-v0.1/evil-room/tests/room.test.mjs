import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const script=await readFile(new URL('../public/room.js',import.meta.url),'utf8');
async function room(live=true){
 const elements={input:{}}, posted=[], speech=[], track={enabled:true,stop(){this.stopped=true;}};
 let pc;
 const context={
  document:{getElementById(id){return elements[id]??={dataset:{},pause(){},play(){return Promise.resolve();}};}},
  window:{RTCPeerConnection:true,speechSynthesis:true,addEventListener(){}},
  navigator:{mediaDevices:{async getUserMedia(){return{getTracks:()=>[track]};}}},
  speechSynthesis:{cancel(){},getVoices(){return[];},speak(u){speech.push(u);}},
  SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
  RTCPeerConnection:class{
   constructor(){pc=this;}
   createDataChannel(){return this.dc={readyState:'open',send(s){posted.push(JSON.parse(s));}};}
   addTrack(){}
   async createOffer(){return{type:'offer',sdp:'v=0\r\n'};}
   async setLocalDescription(){}
   async setRemoteDescription(d){this.answer=d;}
   close(){this.closed=true;}
  },
  fetch:async(p,opts)=>{if(p==='/config')return {json:async()=>({live})};assert.equal(opts.headers['Content-Type'],'application/sdp');return{ok:true,text:async()=> 'v=0\r\n'};},
  Image:class{},setInterval(){},setTimeout(){},clearTimeout(){},matchMedia:()=>({matches:false}),AbortController
 };
 vm.runInNewContext(script,context);
 await new Promise(setImmediate);
 return{elements,speech,track,posted,get pc(){return pc;}};
}
test('Demo sends preset speech without connecting or requesting audio',async()=>{
 const r=await room(false);
 assert.equal(r.elements.live.disabled,true);
 r.elements.demo.onclick();
 assert.match(r.speech[0].text,/Andrew/);
 assert.equal(r.elements.stage.dataset.state,'speaking');
 assert.equal(r.pc,undefined);
 r.speech[0].onend();
 assert.equal(r.elements.stage.dataset.state,'idle');
});
test('Realtime UI handles connecting, voice subtitles, chat, mute and release',async()=>{
 const r=await room();
 await r.elements.live.onclick();
 assert.equal(r.track.enabled,false);
 assert.equal(r.pc.answer.type,'answer');
 r.pc.dc.onopen();
 assert.equal(r.track.enabled,true);
 assert.equal(r.elements.form.hidden,false);
 r.pc.dc.onmessage({data:JSON.stringify({type:'response.output_audio_transcript.delta',delta:'哼。'})});
 assert.equal(r.elements.caption.textContent,'哼。');
 r.elements.input.value='你好';r.elements.form.onsubmit({preventDefault(){}});
 assert.equal(r.posted[0].item.content[0].text,'你好');
 r.elements.mute.onclick();assert.equal(r.track.enabled,false);
 r.elements.stop.onclick();assert.equal(r.track.stopped,true);assert.equal(r.pc.closed,true);
});
