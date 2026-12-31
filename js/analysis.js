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
  const savingsAccounts = getAccounts()
    .filter(account => account.type === "savings");
  const estimatedInterestCents = savingsAccounts.reduce(
    (total, account) =>
      total + Math.round(
        account.balanceCents * account.aprBasisPoints / 120000
      ),
    0
  );
  const incomeIncludingEstimatedInterestCents =
      incomeCents + estimatedInterestCents;
  const balanceIncludingEstimatedInterestCents =
      incomeIncludingEstimatedInterestCents - expenseCents;
  const accountSummary = savingsAccounts
    .map(account => {
      const monthlyInterestCents = Math.round(
        account.balanceCents * account.aprBasisPoints / 120000
      );
      return `${account.name}: 余额 $${money(account.balanceCents)}，` +
        `APR ${(account.aprBasisPoints / 100).toFixed(2)}%，` +
        `预计月利息收入 $${money(monthlyInterestCents)}`;
    })
    .join("\n");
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
总收入（含交易收入）：$${(incomeCents / 100).toFixed(2)}
含预计储蓄利息的收入：$${(incomeIncludingEstimatedInterestCents / 100).toFixed(2)}
总支出：$${(expenseCents / 100).toFixed(2)}
月度结余（交易）：$${(balanceCents / 100).toFixed(2)}
含预计储蓄利息的结余：$${(balanceIncludingEstimatedInterestCents / 100).toFixed(2)}
月度预算：${budgetText}
预计储蓄账户月利息收入：$${(estimatedInterestCents / 100).toFixed(2)}

储蓄账户：
${accountSummary || "未设置储蓄账户"}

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
