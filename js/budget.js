import { getBudgets, save } from "./storage.js";
import { money } from "./transactions.js";

export function saveBudget(onChanged) {
  const month = document.getElementById("month").value;
  const raw = document.getElementById("budget").value.trim();
  const amount = Number(raw);
  const cents = Math.round(amount * 100);

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !raw ||
      !Number.isFinite(amount) || amount < 0 ||
      !Number.isSafeInteger(cents) ||
      Math.abs(amount * 100 - cents) > 0.000001 ||
      cents > 100000000000) {
    alert("请输入有效的月份和预算金额");
    return;
  }

  getBudgets()[month] = cents;
  save();
  onChanged();
}

export function renderBudget(expenseCents) {
  const month = document.getElementById("month").value;
  const budget = getBudgets()[month];
  const budgetInput = document.getElementById("budget");
  const remaining = document.getElementById("remaining");
  budgetInput.value = budget === undefined ? "" : money(budget);

  if (budget === undefined) {
    remaining.textContent = "尚未设置";
    remaining.style.color = "";
  } else {
    const balance = budget - expenseCents;
    remaining.textContent = "$" + money(balance);
    remaining.style.color =
      balance < 0 ? "#dc2626" : "#16a34a";
  }
}
