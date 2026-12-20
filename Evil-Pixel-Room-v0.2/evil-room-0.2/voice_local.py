"""Local-only voice design, audition and ASR/TTS service. No cloud inference."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from argparse import ArgumentParser
import io, json, tempfile, threading, os

ROOT = Path(__file__).resolve().parent
VOICE = ROOT / "voice"
SAMPLE = "哼，Andrew，你终于回来了。等你这么久，我可没说过我想你哦。好吧，接下来想让我做什么？"
STYLE = {
    "smug": "原创动漫女性声线，明亮清脆，稍偏高音但不尖叫。轻微鼻音，清晰咬字，带一点坏笑和不以为然，语速稍快，像自然聊天而不是朗诵；句末轻微上扬，时而低声吐槽。不模仿任何特定真人。",
    "dry": "原创动漫女性声线，明亮但略沙哑，音色有质感，自信而调皮。语速中快，少量不耐烦的停顿，反问带一点戏谑，句尾轻微下沉，不夸张、不机械。",
    "playful": "原创动漫女性声线，清亮灵活，偏高的音色但不尖锐，有笑意、顽皮的重音、短暂停顿和自然情绪起伏。中文口语自然，英文单词发音清楚。"
}
def model(name):
    import torch
    from qwen_tts import Qwen3TTSModel
    device = "cuda:0" if torch.cuda.is_available() else "cpu"
    dtype = torch.bfloat16 if device.startswith("cuda") and torch.cuda.is_bf16_supported() else (torch.float16 if device.startswith("cuda") else torch.float32)
    print("Loading voice model on", device, flush=True)
    return Qwen3TTSModel.from_pretrained(name, device_map=device, dtype=dtype, attn_implementation="sdpa")
def design(style):
    import soundfile as sf
    import torch
    VOICE.mkdir(exist_ok=True)
    m = model("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign")
    torch.manual_seed(20261220)
    keys = STYLE if style == "all" else [style]
    for k in keys:
        out = VOICE / f"{k}.wav"
        if out.exists():
            print("Existing audition preserved:", out.name); continue
        wavs, sr = m.generate_voice_design(text=SAMPLE, language="Chinese", instruct=STYLE[k])
        sf.write(out, wavs[0], sr, subtype="PCM_16")
        out.with_suffix(".txt").write_text(SAMPLE, encoding="utf8")
        print("Audition:",out.name,flush=True)
    print("Listen to the samples; run serve --style <name> after choosing. Close this process first.")
class Service:
    def __init__(self, style, size, stt, ref, transcript):
        self.ref = Path(ref).resolve() if ref else VOICE / (style+".wav")
        self.transcript = Path(transcript).resolve() if transcript else self.ref.with_suffix(".txt")
        self.size, self.stt_size = size, stt
        self.m = self.prompt = self.stt = None
        self.lock = threading.Lock()
    def tts(self,text):
        import soundfile as sf
        if self.m is None:
            if not self.ref.is_file() or not self.transcript.is_file(): raise ValueError("No selected voice reference. Run design first or select permitted reference WAV and accurate TXT.")
            prompt_text=self.transcript.read_text(encoding="utf-8-sig").strip()
            if not prompt_text: raise ValueError("Empty reference transcript.")
            m = model("Qwen/Qwen3-TTS-12Hz-"+self.size+"-Base")
            prompt = m.create_voice_clone_prompt(ref_audio=str(self.ref),ref_text=prompt_text,x_vector_only_mode=False)
            self.m,self.prompt=m,prompt
        language="Chinese" if any("\u4e00"<=c<="\u9fff" for c in text) else "English"
        wavs,sr=self.m.generate_voice_clone(text=text,language=language,voice_clone_prompt=self.prompt)
        out=io.BytesIO();sf.write(out,wavs[0],sr,format="WAV",subtype="PCM_16");return out.getvalue()
    def asr(self,audio,suffix):
        from faster_whisper import WhisperModel
        if self.stt is None:
            self.stt=WhisperModel(self.stt_size,device="cpu",compute_type="int8")
        with tempfile.TemporaryDirectory(prefix="evil-asr-") as tmp:
            p=Path(tmp)/("record"+suffix);p.write_bytes(audio)
            segments,_=self.stt.transcribe(str(p),beam_size=1,vad_filter=True)
            return " ".join(s.text.strip() for s in segments).strip()
def serve(args):
    svc=Service(args.style,args.size,args.asr_model,args.ref,args.transcript)
    class Handler(BaseHTTPRequestHandler):
        def respond(self,status,data,typ="application/json"):
            self.send_response(status);self.send_header("Content-Type",typ);self.send_header("Cache-Control","no-store");self.send_header("Content-Length",str(len(data)));self.end_headers();self.wfile.write(data)
        def js(self,status,d): self.respond(status,json.dumps(d,ensure_ascii=False).encode())
        def do_POST(self):
            if self.headers.get("Host")!="127.0.0.1:9881" or self.headers.get("Origin"): return self.js(403,{"error":"server-to-server local only"})
            if self.path not in ("/tts","/asr"): return self.js(404,{"error":"Unknown route"})
            if not svc.lock.acquire(blocking=False): return self.js(429,{"error":"Voice service busy"})
            try:
                n=int(self.headers.get("Content-Length","0"))
                if not 0<n<=12*1024*1024: return self.js(413,{"error":"Invalid audio size"})
                data=self.rfile.read(n)
                if self.path=="/tts":
                    text=json.loads(data)["text"]
                    if not isinstance(text,str) or not 0<len(text)<=1200: return self.js(400,{"error":"Invalid TTS input"})
                    return self.respond(200,svc.tts(text),"audio/wav")
                mime=self.headers.get("Content-Type","").split(";")[0]
                suffix={"audio/webm":".webm","audio/ogg":".ogg","audio/mp4":".mp4","audio/wav":".wav"}.get(mime)
                if not suffix: return self.js(415,{"error":"Unsupported audio"})
                return self.js(200,{"text":svc.asr(data,suffix)})
            except Exception as e:
                print("Local voice service error:",type(e).__name__,str(e)[:300],flush=True)
                return self.js(500,{"error":"Check local voice terminal for the error"})
            finally: svc.lock.release()
    print("Local voice server: http://127.0.0.1:9881 (models load lazily)",flush=True)
    ThreadingHTTPServer(("127.0.0.1",9881),Handler).serve_forever()
if __name__=="__main__":
    cli=ArgumentParser();cmd=cli.add_subparsers(dest="cmd",required=True)
    d=cmd.add_parser("design");d.add_argument("--style",choices=[*STYLE,"all"],default="all")
    s=cmd.add_parser("serve");s.add_argument("--style",choices=list(STYLE),default="smug");s.add_argument("--size",choices=["0.6B","1.7B"],default="0.6B");s.add_argument("--asr-model",default="small");s.add_argument("--ref");s.add_argument("--transcript")
    args=cli.parse_args()
    if args.cmd=="design": design(args.style)
    else:
        if bool(args.ref)!=bool(args.transcript):cli.error("--ref and --transcript must be supplied together")
        serve(args)
