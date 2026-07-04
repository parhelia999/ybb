// ===== 台球轨迹预测智能体 · 前端逻辑 =====
// 大模型：阿里云百炼 Qwen（OpenAI 兼容模式）
// 工作流：场景解析 -> 几何物理建模 -> 大模型推理 -> 轨迹与结果输出

const API_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";
const $ = (id) => document.getElementById(id);
const KEY_STORE = "dashscope_api_key";

// ---- 球桌几何参数 ----
const W = 760, H = 400;      // 画布尺寸
const M = 34;                // 库边到袋口中心的边距
const R = 12;                // 球半径
const POCKET_R = 18;         // 袋口半径

// 六个袋口坐标
const POCKETS = [
  { x: M, y: M },            // 0 左上
  { x: W / 2, y: M - 4 },    // 1 中上
  { x: W - M, y: M },        // 2 右上
  { x: M, y: H - M },        // 3 左下
  { x: W / 2, y: H - M + 4 },// 4 中下
  { x: W - M, y: H - M },    // 5 右下
];

// 初始球位
let cue = { x: 230, y: 200 };
let obj = { x: 480, y: 175 };
let placeMode = "cue";

const canvas = $("table");
const ctx = canvas.getContext("2d");

// ---- 坐标换算（画布 CSS 尺寸 -> 内部坐标）----
function toCanvasCoord(evt) {
  const rect = canvas.getBoundingClientRect();
  const sx = canvas.width / rect.width;
  const sy = canvas.height / rect.height;
  const px = (evt.clientX - rect.left) * sx;
  const py = (evt.clientY - rect.top) * sy;
  return { x: px, y: py };
}
function clampInside(p) {
  const min = M + R, maxX = W - M - R, maxY = H - M - R;
  return { x: Math.max(min, Math.min(maxX, p.x)), y: Math.max(min, Math.min(maxY, p.y)) };
}

// ---- 向量工具 ----
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const len = (v) => Math.hypot(v.x, v.y);
const norm = (v) => { const l = len(v) || 1; return { x: v.x / l, y: v.y / l }; };
const dot = (a, b) => a.x * b.x + a.y * b.y;

// ---- 几何物理建模 ----
function computeGeometry() {
  const pocket = POCKETS[+$("pocket").value];
  const dOP = norm(sub(pocket, obj));               // 目标球->袋口方向
  const ghost = { x: obj.x - dOP.x * 2 * R, y: obj.y - dOP.y * 2 * R }; // 假想球位置
  const dCG = norm(sub(ghost, cue));                // 母球->假想球方向
  // 切角：母球来球方向 与 目标球前进方向 的夹角
  const cosCut = Math.max(-1, Math.min(1, dot(dCG, dOP)));
  const cutAngle = Math.acos(cosCut) * 180 / Math.PI;
  // 母球撞击后切线方向（90°分离，取与目标球方向垂直、偏向来球一侧）
  const tangent = { x: -dOP.y, y: dOP.x };
  if (dot(tangent, dCG) < 0) { tangent.x *= -1; tangent.y *= -1; }
  const distCue = len(sub(ghost, cue));
  const distObj = len(sub(pocket, obj));
  // 本地进球概率启发式（切角越小、距离越近越高）
  const angleFactor = Math.max(0, Math.cos(cutAngle * Math.PI / 180));
  const distFactor = Math.max(0.2, 1 - (distCue + distObj) / 1400);
  let potHeur = Math.round(angleFactor * distFactor * 100);
  potHeur = Math.max(2, Math.min(98, potHeur));
  return { pocket, dOP, ghost, dCG, cutAngle, tangent, distCue, distObj, potHeur };
}

// ---- 绘制球桌 ----
function drawTable(geo) {
  // 外框木边
  ctx.fillStyle = "#5a3a1e";
  roundRect(0, 0, W, H, 16); ctx.fill();
  // 台面
  ctx.fillStyle = "#0f8a4d";
  roundRect(M - 14, M - 14, W - 2 * (M - 14), H - 2 * (M - 14), 8); ctx.fill();
  // 台面网格纹理
  ctx.strokeStyle = "rgba(255,255,255,.04)";
  ctx.lineWidth = 1;
  for (let x = M; x < W - M; x += 40) { ctx.beginPath(); ctx.moveTo(x, M); ctx.lineTo(x, H - M); ctx.stroke(); }
  // 袋口
  ctx.fillStyle = "#0a0a0a";
  for (const p of POCKETS) { ctx.beginPath(); ctx.arc(p.x, p.y, POCKET_R, 0, Math.PI * 2); ctx.fill(); }

  if (geo) drawTrajectory(geo);
  drawBall(cue, "#f5f5f5", "母");
  drawBall(obj, "#e03b3b", "1");
}

function drawTrajectory(geo) {
  // 目标球 -> 袋口 路径
  dashedLine(obj, geo.pocket, "rgba(240,180,41,.9)", 2.5);
  // 母球 -> 假想球 瞄准线
  dashedLine(cue, geo.ghost, "rgba(255,255,255,.75)", 2);
  // 假想球轮廓
  ctx.strokeStyle = "rgba(255,255,255,.5)";
  ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(geo.ghost.x, geo.ghost.y, R, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // 母球撞击后切线（分离线）
  const t2 = { x: geo.ghost.x + geo.tangent.x * 70, y: geo.ghost.y + geo.tangent.y * 70 };
  dashedLine(geo.ghost, t2, "rgba(120,200,255,.7)", 1.8);
  // 高亮目标袋口
  ctx.strokeStyle = "var(--accent)"; ctx.strokeStyle = "#16c784";
  ctx.lineWidth = 3; ctx.beginPath();
  ctx.arc(geo.pocket.x, geo.pocket.y, POCKET_R + 3, 0, Math.PI * 2); ctx.stroke();
}

function drawBall(b, color, label) {
  const g = ctx.createRadialGradient(b.x - 4, b.y - 4, 2, b.x, b.y, R);
  g.addColorStop(0, "#ffffff"); g.addColorStop(0.25, color); g.addColorStop(1, shade(color, -40));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = color === "#f5f5f5" ? "#333" : "#fff";
  ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(label, b.x, b.y);
}

function dashedLine(a, b, color, w) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash([7, 5]);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.setLineDash([]);
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

function redraw() { drawTable(computeGeometry()); }

// ---- 交互 ----
canvas.addEventListener("pointerdown", (e) => {
  const p = clampInside(toCanvasCoord(e));
  if (placeMode === "cue") cue = p; else obj = p;
  redraw();
});
document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    placeMode = btn.dataset.mode;
  });
});
$("pocket").addEventListener("change", redraw);
$("power").addEventListener("input", () => { $("powerVal").textContent = $("power").value; });

window.addEventListener("DOMContentLoaded", () => {
  const saved = localStorage.getItem(KEY_STORE);
  if (saved) $("apiKey").value = saved;
  redraw();
});

// ---- 步骤控制 ----
function setStep(n, s) { const el = document.querySelector(`.step[data-step="${n}"]`); if (!el) return; el.classList.remove("active", "done"); if (s) el.classList.add(s); }
function resetSteps() { for (let i = 1; i <= 4; i++) setStep(i, ""); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- 提示词 ----
function buildMessages(geo) {
  const power = +$("power").value;
  const pocketNames = ["左上角袋", "中上袋", "右上角袋", "左下角袋", "中下袋", "右下角袋"];
  const sys = `你是一名专业的台球（斯诺克/中式八球）技术分析智能体。你需要基于给定的球桌几何数据，推理击球的可行性、进球概率、母球走位与技术建议。
必须只返回一个严格的 JSON 对象，不要包含任何多余文字或 markdown 代码块，格式如下：
{
  "pot_probability": 数字(0-100，进球概率),
  "result": "进球" 或 "未进" 或 "有风险",
  "cut_type": "如 直球/小角度切球/大角度薄球",
  "trajectory": "对母球与目标球运动轨迹的文字描述",
  "cue_position": "母球撞击后的走位预测",
  "tips": ["技术建议1", "技术建议2", "技术建议3"],
  "analysis": "综合技术分析（150字以内）"
}`;
  const user = `请分析以下台球击球场景（坐标单位为像素，球桌尺寸 ${W}x${H}，球半径 ${R}）：

母球位置：(${cue.x.toFixed(0)}, ${cue.y.toFixed(0)})
目标球位置：(${obj.x.toFixed(0)}, ${obj.y.toFixed(0)})
目标袋口：${pocketNames[+$("pocket").value]} 位于 (${geo.pocket.x.toFixed(0)}, ${geo.pocket.y.toFixed(0)})
击球力度：${power}/100

【几何建模结果】
假想球（Ghost Ball）位置：(${geo.ghost.x.toFixed(0)}, ${geo.ghost.y.toFixed(0)})
切角（母球来球方向与目标球前进方向夹角）：${geo.cutAngle.toFixed(1)}°
母球到假想球距离：${geo.distCue.toFixed(0)} px
目标球到袋口距离：${geo.distObj.toFixed(0)} px
本地启发式进球概率参考：${geo.potHeur}%

请综合以上几何与物理信息进行推理，返回预测 JSON。注意：切角越接近 0° 越容易进球，超过约 75° 则非常困难。`;
  return [{ role: "system", content: sys }, { role: "user", content: user }];
}

// ---- 调用大模型（流式）----
async function callQwen(apiKey, model, messages, onToken) {
  const resp = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
    body: JSON.stringify({ model, messages, stream: true, temperature: 0.4 }),
  });
  if (!resp.ok) { throw new Error(`HTTP ${resp.status}：${await resp.text()}`); }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let full = "", buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n"); buffer = parts.pop();
    for (const line of parts) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const data = t.slice(5).trim();
      if (data === "[DONE]") continue;
      try { const j = JSON.parse(data); const d = j.choices?.[0]?.delta?.content || ""; if (d) { full += d; onToken(d); } } catch (_) {}
    }
  }
  return full;
}
function extractJSON(text) {
  const s = text.indexOf("{"), e = text.lastIndexOf("}");
  if (s === -1 || e === -1) throw new Error("模型未返回有效 JSON");
  return JSON.parse(text.slice(s, e + 1));
}

// ---- 渲染结果 ----
function renderResult(geo, r) {
  const p = Math.max(0, Math.min(100, +r.pot_probability || geo.potHeur));
  const miss = /未进/.test(r.result || "");
  const tips = (r.tips || []).map((t) => `<li>${t}</li>`).join("");
  $("result").innerHTML = `
    <div class="prob-wrap">
      <div class="prob-top"><span>进球概率</span><span>${p}%</span></div>
      <div class="prob-bar"><div class="prob-fill" style="width:${p}%">${p >= 12 ? p + "%" : ""}</div></div>
    </div>
    <div class="verdict ${miss ? "miss" : ""}">🎯 预测结果：<b>${r.result || "-"}</b> ｜ 击球类型：${r.cut_type || "-"}</div>
    <div class="metric-grid">
      <div class="metric"><div class="k">切角</div><div class="v">${geo.cutAngle.toFixed(1)}°</div></div>
      <div class="metric"><div class="k">母球行程</div><div class="v">${geo.distCue.toFixed(0)}px</div></div>
      <div class="metric"><div class="k">目标球行程</div><div class="v">${geo.distObj.toFixed(0)}px</div></div>
    </div>
    <div class="reason-block"><h4>📐 运动轨迹</h4><p>${r.trajectory || "-"}</p></div>
    <div class="reason-block"><h4>⚪ 母球走位</h4><p>${r.cue_position || "-"}</p></div>
    <div class="reason-block"><h4>💡 技术建议</h4><ul>${tips || "<li>-</li>"}</ul></div>
    <div class="reason-block"><h4>🧠 综合分析</h4><p>${r.analysis || "-"}</p></div>
  `;
}

// ---- 主流程 ----
async function run() {
  const apiKey = $("apiKey").value.trim();
  const model = $("model").value;
  const btn = $("runBtn");
  if (!apiKey) { $("result").innerHTML = `<div class="error">请先填写 DashScope API Key（阿里云百炼控制台获取）。</div>`; return; }
  localStorage.setItem(KEY_STORE, apiKey);

  btn.disabled = true; btn.innerHTML = `<span class="spinner"></span>推理中...`;
  resetSteps();
  $("result").innerHTML = `<div class="stream-log" id="log">启动推理工作流...\n</div>`;
  const log = $("log");
  const append = (t) => { log.textContent += t; log.scrollTop = log.scrollHeight; };

  try {
    setStep(1, "active");
    append(`\n[1] 场景解析\n  母球(${cue.x.toFixed(0)},${cue.y.toFixed(0)}) 目标球(${obj.x.toFixed(0)},${obj.y.toFixed(0)})\n`);
    await sleep(450); setStep(1, "done");

    setStep(2, "active");
    const geo = computeGeometry();
    redraw();
    append(`\n[2] 几何物理建模\n  假想球=(${geo.ghost.x.toFixed(0)},${geo.ghost.y.toFixed(0)}) 切角=${geo.cutAngle.toFixed(1)}°\n  母球行程=${geo.distCue.toFixed(0)}px 目标球行程=${geo.distObj.toFixed(0)}px\n`);
    await sleep(550); setStep(2, "done");

    setStep(3, "active");
    append(`\n[3] 调用大模型 ${model} 推理...\n  `);
    const raw = await callQwen(apiKey, model, buildMessages(geo), (tok) => append(tok));
    setStep(3, "done");

    setStep(4, "active");
    append(`\n\n[4] 解析轨迹与结果...\n`);
    const parsed = extractJSON(raw);
    await sleep(350); setStep(4, "done");
    renderResult(geo, parsed);
  } catch (err) {
    let hint = "";
    if (String(err).includes("Failed to fetch")) hint = "<br/><small>提示：浏览器直连若出现跨域(CORS)错误，请参考 README 使用后端/代理转发。</small>";
    $("result").innerHTML = `<div class="error">❌ 推理失败：${err.message}${hint}</div>`;
    resetSteps();
  } finally {
    btn.disabled = false; btn.innerHTML = `🎯 开始轨迹推理`;
  }
}

$("runBtn").addEventListener("click", run);
