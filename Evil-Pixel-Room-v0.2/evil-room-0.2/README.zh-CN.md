# Evil 的像素小房间 0.2 — 独立神经语音版

不覆盖 0.1，沿用批准的像素 Evil。默认取消 Windows 的朗读机器人声。一套独立文本模型（LLM） + 本地语音识别（ASR）+ 本地神经语音（TTS）。目前录音后按停止识别，确认文字再发送，并非 0.1 的全双工 Realtime，不能保证实时延迟或无缝插话。语音合成完成后播放 WAV。

## 1. 先接通思考模型

需要 Node.js 22+。解压，复制 config.example.json 为 config.json（不保存密钥）。
- DeepSeek：默认示例就是官方 https://api.deepseek.com / deepseek-flash / deepseek（关闭深度思考，优先聊天速度）。使用自己的账号 API Key。
- 其他兼容 API：llmBaseUrl 填兼容 OpenAI Chat Completions 的根地址（若服务说明要求 /v1，必须包含）；llmModel 填真实模型 ID，llmApiStyle 改为 openai；不要加 /chat/completions，程序会拼接；使用该供应商的 Key 而非 OpenAI Key。
- Ollama 本机：llmBaseUrl 为 http://127.0.0.1:11434/v1，llmModel 填已下载的模型名（例如从 Ollama 选一个适合自己电脑的 Qwen 4B 级量化模型）；llmApiStyle 为 openai，不需要 Key。为避免争抢显存，先组合远程 LLM 和本地 TTS，验证后再尝试全本地。
- 如果只测试文字，把 voiceUrl 与 asrUrl 设为 ""。

在本项目目录的 PowerShell 输入（云端文本 API 才需要 Key）：

```powershell
$env:EVIL_LLM_API_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'Your LLM API Key' -AsSecureString)).Password
node .\server.mjs
```

本地 Ollama 可直接 double-click Start-Evil-Room.cmd；打开 http://127.0.0.1:8765 。
只有你主动发送的文本和本轮有限历史会传给指定 LLM。历史暂存在浏览器本页内存，刷新会消失。密钥仅存在当前 Node 进程环境，不放入网页源码、config.json 或聊天。外部地址使用 HTTPS，接口必须兼容 Chat Completions。API 自行计费；模型测试前确认服务价格与余额。

## 2. 创造新的原创 Evil 声线

原声：截至本次查阅，Vedal 官方站点 https://vedal.ai/ 未找到授权公开下载的 Evil Neuro 日常说话语音模型。不要把粉丝标注的模型当官方；私人使用也不自动代表有权使用任意录音。下面先采用原创声线设计。日后拿到明确允许使用的参考录音，可用 ref WAV 和准确的文字 TXT 替换。

Qwen3-TTS 官方模型：https://github.com/QwenLM/Qwen3-TTS 。首次需要下载模型文件及依赖（数 GB，建议先检查磁盘、网络和显卡驱动）。脚本支持 Python 3.12；建议单独虚拟环境，不改已经配置好的深度学习环境。RTX 4060 Laptop 8GB 可以先试 GPU，但实际显存需求和速度受软件版本和生成长度影响。不开 FlashAttention，采用 SDPA；设计模型只生成候选，正式说话用 0.6B Base，识别放 CPU。

在 PowerShell 中（如果 py -3.12 不可用，先安装 Python 3.12）：

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
# 先在 https://pytorch.org/get-started/locally/ 选择 Windows + Pip + Python + CUDA，
# 将安装命令中的 pip 换成 .\.venv\Scripts\python.exe -m pip
.\.venv\Scripts\python.exe -m pip install -r requirements-voice.txt
.\.venv\Scripts\python.exe -c "import torch; print(torch.__version__,torch.cuda.is_available())"
.\.venv\Scripts\python.exe voice_local.py design --style all
```

设计脚本会生成 voice/smug.wav、dry.wav、playful.wav 三种候选和各自的 transcript TXT。请试听选择；之前已生成的候选不会被覆盖。它们不是 Vedal 原声。若 GPU 内存不足，关闭其他 GPU 程序再试；也可以用 CPU（较慢）；不要为这一步先购买新显卡。当前云环境没有 Qwen GPU 权重，未试听或实测这些尚待本机生成的声音。

设计完成，另开终端，确认设计进程已退出（释放显存），启动本地语音：

```powershell
.\.venv\Scripts\python.exe voice_local.py serve --style smug
```

把 smug 换成你选的 dry 或 playful。更高质量可以尝试 --size 1.7B，显存不够则保持 0.6B。固定参考音频和文字，复用音色提示，不必每次重新设计。如果已有授权语音参考：

```powershell
.\.venv\Scripts\python.exe voice_local.py serve --ref "D:\authorized.wav" --transcript "D:\authorized.txt"
```

注意配对参考 WAV 和 UTF-8 TXT；此脚本不采集直播、不训练第三方语音。服务默认使用本地 faster-whisper small CPU int8，首次录音自动下载模型，加载后常驻。网络仅用于下载公开权重等依赖；ASR 和 TTS 推理在本机。可手动改成 --asr-model base 降低资源消耗。

随后启动房间 Node 服务，确保 config.json voiceBackend=qwen、voiceUrl 与 asrUrl 都是 http://127.0.0.1:9881。点 Evil 或「试听神经语音」；再录音、停止、确认转写、发送。若只想先试听声线，不配置 LLM 亦可。网页不自动开麦，单次最长 30 秒。

## 3. GPT-SoVITS 可插拔替代（使用本人/获得许可的训练或参考数据）

官方项目：https://github.com/bilibili/GPT-SoVITS ，官方接口 https://github.com/bilibili/GPT-SoVITS/blob/main/api_v2.py 。Windows 整合包可先启动 WebUI 测试授权参考语音，再按项目文档运行 api_v2.py（绑定 127.0.0.1:9880；具体 Python 环境、参数和权重按整合包对应版本）。在房间 config.json 中设置 voiceBackend=sovits、voiceUrl=http://127.0.0.1:9880、sovitsRefAudio（语音服务能读到的绝对路径）、sovitsRefText（逐字转写）、sovitsRefLang（zh/en 等）、sovitsTextLang（按所用版本的语言标签）。ASR 仍可由 voice_local.py 提供，与 TTS 不耦合；voice_local.py 的 ASR 不加载 Qwen3-TTS。

## 4. 排查

- 页面显示未配置：检查是否复制 config.example.json 并重启 Node。
- 401/403/429：检查文本模型自己的 API Key、权限、额度；未自动切到 OpenAI。
- 本地语音失败：检查 voice_local.py 服务终端，等待首次下载，确认正确的选中 WAV 与 transcript；也可先只测试文字。
- 不能播放：点击重播；页面不降级为机器朗读。
- 在按钮上按停止播放可以打断本轮声音，不等同于全双工通话。
- 端口占用：先关闭 0.1（原文件仍在），再运行 0.2。

参考官方文档：
DeepSeek https://api-docs.deepseek.com/ 及 https://api-docs.deepseek.com/quick_start/pricing/
Ollama https://github.com/ollama/ollama/blob/main/docs/api/openai-compatibility.mdx
Faster Whisper https://github.com/SYSTRAN/faster-whisper

测试限制：已验证本地 HTTP 路由、模拟 Chat Completions、本地语音接口及前端主要控制；真实云模型 Key、Windows 音频设备、Qwen/GPT-SoVITS 权重运行由使用者验证。此项目不接入此前 Dot 的真实账户或任务，不使用官方原版声线。
