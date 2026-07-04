# 🎱 台球轨迹预测智能体

一个基于 **阿里云百炼 Qwen 大模型** 的台球（斯诺克 / 中式八球）轨迹与进球预测智能体，纯前端 Demo，可一键部署到 **GitHub Pages**。前端 Demo 页面完整展示推理工作流：场景解析 → 几何物理建模 → 大模型推理 → 轨迹与结果输出。

## 功能特点

- **交互式球桌**：HTML5 Canvas 绘制标准六袋球桌，点击摆放母球与目标球，选择目标袋口与击球力度
- **几何物理建模**：本地计算「假想球（Ghost Ball）」位置、瞄准线、切角、母球撞击后的切线分离方向与各段行程
- **可视化轨迹**：实时绘制母球瞄准线、目标球进袋线、假想球轮廓与母球走位分离线
- **大模型推理**：调用 Qwen（`qwen-plus` / `qwen3-max` / `qwen-vl-plus`）流式分析击球可行性、进球概率、走位与技术建议
- **推理工作流可视化**：四步骤高亮 + 实时流式日志
- **结构化输出**：进球概率条、预测结果、切角/行程指标、运动轨迹、母球走位、技术建议与综合分析

## 目录结构

```
111/
├── index.html   # 页面结构（球桌 Canvas + 控件 + 工作流）
├── style.css    # 样式
├── app.js       # 几何物理建模 + Canvas 绘制 + 调用 Qwen + 渲染
└── README.md    # 本说明
```

## 一、获取 DashScope API Key

1. 登录 [阿里云百炼控制台](https://bailian.console.aliyun.com/)
2. 开通模型服务，创建 **API-KEY**（形如 `sk-xxxxxx`）
3. 打开页面后填入右侧输入框（仅保存在浏览器本地 `localStorage`，不会上传）

## 二、本地运行

直接双击 `index.html`；或启动本地服务器：

```bash
python -m http.server 8000
# 访问 http://localhost:8000
```

## 三、部署到 GitHub Pages

1. 新建 GitHub 仓库，例如 `billiards-agent`
2. 上传 `index.html`、`style.css`、`app.js`、`README.md` 到仓库根目录：
   ```bash
   git init
   git add .
   git commit -m "billiards trajectory prediction agent"
   git branch -M main
   git remote add origin https://github.com/你的用户名/billiards-agent.git
   git push -u origin main
   ```
3. 仓库 **Settings → Pages** → Source 选 `Deploy from a branch` → 分支 `main`、目录 `/ (root)` → Save
4. 稍候访问：`https://你的用户名.github.io/billiards-agent/`

## 四、关于跨域 (CORS)

浏览器直连 DashScope 若遇 `Failed to fetch` / CORS，可用 Serverless 函数（阿里云函数计算 / Vercel / Cloudflare Workers）做请求转发，将 API Key 置于后端。生产环境请勿在前端明文暴露 Key，Demo 的本地填写仅用于教学演示。

## 五、技术说明

- **假想球法（Ghost Ball）**：目标球进袋所需的母球接触点为目标球沿「目标球→袋口」反方向偏移 2R 处，据此确定瞄准线
- **切角**：母球来球方向与目标球前进方向的夹角，切角越大（越薄）越难进球，超过约 75° 极难
- **90° 分离规则**：母球撞击目标球后（无旋转情形）沿与目标球前进方向垂直的切线方向分离，用于走位预测
- **接口**：DashScope OpenAI 兼容模式 `https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions`，`stream: true` 流式返回，模型输出严格 JSON 供前端解析渲染

---

作业主题：**台球轨迹预测智能体（Demo 页面完整展示整套工作流）** · 大模型由阿里云百炼提供 · 部署于 GitHub Pages
