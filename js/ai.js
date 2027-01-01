import { generateAIReport } from "./analysis.js";

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/" +
  "gemini-2.5-flash:generateContent";

export async function generateDirectAiAnalysis() {
  const keyInput = document.getElementById("aiApiKey");
  const result = document.getElementById("aiResult");
  let prompt = document.getElementById("aiReport").value;
  const apiKey = keyInput.value.trim();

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
