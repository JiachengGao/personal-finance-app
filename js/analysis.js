import {
  getTransactions,
  getBudgets,
  getAccounts,
  getGoals
} from "./storage.js";
import { renderBudget } from "./budget.js";
import { money } from "./transactions.js";

export function calculateMonthlyData(month) {
  let incomeCents = 0;
  let expenseCents = 0;
  const categories = {};

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return { incomeCents, expenseCents, balanceCents: 0, categories };
  }

  getTransactions().forEach(transaction => {
    if (typeof transaction.date !== "string" ||
        transaction.date.slice(0, 7) !== month) {
      return;
    }

    if (transaction.type === "income") {
      incomeCents += transaction.cents;
    } else {
      expenseCents += transaction.cents;
      categories[transaction.category] =
        (categories[transaction.category] || 0) + transaction.cents;
    }
  });

  return {
    incomeCents,
    expenseCents,
    balanceCents: incomeCents - expenseCents,
    categories
  };
}

export function updateMonthlyAnalysis() {
  const month = document.getElementById("month").value;
  const data = calculateMonthlyData(month);

  document.getElementById("income").textContent =
    money(data.incomeCents);
  document.getElementById("expense").textContent =
    money(data.expenseCents);

  const balance = document.getElementById("balance");
  balance.textContent = "$" + money(data.balanceCents);
  balance.style.color =
    data.balanceCents < 0 ? "#dc2626" : "#16a34a";

  const categoryList = document.getElementById("categoryList");
  categoryList.replaceChildren();
  const entries = Object.entries(data.categories)
    .sort((a, b) => b[1] - a[1]);

  if (entries.length === 0) {
    const li = document.createElement("li");
    li.textContent = "本月暂无分类支出";
    categoryList.appendChild(li);
  }

  entries.forEach(([name, cents]) => {
    const li = document.createElement("li");
    li.textContent = `${name}：$${money(cents)}`;
    categoryList.appendChild(li);
  });

  renderBudget(data.expenseCents);
  return data;
}

export function generateAIReport() {
  const selectedMonth = document.getElementById("month").value;

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth)) {
    document.getElementById("aiReport").value =
      "请选择有效月份后再生成财务报告。";
    return;
  }

  const transactions = getTransactions().filter(transaction =>
    typeof transaction.date === "string" &&
    transaction.date.slice(0, 7) === selectedMonth
  );

  let incomeCents = 0;
  let expenseCents = 0;
  const categories = {};

  transactions.forEach(transaction => {
    if (transaction.type === "income") {
      incomeCents += transaction.cents;
    } else {
      expenseCents += transaction.cents;
      categories[transaction.category] =
        (categories[transaction.category] || 0) + transaction.cents;
    }
  });

  const balanceCents = incomeCents - expenseCents;
  const budgetCents = getBudgets()[selectedMonth];
  const categorySummary = Object.entries(categories)
    .sort((a, b) => b[1] - a[1])
    .map(([category, cents]) =>
      `${category}: $${(cents / 100).toFixed(2)}`
    )
    .join("\n");
  const budgetText = budgetCents === undefined
    ? "未设置"
    : `$${(budgetCents / 100).toFixed(2)}`;

  document.getElementById("aiReport").value = `
你是一名个人财务预算分析助手。

请根据下面的财务数据，帮助我分析消费习惯。

分析月份：${selectedMonth}
总收入：$${(incomeCents / 100).toFixed(2)}
总支出：$${(expenseCents / 100).toFixed(2)}
月度结余：$${(balanceCents / 100).toFixed(2)}
月度预算：${budgetText}

消费分类：
${categorySummary || "本月没有支出记录"}

请帮我完成以下分析：
1. 总结这个月的财务状况。
2. 计算储蓄率（结余除以收入）。如果收入为零，请说明无法计算。
3. 找出支出最多的类别。
4. 指出可能需要关注的消费类别。
5. 根据这些数据，提出三个具体的预算优化建议。
6. 如果数据不足，请明确说明，不要猜测。

请用中文回答。
注意：这些数据不包含我的全部资产和负债，
所以不要直接作出投资或贷款决策。
`;
}

export function updateFinalSummary() {
  const month = document.getElementById("month").value;
  const data = calculateMonthlyData(month);
  const budget = getBudgets()[month];
  const accounts = getAccounts();
  const goals = getGoals();
  const summary = document.getElementById("finalSummary");

  const accountTotal = accounts.reduce(
    (total, account) =>
      account.type === "credit"
        ? total - account.balanceCents
        : total + account.balanceCents,
    0
  );
  const goalProgress = goals.map(goal =>
    `${goal.name}: ${goal.targetCents === 0
      ? "0"
      : Math.min(100, Math.round(goal.savedCents / goal.targetCents * 100))}%`
  ).join("；");

  summary.replaceChildren();
  const monthParagraph = document.createElement("p");
  const monthStrong = document.createElement("strong");
  monthStrong.textContent = month;
  monthParagraph.appendChild(monthStrong);

  const totalsParagraph = document.createElement("p");
  totalsParagraph.textContent =
    `收入：$${money(data.incomeCents)} | ` +
    `支出：$${money(data.expenseCents)} | ` +
    `结余：$${money(data.balanceCents)}`;

  const budgetParagraph = document.createElement("p");
  budgetParagraph.textContent = budget === undefined
    ? "预算：尚未设置"
    : `预算：$${money(budget)}，剩余 $${money(budget - data.expenseCents)}`;

  const accountParagraph = document.createElement("p");
  accountParagraph.textContent =
    `账户净余额：$${money(accountTotal)}`;

  const goalParagraph = document.createElement("p");
  goalParagraph.textContent =
    `储蓄目标：${goalProgress || "尚无目标"}`;

  summary.append(
    monthParagraph,
    totalsParagraph,
    budgetParagraph,
    accountParagraph,
    goalParagraph
  );
}
