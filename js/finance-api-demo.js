import { calculateMonthlyData } from "./analysis.js";

const button =
  document.getElementById("analyzeDemoButton");

const output =
  document.getElementById("analyzeDemoResult");

button.addEventListener("click", async () => {

  button.disabled = true;
  output.textContent = "正在分析当前月份的财务数据...";

  const selectedMonth =
    document.getElementById("month").value;

  const monthlyData =
    calculateMonthlyData(selectedMonth);

  const demoData = {
    incomeCents: monthlyData.incomeCents,
    expenseCents: monthlyData.expenseCents
  };

  try {

    const response = await fetch(
      "http://127.0.0.1:3000/api/analyze-demo",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(demoData)
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const result = await response.json();

    output.textContent = [
      `收入：$${result.income}`,
      `支出：$${result.expense}`,
      `结余：$${result.balance}`,
      `储蓄率：${result.savingsRate === null
        ? "无法计算"
        : result.savingsRate + "%"}`
    ].join("\n");

  } catch (error) {

    console.error(error);

    output.textContent =
      "分析失败，请检查后端连接和服务器日志。";

  } finally {
    button.disabled = false;
  }

});