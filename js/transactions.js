import { getTransactions, save, validDate } from "./storage.js";
import { showToast } from "./toast.js";

export function money(cents) {
  return (cents / 100).toFixed(2);
}

export function addTransaction(onChanged) {
  const date = document.getElementById("date").value;
  const type = document.getElementById("type").value;
  const item = document.getElementById("item").value.trim();
  const category = document.getElementById("category").value;
  const raw = document.getElementById("amount").value.trim();
  const amount = Number(raw);
  const cents = Math.round(amount * 100);

  if (!validDate(date) || !item || !raw || !Number.isFinite(amount) ||
      amount <= 0 || !Number.isSafeInteger(cents) ||
      Math.abs(amount * 100 - cents) > 0.000001 ||
      cents > 100000000000) {
    alert("请填写有效的日期、项目及金额（最多两位小数）");
    return;
  }

  getTransactions().push({ date, type, item, category, cents });
  save();
  onChanged();
  document.getElementById("item").value = "";
  document.getElementById("amount").value = "";
}

export function deleteTransaction(index, onChanged) {
  const removed = getTransactions().splice(index, 1)[0];
  save();
  onChanged();
  showToast("交易已删除", "撤销", () => {
    getTransactions().splice(index, 0, removed);
    save();
    onChanged();
  });
}

export function renderTransactions(onChanged) {
  const month = document.getElementById("month").value;
  const list = document.getElementById("transactionList");
  list.replaceChildren();

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return;

  getTransactions().forEach((transaction, index) => {
    const inMonth = typeof transaction.date === "string" &&
      transaction.date.slice(0, 7) === month;
    if (!inMonth && transaction.date !== undefined) return;

    const li = document.createElement("li");
    const text = document.createElement("span");
    text.textContent =
      `${transaction.date || "日期未指定"} | ` +
      `${transaction.type === "income" ? "收入" : "支出"} | ` +
      `${transaction.item} | ` +
      `${transaction.category} | $${money(transaction.cents)} `;
    text.style.color =
      transaction.type === "income" ? "#16a34a" : "#dc2626";

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "删除";
    button.style.background = "#dc2626";
    button.style.marginLeft = "10px";
    button.addEventListener("click", () =>
      deleteTransaction(index, onChanged)
    );
    li.append(text, button);
    list.appendChild(li);
  });
}
