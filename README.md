# 🎯 双模型 WebRTC 检测系统

基于 Vue 2 + JavaScript 实现的 WHEP 视频流双模型实时检测系统。

## ✨ 核心特性

- 🚀 **WHEP 协议**: 支持 WebRTC 视频流播放
- 🔥 **双模型检测**: 同时运行 `CRACKm.onnx` 和 `CAR.onnx`
- ⚡ **WebGPU 加速**: 使用 WebGPU 执行后端 + IOBinding
- 🎛️ **实时调参**: 置信度和 IoU 阈值动态调整
- 🎨 **双色区分**: 两个模型使用不同颜色显示检测框
- 📊 **约 12 FPS**: 可配置的目标推理帧率
- 🔄 **交替帧模式**: 可选的 A/B 交替检测模式

## 🛠️ 技术栈

- **前端框架**: Vue 2 + JavaScript (无 TypeScript)
- **构建工具**: Vite
- **AI 推理**: ONNX Runtime Web (WebGPU)
- **视频协议**: WHEP (WebRTC HTTP Egress Protocol)
- **模型**: CRACKm.onnx + CAR.onnx
- **样式**: 现代 CSS3 + 响应式设计

## 📦 快速开始

### 1. 安装依赖

```bash
cd web-onnx-detection
npm install
```

### 2. 准备模型文件

将以下模型文件放置在 `public/` 目录：
- `CRACKm.onnx` - 裂纹检测模型
- `CAR.onnx` - 无人机检测模型

### 3. 启动开发服务器

```bash
npm run dev
```

⚠️ **重要**: 必须通过 **HTTPS** 或 **localhost** 访问页面，WebRTC 才能正常工作。

### 4. 配置 WHEP URL

默认 WHEP URL: `http://10.60.9.92:1985/rtc/v1/whep/?app=live&stream=road`

推荐编解码器：
- 视频: **H.264 (packetization-mode=1)**
- 音频: **Opus**

## 🎮 使用指南

### 基本操作

1. **输入 WHEP URL**: 在输入框中填入视频流地址
2. **点击播放**: 建立 WebRTC 连接并开始播放视频
3. **自动检测**: 系统自动加载双模型并开始检测
4. **调整参数**: 使用滑块实时调整检测参数
5. **查看日志**: 监控系统状态和性能指标

### 参数控制

| 参数 | 范围 | 默认值 | 说明 |
|------|------|--------|------|
| 置信度阈值 | 0.01-1.0 | 0.4 | 检测结果置信度门槛 |
| IoU 阈值 | 0.01-1.0 | 0.45 | NMS 非最大抑制阈值 |
| 目标 FPS | 1-30 | 12 | 推理帧率控制 |
| 交替帧模式 | 开/关 | 关 | A/B 交替检测模式 |

### 模型配置

系统内置双模型配置：

```javascript
const models = [
  {
    tag: 'CRACK',
    url: './CRACKm.onnx',
    inputName: 'images',
    outName: 'output0',
    W: 640, H: 640,
    color: '#00e5ff',  // 青色
    conf: 0.35,
    iou: 0.50
  },
  {
    tag: 'CAR',
    url: './CAR.onnx',
    inputName: 'images',
    outName: 'output0',
    W: 640, H: 640,
    color: '#ff7a00',  // 橙色
    conf: 0.45,
    iou: 0.55
  }
]
```

## 🔧 技术实现

### WebGPU + IOBinding

- 固定使用 `webgpu` 执行后端
- 使用 IOBinding 将输入/输出绑定到 GPU
- 减少 CPU↔GPU 数据拷贝开销

### Letterbox 预处理

- 等比缩放 + 黑边填充到 640×640
- 记录变换参数 `{r, dx, dy}` 用于坐标反变换
- CHW Float32 格式 + 归一化 (÷255)

### 并行推理

```javascript
// 双模型并行执行
const tasks = models.map(async (config, index) => {
  const { inputData, transform } = preprocessFrame(config.W, config.H)
  inputTensors[index].data.set(inputData)
  await sessions[index].run(ioBindings[index])
  return ioBindings[index].getOutput(config.outName)
})

const results = await Promise.all(tasks)
```

### 帧调度优化

- 支持 `requestVideoFrameCallback` (优先)
- 回退到 `requestAnimationFrame`
- 可配置目标 FPS (默认 12)
- 交替帧模式: 偶数帧跑 CRACK，奇数帧跑 CAR

## 📊 性能监控

系统实时显示以下性能指标：

- **推理耗时**: 每次推理的时间消耗
- **连接状态**: WebRTC 连接状态监控
- **模型状态**: 双模型加载和运行状态
- **系统日志**: 详细的操作和错误日志

## 🐛 故障排除

### 常见问题

1. **WebRTC 连接失败**
   - 确保使用 HTTPS 或 localhost
   - 检查 WHEP URL 是否正确
   - 查看浏览器控制台的 ICE 连接状态

2. **模型加载失败**
   - 确认模型文件路径正确
   - 检查 WebGPU 支持 (Chrome 113+)
   - 查看控制台错误信息

3. **检测结果异常**
   - 调整置信度和 IoU 阈值
   - 检查模型输出格式是否为 `[1,N,6]`
   - 确认坐标反变换逻辑

### 调试信息

系统会在控制台打印：
- 每个 session 的 `inputNames` 和 `outputNames`
- 模型加载状态和推理耗时
- WebRTC 连接状态变化

## 📁 项目结构

```
web-onnx-detection/
├── public/
│   ├── CRACKm.onnx         # 裂纹检测模型
│   ├── CAR.onnx          # 无人机检测模型
│   ├── ort-wasm.wasm       # ONNX Runtime WASM
│   └── index.html
├── src/
│   ├── components/         # Vue 组件
│   │   ├── VideoPlayer.vue # 视频播放器组件
│   │   └── ControlPanel.vue# 控制面板组件
│   ├── services/           # 业务服务
│   │   └── DetectionEngine.js # 检测引擎服务
│   ├── utils/              # 工具函数
│   │   ├── imageProcessing.js # 图像处理工具
│   │   ├── performanceMonitor.js # 性能监控工具
│   │   └── logger.js       # 日志管理工具
│   ├── assets/             # 静态资源
│   ├── App.vue             # 主应用组件
│   └── main.js             # 应用入口
├── vite.config.js          # Vite 配置
├── package.json
└── README.md
```

## 🎯 验收标准

✅ **基本功能**
- [x] 点击播放按钮能看到 WHEP 视频
- [x] 自动加载双模型 (WebGPU + IOBinding)
- [x] 在视频上绘制两种颜色的检测框
- [x] 调整滑块实时改变检测结果
- [x] 控制台打印 inputNames/outputNames
- [x] 停止/清理按钮正常工作

✅ **技术要求**
- [x] Vue 2 + JavaScript (无 TypeScript)
- [x] WebGPU 执行后端 + IOBinding (固定，无WASM回退)
- [x] WHEP 协议支持 H.264 (packetization-mode=1) + Opus
- [x] Letterbox 预处理 + 坐标反变换
- [x] 双模型并行推理
- [x] 约 12 FPS 可配置帧率
- [x] requestVideoFrameCallback 优先，回退 requestAnimationFrame
- [x] 交替帧模式 (A/B)

✅ **代码质量**
- [x] 清晰的 TODO 注释
- [x] 错误处理和日志记录
- [x] 代码解耦和模块化
- [x] 符合 tips.txt 所有要求

## 🔗 相关链接

- [ONNX Runtime Web](https://onnxruntime.ai/docs/get-started/with-javascript.html)
- [WebRTC WHEP Protocol](https://datatracker.ietf.org/doc/draft-ietf-wish-whep/)
- [WebGPU Support](https://caniuse.com/webgpu)
- [Vue 2 Documentation](https://v2.vuejs.org/)

---

🎉 **享受双模型实时检测的强大功能！**