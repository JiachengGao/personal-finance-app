const API_URL = "http://127.0.0.1:3000/api/health";

const statusElement =
  document.getElementById("backendStatus");

const checkButton =
  document.getElementById("checkBackendButton");

async function checkBackendConnection() {

  statusElement.textContent = "🟡 正在检查连接...";
  statusElement.style.color = "#ca8a04";

  checkButton.disabled = true;

  try {

    const response = await fetch(API_URL, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (data.status !== "ok") {
      throw new Error("服务器返回异常状态");
    }

    statusElement.textContent = "🟢 后端运行正常";
    statusElement.style.color = "#16a34a";

  } catch (error) {

    console.error("Backend connection error:", error);

    statusElement.textContent = "🔴 后端连接失败";
    statusElement.style.color = "#dc2626";

  } finally {

    checkButton.disabled = false;

  }

}

checkButton.addEventListener(
  "click",
  checkBackendConnection
);

// 打开页面时自动检测一次
checkBackendConnection();