import { generateAIReport } from "./analysis.js";

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/" +
  "gemini-3.5-flash-lite:generateContent";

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

let mediaRecorder = null;
let voiceChunks = [];
let voiceTimer = null;

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function parseRecordedVoice(blob, mimeType, apiKey) {
  const status = document.getElementById("voiceTransactionStatus");
  const button = document.getElementById("voiceTransactionButton");
  status.textContent = "正在将录音发送给 Google Gemini...";
  button.disabled = true;

  try {
    const audioBase64 = await blobToBase64(blob);
    const today = getTodayDate();
    const prompt = `
将这段语音转换为一个个人财务操作。
今天日期：${today}
允许类别：餐饮,住房,交通,购物,娱乐,教育,工资,其他
允许交易类型：income,expense
允许操作类型：transaction,account,recurring
只返回 JSON，不要 Markdown：
{"operation":"transaction","date":"YYYY-MM-DD","type":"expense","item":"简短项目","category":"餐饮","cents":2000}
或者储蓄账户：
{"operation":"account","name":"账户名","type":"savings","balanceCents":500000,"aprBasisPoints":250}
或者定期支出：
{"operation":"recurring","name":"房租","type":"expense","amountCents":200000,"category":"住房","frequency":"monthly","startDate":"YYYY-MM-DD"}
金额必须转换为整数美分。
"spent"/"花了"表示 expense；收入、工资、收到表示 income。
“储蓄账户”“存入储蓄账户”使用 account。
“定期支出”“每月支付”“每年支付”使用 recurring。
日期没有明确说明时使用今天日期。
`;
    const response = await fetch(GEMINI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: prompt },
            {
              inline_data: {
                mime_type: mimeType,
                data: audioBase64
              }
            }
          ]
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

    const text = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("\n")
      ?.trim();
    const parsed = JSON.parse(text.replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, ""));
    if (parsed.operation === "account") {
      applyVoiceAccount(parsed);
      status.textContent =
        "语音已解析，请确认账户表单，然后点击“添加账户”。";
      return;
    }
    if (parsed.operation === "recurring") {
      applyVoiceRecurring(parsed);
      status.textContent =
        "语音已解析，请确认定期交易表单，然后点击“添加定期交易”。";
      return;
    }
    if (parsed.operation !== "transaction") {
      throw new Error("不支持的语音操作");
    }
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
      "录音已解析，请确认表单中的交易，然后点击“添加记录”。";
  } catch (error) {
    console.error("Recorded voice transaction failed:", error);
    status.textContent = `语音交易解析失败：${error.message}`;
  } finally {
    button.disabled = false;
    button.textContent = "🎤 用语音添加交易";
  }
}

function applyVoiceAccount(parsed) {
  const validApr = Number.isSafeInteger(parsed.aprBasisPoints) &&
    parsed.aprBasisPoints >= 0 &&
    parsed.aprBasisPoints <= 100000;
  const validBalance = Number.isSafeInteger(parsed.balanceCents) &&
    parsed.balanceCents >= 0 &&
    parsed.balanceCents <= 100000000000;

  if (typeof parsed.name !== "string" || !parsed.name.trim() ||
      parsed.type !== "savings" || !validApr || !validBalance) {
    throw new Error("AI 返回的储蓄账户格式无效");
  }

  document.getElementById("newAccountName").value = parsed.name;
  document.getElementById("newAccountType").value = "savings";
  document.getElementById("newAccountBalance").value =
    (parsed.balanceCents / 100).toFixed(2);
  document.getElementById("newAccountApr").value =
    (parsed.aprBasisPoints / 100).toFixed(2);
}

function applyVoiceRecurring(parsed) {
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.startDate);
  const validAmount = Number.isSafeInteger(parsed.amountCents) &&
    parsed.amountCents > 0;
  const validFrequency =
    ["monthly", "semiannual", "annual"].includes(parsed.frequency);
  const validCategory =
    ["餐饮", "住房", "交通", "购物", "娱乐", "教育", "工资", "其他"]
      .includes(parsed.category);

  if (typeof parsed.name !== "string" || !parsed.name.trim() ||
      !["income", "expense"].includes(parsed.type) ||
      !validDate || !validAmount || !validFrequency || !validCategory) {
    throw new Error("AI 返回的定期交易格式无效");
  }

  document.getElementById("recurringName").value = parsed.name;
  document.getElementById("recurringType").value = parsed.type;
  document.getElementById("recurringAmount").value =
    (parsed.amountCents / 100).toFixed(2);
  document.getElementById("recurringCategory").value = parsed.category;
  document.getElementById("recurringFrequency").value = parsed.frequency;
  document.getElementById("recurringStartDate").value = parsed.startDate;
}

export async function startVoiceTransaction() {
  const status = document.getElementById("voiceTransactionStatus");
  const button = document.getElementById("voiceTransactionButton");
  const apiKey = getApiKey();

  if (!apiKey) {
    status.textContent =
      "请先在 AI 财务分析助手中输入 Google Gemini API Key。";
    return;
  }

  if (mediaRecorder && mediaRecorder.state === "recording") {
    mediaRecorder.stop();
    button.textContent = "正在处理录音...";
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia ||
      !window.MediaRecorder) {
    status.textContent = "当前浏览器不支持麦克风录音。";
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true
    });
    const supportedType = [
      "audio/mp4",
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/ogg"
    ].find(type => MediaRecorder.isTypeSupported(type));
    mediaRecorder = supportedType
      ? new MediaRecorder(stream, { mimeType: supportedType })
      : new MediaRecorder(stream);
    voiceChunks = [];
    mediaRecorder.addEventListener("dataavailable", event => {
      if (event.data.size > 0) voiceChunks.push(event.data);
    });
    mediaRecorder.addEventListener("stop", () => {
      window.clearTimeout(voiceTimer);
      voiceTimer = null;
      stream.getTracks().forEach(track => track.stop());
      const mimeType =
        mediaRecorder.mimeType || supportedType || "audio/webm";
      const blob = new Blob(voiceChunks, { type: mimeType });
      parseRecordedVoice(blob, mimeType, apiKey);
    });
    mediaRecorder.start();
    button.textContent = "⏹ 停止录音并解析";
    status.textContent = "正在录音，请说出交易，然后再次点击按钮停止。";
    voiceTimer = window.setTimeout(() => {
      if (mediaRecorder?.state === "recording") {
        mediaRecorder.stop();
        button.textContent = "正在处理录音...";
      }
    }, 15000);
  } catch (error) {
    status.textContent =
      `无法启动麦克风：${error.message}。请检查浏览器或 iOS 麦克风权限。`;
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
