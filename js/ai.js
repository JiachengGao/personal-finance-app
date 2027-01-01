import { generateAIReport } from "./analysis.js";

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/" +
  "gemini-2.5-flash:generateContent";

function getApiKey() {
  return document.getElementById("aiApiKey").value.trim();
}

function getTodayDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function requestGemini(prompt, apiKey) {
  const response = await fetch(GEMINI_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    body: JSON.stringify({
      contents: [{
        parts: [{ text: prompt }]
      }],
      generationConfig: {
        responseMimeType: "application/json"
      }
    })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || `HTTP ${response.status}`);
  }
  return data.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("\n")
    ?.trim();
}

export function startVoiceTransaction() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  const status = document.getElementById("voiceTransactionStatus");
  const apiKey = getApiKey();

  if (!SpeechRecognition) {
    status.textContent = "当前浏览器不支持语音识别。";
    return;
  }
  if (!apiKey) {
    status.textContent =
      "请先在 AI 财务分析助手中输入 Google Gemini API Key。";
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "zh-CN";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;
  status.textContent = "正在听，请说出交易，例如：我花了20美元吃饭";

  let finished = false;

  recognition.addEventListener("result", async event => {
    finished = true;
    const transcript = event.results[0][0].transcript.trim();
    status.textContent = `识别到：${transcript}`;
    await parseVoiceTransaction(transcript, apiKey);
  });
  recognition.addEventListener("error", event => {
    finished = true;
    const messages = {
      aborted: "语音识别被中止。请保持页面前台，授予麦克风权限后重试。",
      notallowed: "麦克风权限被拒绝，请在浏览器或 iOS 设置中允许麦克风。",
      servicenotallowed: "浏览器不允许语音识别服务，请检查 iOS Safari 设置。",
      network: "语音识别需要网络连接，请检查网络后重试。",
      noSpeech: "未检测到语音，请靠近麦克风并重试。",
      audioCapture: "无法使用麦克风，请检查麦克风是否被占用。",
      noMatch: "未能识别语音，请清楚地重试。",
      unsupported: "当前浏览器不支持语音识别。"
    };
    status.textContent =
      `语音识别失败：${messages[event.error] || event.error}`;
  });
  recognition.addEventListener("end", () => {
    if (!finished && status.textContent.startsWith("正在听")) {
      status.textContent = "未识别到语音，请重试。";
    }
  });
  try {
    recognition.start();
  } catch (error) {
    status.textContent = `无法启动语音识别：${error.message}`;
  }
}

async function parseVoiceTransaction(transcript, apiKey) {
  const status = document.getElementById("voiceTransactionStatus");
  const today = getTodayDate();
  const prompt = `
将下面的中文或英文语音内容转换为一个个人财务交易。
今天日期：${today}
允许类别：餐饮,住房,交通,购物,娱乐,教育,工资,其他
允许交易类型：income,expense
只返回 JSON，不要 Markdown：
{"date":"YYYY-MM-DD","type":"expense","item":"简短项目","category":"餐饮","cents":2000}
金额必须转换为整数美分。
"spent"/"花了"表示 expense；收入、工资、收到表示 income。
日期没有明确说明时使用今天日期。
语音：${transcript}
`;

  try {
    status.textContent = "正在解析语音交易...";
    const text = await requestGemini(prompt, apiKey);
    const parsed = JSON.parse(text.replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, ""));
    const categorySelect = document.getElementById("category");
    const validCategories = Array.from(categorySelect.options)
      .map(option => option.value);
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.date);
    const validCents = Number.isSafeInteger(parsed.cents) &&
      parsed.cents > 0;

    if (!validDate || !["income", "expense"].includes(parsed.type) ||
        !validCents || !validCategories.includes(parsed.category) ||
        typeof parsed.item !== "string" || !parsed.item.trim()) {
      throw new Error("AI 返回的交易格式无效");
    }

    document.getElementById("date").value = parsed.date;
    document.getElementById("type").value = parsed.type;
    document.getElementById("item").value = parsed.item;
    document.getElementById("category").value = parsed.category;
    document.getElementById("amount").value =
      (parsed.cents / 100).toFixed(2);
    status.textContent =
      "语音已解析，请确认表单中的交易，然后点击“添加记录”。";
  } catch (error) {
    console.error("Voice transaction parsing failed:", error);
    status.textContent = `语音交易解析失败：${error.message}`;
  }
}

export async function generateDirectAiAnalysis() {
  const keyInput = document.getElementById("aiApiKey");
  const result = document.getElementById("aiResult");
  let prompt = document.getElementById("aiReport").value;
  const apiKey = getApiKey();

  if (!apiKey) {
    result.textContent = "请先输入 Google Gemini API Key。";
    return;
  }

  if (!prompt) {
    generateAIReport();
    prompt = document.getElementById("aiReport").value;
  }

  const button = document.getElementById("aiDirectButton");
  button.disabled = true;
  result.textContent = "正在请求 Google Gemini...";

  try {
    const response = await fetch(GEMINI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }]
      })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || `HTTP ${response.status}`);
    }

    const text = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("\n")
      ?.trim();
    result.textContent = text || "AI 未返回可用分析。";
  } catch (error) {
    console.error("Gemini request failed:", error);
    result.textContent = `AI 分析失败：${error.message}`;
  } finally {
    button.disabled = false;
  }
}
