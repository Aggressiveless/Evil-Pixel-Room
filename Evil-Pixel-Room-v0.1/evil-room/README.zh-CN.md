# Evil 的像素小房间 · 0.1

独立的 Windows 本地浏览器原型。不会替换 ChatGPT 桌宠，也不读取 Dot 的聊天、记忆、账户或任务。不需要注册网站、不向局域网开放。

## 先听一声

1. 下载 ZIP，右键「全部解压缩」。电脑需安装 [Node.js](https://nodejs.org/) 22 或更新版本，无须运行 npm install。
2. 双击 `Start-Evil-Room.cmd`，通常会自动打开页面；或者手动访问 http://127.0.0.1:8765 。
3. 点像素 Evil 或「听我开口」。演示用预设台词与浏览器语音合成，不调用 OpenAI API，不打开麦克风。声音由设备和浏览器决定。若没有中文语音，可以在 Windows 设置的「时间和语言」里添加简体中文语音，再重启 Edge 或 Chrome。

## 接通实时语音

使用自己的 [OpenAI API 项目](https://platform.openai.com/api-keys) 和对应使用额度；与 ChatGPT Plus 是两套计费。不要把密钥发给任何人，也不要写进网页、压缩包或 Git。打开项目目录的 PowerShell，在本机输入：

```powershell
$env:OPENAI_API_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'OpenAI API Key' -AsSecureString)).Password
node .\server.mjs
```

在 Edge 或 Chrome 打开 http://127.0.0.1:8765 ，点「开启实时语音」，允许麦克风。说一句「Evil，你喜欢你的房间吗？」。也可以在通话里打字。结束后关闭服务窗口，环境变量不会保存在文件中。

默认模型为 gpt-realtime-2.1；如自己的 API 项目需要另一个兼容的实时语音模型，可在启动前设置 `OPENAI_REALTIME_MODEL`。麦克风只在连接时由浏览器请求授权；连线后音频发给 OpenAI。结束通话或关闭页面会停止麦克风。此版不写入本地历史、不上传房间素材。它不是原版 Evil Neuro，也不是原来那条 Dot 会话。暂未做常驻顶层窗。

开发参考：[OpenAI WebRTC](https://developers.openai.com/api/docs/guides/voice-webrtc?voice-api=realtime)。
