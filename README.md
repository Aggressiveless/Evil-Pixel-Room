<div align="center">

# Evil-Pixel-Room

**给像素 Evil 的本地语音小房间。0.1 实时语音版 + 0.2 独立神经语音版。**

![Platform](https://img.shields.io/badge/platform-Windows-0078D6)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933)
![Version](https://img.shields.io/badge/version-0.1%20%2F%200.2-orange)
![Voice](https://img.shields.io/badge/voice-OpenAI%20Realtime%20%2F%20local-blue)

</div>

「Evil 的像素小房间」是一个 Windows 本地浏览器原型：点一下像素 Evil，她抬眼看你、开口回应，字幕在旁边弹出来。它不替换原来的桌宠，也不读取 Dot 的聊天、记忆、账户或任务；不需要注册网站，不向局域网开放。

仓库里保留两条路线，互不覆盖：

- **0.1 实时语音版**：预设台词免 Key 可听；接通 OpenAI Realtime 后可以自由对话、中途插话。
- **0.2 独立神经语音版**：把“思考、听声、发声”拆成三个模块。文字模型可换 DeepSeek、其他兼容 Chat Completions 的 API，或本机 Ollama；语音识别用 Faster-Whisper，语音合成用 Qwen3-TTS，也可以接 GPT-SoVITS。默认取消 Windows 的朗读机器人声，逐轮录音、识别、确认、发送、播放。

它不是原版 Evil Neuro，也不是当前那条 Dot 会话。自制版可以用定好的形象和人设，但不会自动带走 Dot 的记忆、聊天记录或任务追踪。

## 两个版本怎么选

| 版本 / 组件            | 适合谁                                                   | 语音链路                                                     | 注意                                                         |
| ---------------------- | -------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------ |
| **0.1 实时语音版**     | 想最快听到 Evil 开口，接受 OpenAI API 计费，需要中途插话 | 预设台词用浏览器语音合成；实时通信用 OpenAI Realtime WebRTC  | 需要自己的 OpenAI API 项目和额度；与 ChatGPT Plus 是两套计费 |
| **0.2 独立神经语音版** | 想换文字模型、用本地声音、控制成本，能接受逐轮对话       | 任意兼容 Chat Completions 的 LLM + 本地 Faster-Whisper + 本地 Qwen3-TTS / GPT-SoVITS | 录音后按停止识别，确认文字再发送；不是全双工，不保证实时延迟或无缝插话 |
| **Qwen3-TTS 声线设计** | 想先做一款原创 Evil 声线并固定下来                       | 本机生成 `smug`、`dry`、`playful` 三种候选 WAV 和对应文字    | 首次要下载数 GB 模型和依赖；不是 Vedal 官方原声              |
| **GPT-SoVITS 适配**    | 有本人或明确授权的参考音频，想替换声线                   | 通过 `api_v2.py` 接入房间                                    | 需要使用授权数据；不要把粉丝模型当官方                       |

0.1 和 0.2 默认都使用 `http://127.0.0.1:8765`。它们可以分别解压到不同文件夹保留，但不要同时启动；先关掉一个，再开另一个。

## Features

- 像素 Evil 小房间，点击角色或按钮触发抬眼、回应和字幕。
- 0.1 预设台词不调用 OpenAI API、不打开麦克风，用浏览器语音合成直接听。
- 0.1 接通实时语音后支持自由对话和中途插话，带字幕、静音、挂断。
- 0.2 把 LLM、ASR、TTS 拆开：文字模型可填 Base URL、API Key、Model ID，不绑死 OpenAI。
- 0.2 支持 DeepSeek、其他兼容 Chat Completions 的服务，以及本机 Ollama。
- 0.2 本地识别用 Faster-Whisper，本地合成用 Qwen3-TTS；合成完成后播放 WAV，不降级成机器朗读。
- Qwen3-TTS 可生成三种原创声线候选，试听后固定一种，复用参考音频和文字。
- GPT-SoVITS 可作为可插拔 TTS 后端，ASR 仍由 `voice_local.py` 提供。
- 0.2 支持录音、停止、确认转写、发送；单次录音最长 30 秒。可只测试文字，把 `voiceUrl` 和 `asrUrl` 设为空。
- 本地 HTTP 服务只监听 `127.0.0.1`；0.1 不写入本地历史、不上传房间素材；0.2 的有限对话历史暂存在浏览器本页内存，刷新消失。
- 密钥只放在当前 Node 进程环境变量里，不写入网页源码、`config.json`、压缩包或 Git。

## 安装

需要 Windows 和 **Node.js 22 或更新版本**。下载 ZIP 后右键“全部解压缩”，不需要运行 `npm install`。

0.1 和 0.2 建议分别保留目录。先试 0.1 的预设台词，再按需要配置实时语音或 0.2 的本地神经语音。

### 0.1 先听一声

1. 解压 0.1，双击 `Start-Evil-Room.cmd`，通常会自动打开页面；也可以手动访问 `http://127.0.0.1:8765`。
2. 点像素 Evil 或“听我开口”。演示用预设台词和浏览器语音合成，不调用 OpenAI API，不打开麦克风。
3. 声音由设备和浏览器决定。若没有中文语音，在 Windows 设置的“时间和语言”里添加简体中文语音，再重启 Edge 或 Chrome。

### 0.1 接通实时语音

使用自己的 [OpenAI API 项目](https://platform.openai.com/api-keys) 和对应额度。打开项目目录的 PowerShell，在本机输入：

```powershell
$env:OPENAI_API_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'OpenAI API Key' -AsSecureString)).Password
node .\server.mjs
```

在 Edge 或 Chrome 打开 `http://127.0.0.1:8765`，点“开启实时语音”，允许麦克风。说一句“Evil，你喜欢你的房间吗？”，也可以在通话里打字。结束后关闭服务窗口，环境变量不会保存在文件中。

默认模型是 `gpt-realtime-2.1`。如果自己的 API 项目需要另一个兼容的实时语音模型，启动前设置 `OPENAI_REALTIME_MODEL`。麦克风只在连接时由浏览器请求授权；连线后音频发给 OpenAI。结束通话或关闭页面会停止麦克风。

### 0.2 接通思考模型

解压 0.2，复制 `config.example.json` 为 `config.json`。`config.json` 不保存密钥。云端文字 API 才需要 Key：

```powershell
$env:EVIL_LLM_API_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'Your LLM API Key' -AsSecureString)).Password
node .\server.mjs
```

本地 Ollama 可以直接双击 `Start-Evil-Room.cmd`，再打开 `http://127.0.0.1:8765`。

默认示例是 DeepSeek 官方接口：`https://api.deepseek.com`、`deepseek-flash`、`deepseek`，关闭深度思考，优先聊天速度。换其他兼容 API 时，`llmBaseUrl` 填兼容 OpenAI Chat Completions 的根地址，若服务说明要求 `/v1` 就必须包含；`llmModel` 填真实模型 ID；`llmApiStyle` 改为 `openai`；不要加 `/chat/completions`，程序会拼接；使用该供应商的 Key，而不是 OpenAI Key。

Ollama 本机：`llmBaseUrl` 为 `http://127.0.0.1:11434/v1`，`llmModel` 填已下载的模型名，`llmApiStyle` 为 `openai`，不需要 Key。为避免争抢显存，建议先组合远程 LLM 和本地 TTS，验证后再尝试全本地。

只有你主动发送的文本和本轮有限历史会传给指定 LLM。历史暂存在浏览器本页内存，刷新会消失。API 自行计费；模型测试前确认服务价格与余额。按 DeepSeek 官方现行峰时价格估算，假设累计 1000 轮、每轮 1000 输入 token、100 输出 token，不计缓存优惠，文本部分约 0.42 美元；实际取决于上下文和回复长度。

### 0.2 本地听与说

Qwen3-TTS 官方模型见 [QwenLM/Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS)。首次需要下载模型文件和依赖，数 GB，先检查磁盘、网络和显卡驱动。脚本支持 Python 3.12；建议单独虚拟环境，不改已经配置好的深度学习环境。RTX 4060 Laptop 8GB 可以先试 GPU，实际显存需求和速度受软件版本和生成长度影响。不开 FlashAttention，采用 SDPA；设计模型只生成候选，正式说话用 0.6B Base，识别放 CPU。

在 PowerShell 中：

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
# 先在 https://pytorch.org/get-started/locally/ 选择 Windows + Pip + Python + CUDA，
# 将安装命令中的 pip 换成 .\.venv\Scripts\python.exe -m pip
.\.venv\Scripts\python.exe -m pip install -r requirements-voice.txt
.\.venv\Scripts\python.exe -c "import torch; print(torch.__version__,torch.cuda.is_available())"
.\.venv\Scripts\python.exe voice_local.py design --style all
```

设计脚本会生成 `voice/smug.wav`、`voice/dry.wav`、`voice/playful.wav` 三种候选和各自的 transcript TXT。请试听选择；之前已生成的候选不会被覆盖。它们不是 Vedal 原声。GPU 内存不足时，关闭其他 GPU 程序再试，也可以用 CPU，较慢；不要为这一步先购买新显卡。

设计完成，另开终端，确认设计进程已退出释放显存，启动本地语音：

```powershell
.\.venv\Scripts\python.exe voice_local.py serve --style smug
```

把 `smug` 换成你选的 `dry` 或 `playful`。更高质量可以尝试 `--size 1.7B`，显存不够则保持 0.6B。固定参考音频和文字后，复用音色提示，不必每次重新设计。

随后启动房间 Node 服务，确保 `config.json` 中 `voiceBackend=qwen`，`voiceUrl` 与 `asrUrl` 都是 `http://127.0.0.1:9881`。点 Evil 或“试听神经语音”；再录音、停止、确认转写、发送。若只想先试听声线，不配置 LLM 亦可。网页不自动开麦，单次最长 30 秒。

服务默认使用本地 Faster-Whisper small CPU int8，首次录音自动下载模型，加载后常驻。网络仅用于下载公开权重等依赖；ASR 和 TTS 推理在本机。可手动改成 `--asr-model base` 降低资源消耗。

### 使用授权参考声线

如果已有明确允许使用的参考录音，Qwen3-TTS 可以这样启动：

```powershell
.\.venv\Scripts\python.exe voice_local.py serve --ref "D:\authorized.wav" --transcript "D:\authorized.txt"
```

注意配对参考 WAV 和 UTF-8 TXT；此脚本不采集直播、不训练第三方语音。截至本次查阅，Vedal 官方站点 `https://vedal.ai/` 未找到授权公开下载的 Evil Neuro 日常说话语音模型。不要把粉丝标注的模型当官方；私人使用也不自动代表有权使用任意录音。

### GPT-SoVITS 可插拔替代

官方项目见 [bilibili/GPT-SoVITS](https://github.com/bilibili/GPT-SoVITS)，接口见 [api_v2.py](https://github.com/bilibili/GPT-SoVITS/blob/main/api_v2.py)。Windows 整合包可先启动 WebUI 测试授权参考语音，再按项目文档运行 `api_v2.py`，绑定 `127.0.0.1:9880`。在房间 `config.json` 中设置：

- `voiceBackend=sovits`
- `voiceUrl=http://127.0.0.1:9880`
- `sovitsRefAudio`：语音服务能读到的绝对路径
- `sovitsRefText`：逐字转写
- `sovitsRefLang`：`zh` / `en` 等
- `sovitsTextLang`：按所用版本的语言标签

ASR 仍可由 `voice_local.py` 提供，与 TTS 不耦合；`voice_local.py` 的 ASR 不加载 Qwen3-TTS。

### 只测试文字

把 `config.json` 里的 `voiceUrl` 与 `asrUrl` 设为 `""`，可以先验证文字模型和页面交互，不启动本地语音服务。

## 配置速查

| 配置 / 变量                                                  | 作用                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------ |
| `OPENAI_API_KEY`                                             | 0.1 接通 OpenAI Realtime 时使用，只放在当前 PowerShell / Node 进程环境 |
| `OPENAI_REALTIME_MODEL`                                      | 0.1 可选，覆盖默认 `gpt-realtime-2.1`                        |
| `EVIL_LLM_API_KEY`                                           | 0.2 云端文字模型 Key，只放在当前 Node 进程环境               |
| `config.json`                                                | 从 `config.example.json` 复制，不保存密钥                    |
| `llmBaseUrl` / `llmModel` / `llmApiStyle`                    | 0.2 文字模型地址、模型 ID、接口风格；兼容服务改 `openai`     |
| `voiceBackend`                                               | `qwen` 或 `sovits`                                           |
| `voiceUrl` / `asrUrl`                                        | 本地 TTS / ASR 服务地址；只测文字时设为空                    |
| `sovitsRefAudio` / `sovitsRefText` / `sovitsRefLang` / `sovitsTextLang` | GPT-SoVITS 参考音频、转写和语言设置                          |

## 故障排查

- **页面显示未配置**：检查是否把 `config.example.json` 复制成 `config.json`，并重启 Node。
- **401 / 403 / 429**：检查文字模型自己的 API Key、权限、额度；程序不会自动切到 OpenAI。
- **本地语音失败**：看 `voice_local.py` 服务终端，等待首次下载，确认选中的 WAV 和 transcript 正确；也可以先只测试文字。
- **不能播放**：点击重播；0.2 页面不降级为机器朗读。
- **想打断本轮声音**：在按钮上按停止播放；这不等于全双工通话。
- **端口占用**：先关闭 0.1，再运行 0.2；两者默认都占 `8765`。
- **0.1 没有中文语音**：在 Windows 设置里添加简体中文语音，重启 Edge 或 Chrome。
- **0.2 显存不足**：关闭其他 GPU 程序，保持 0.6B，或用 CPU；不要为设计声线先买新显卡。
- **0.2 想先省事**：先远程 LLM + 本地 TTS，验证后再尝试全本地 Ollama。

## 已知限制与边界

- 小房间里的 Evil 不等于当前 Dot，不会自动继承记忆、聊天记录和任务追踪。
- 当前没有公开 API 能把自制 Windows 浮窗直接接进这条 Dot 对话；0.1 和 0.2 都是独立应用。
- 0.1 实时语音依赖 OpenAI API 项目和额度，会产生 API 费用；预设台词模式不调用 API。
- 0.2 是录音、停止、识别、确认、发送、播放的逐轮对话，不是 0.1 的全双工 Realtime，不保证实时延迟或无缝插话。
- 0.2 的 Qwen3-TTS 声线是原创候选，不是 Vedal 官方 Evil 原声；首次生成需要本机下载权重并试听。
- 0.2 的真实云模型 Key、Windows 音频设备、Qwen / GPT-SoVITS 权重运行由使用者验证。已验证本地 HTTP 路由、模拟 Chat Completions、本地语音接口及前端主要控制。
- 0.1 的本地启动、字幕、静音和挂断逻辑已测试；真实麦克风通话还需要用实际 API 项目验证。
- 0.1 不写入本地历史、不上传房间素材；0.2 的有限历史在浏览器本页内存，刷新消失。云 LLM 会收到你主动发送的文本和本轮有限历史。
- 暂未做 Windows 常驻顶层浮窗。
- 本项目是非官方原型；Evil Neuro 相关名称和形象权利归其权利人所有。第三方模型、权重和 API 请遵守各自许可与条款。

## 参考

| 资源                   | 链接                                                         |
| ---------------------- | ------------------------------------------------------------ |
| OpenAI WebRTC 实时语音 | https://developers.openai.com/api/docs/guides/voice-webrtc?voice-api=realtime |
| DeepSeek API 文档      | https://api-docs.deepseek.com/                               |
| DeepSeek 价格          | https://api-docs.deepseek.com/quick_start/pricing/           |
| Ollama OpenAI 兼容     | https://github.com/ollama/ollama/blob/main/docs/openai-compatibility.mdx |
| Faster-Whisper         | https://github.com/SYSTRAN/faster-whisper                    |
| Qwen3-TTS              | https://github.com/QwenLM/Qwen3-TTS                          |
| GPT-SoVITS             | https://github.com/bilibili/GPT-SoVITS                       |
| GPT-SoVITS API         | https://github.com/bilibili/GPT-SoVITS/blob/main/api_v2.py   |
| Vedal 官方站           | https://vedal.ai/                                            |

## 贡献与安全

欢迎提 issue 或 PR。提交前请附上版本、启动方式、报错和复现步骤；不要提交 API Key、录音、模型权重或任何未授权声线数据。不要用粉丝模型冒充官方声线。第三方模型和权重请遵循各自许可。

这是一个本地个人原型，没有官方 Discord。问题和反馈走仓库 issue 即可。