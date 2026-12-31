import {
  getAccounts,
  setAccounts,
  getGoals,
  setGoals,
  getRecurring,
  setRecurring,
  getBudgets,
  getTransactions,
  save,
  validDate
} from "./storage.js";
import { calculateMonthlyData } from "./analysis.js";
import { showToast } from "./toast.js";

export { showToast };

export function initTheme() {
  let saved = "light";
  try {
    saved = localStorage.getItem("personalFinance_theme") || "light";
  } catch (error) {
    saved = "light";
  }

  applyTheme(saved);
  updateThemeButton();

  document.getElementById("themeToggle")
    .addEventListener("click", () => {
      const nextTheme =
        document.documentElement.dataset.theme === "dark"
          ? "light"
          : "dark";
      applyTheme(nextTheme);
      try {
        localStorage.setItem("personalFinance_theme", nextTheme);
      } catch (error) {
        showToast("主题已切换，但无法保存偏好");
      }
      updateThemeButton();
    });
}

function updateThemeButton() {
  const button = document.getElementById("themeToggle");
  document.getElementById("themeToggle").textContent =
    document.documentElement.dataset.theme === "dark" ? "☀️" : "🌙";
  button.setAttribute(
    "aria-pressed",
    document.documentElement.dataset.theme === "dark"
      ? "true"
      : "false"
  );
}

function applyTheme(theme) {
  document.documentElement.dataset.theme =
    theme === "dark" ? "dark" : "light";
  document.body.classList.toggle(
    "dark",
    theme === "dark"
  );
}

export function filterTransactions() {
  const query =
    document.getElementById("transactionSearch").value.trim().toLowerCase();
  const type =
    document.getElementById("transactionTypeFilter").value;
  const month = document.getElementById("month").value;

  document.querySelectorAll("#transactionList li")
    .forEach(li => {
      const text = li.textContent.toLowerCase();
      const matchesQuery = !query || text.includes(query);
      const matchesType =
        type === "all" ||
        (type === "income" && text.includes("收入")) ||
        (type === "expense" && text.includes("支出"));
      li.hidden = !(matchesQuery && matchesType);
    });
}

export function drawExpenseChart() {
  const canvas = document.getElementById("expenseChart");
  const context = canvas.getContext("2d");
  const containerWidth = canvas.parentElement.clientWidth - 24;
  const width = Math.max(280, containerWidth);
  const height = 220;
  canvas.width = width;
  canvas.height = height;
  context.clearRect(0, 0, width, height);

  const monthValue = document.getElementById("month").value;
  const [year, month] = monthValue.split("-").map(Number);
  const values = [];
  const labels = [];

  for (let index = 5; index >= 0; index -= 1) {
    const date = new Date(year, month - 1 - index, 1);
    const key =
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    labels.push(key);
    values.push(calculateMonthlyData(key).expenseCents);
  }

  const max = Math.max(...values, 1);
  const chartHeight = height - 35;
  const barWidth = (width - 40) / values.length - 10;

  context.font = "12px Arial";
  context.textAlign = "center";
  context.fillStyle =
    document.body.classList.contains("dark") ? "#e5e7eb" : "#243447";

  values.forEach((value, index) => {
    const barHeight = (value / max) * chartHeight;
    const x = 20 + index * ((width - 40) / values.length);
    const y = chartHeight - barHeight;
    context.fillStyle = "#2563eb";
    context.fillRect(x, y, barWidth, barHeight);
    context.fillStyle =
      document.body.classList.contains("dark") ? "#e5e7eb" : "#243447";
    context.fillText(labels[index], x + barWidth / 2, height - 8);
  });

  const chartText = document.getElementById("expenseChartText");
  chartText.textContent = labels.map((label, index) =>
    `${label}: $${(values[index] / 100).toFixed(2)}`
  ).join(" | ");
}

export function renderBudgetAlert(expenseCents) {
  const month = document.getElementById("month").value;
  const budget = getBudgets()[month];
  const alert = document.getElementById("budgetAlert");

  if (budget === undefined) {
    alert.textContent = "尚未设置本月预算。";
    alert.className = "budget-alert";
  } else {
    const remaining = budget - expenseCents;
    const ratio = budget === 0 ? 1 : expenseCents / budget;

    if (remaining < 0) {
      alert.textContent =
        `预算已超支 $${(Math.abs(remaining) / 100).toFixed(2)}。`;
      alert.className = "budget-alert budget-alert-danger";
    } else if (ratio >= 0.8) {
      alert.textContent =
        `预算只剩 ${(remaining / 100).toFixed(2)}，已使用超过 80%。`;
      alert.className = "budget-alert budget-alert-warning";
    } else {
      alert.textContent =
        `预算状态正常，剩余 ${(remaining / 100).toFixed(2)}。`;
      alert.className = "budget-alert";
    }
  }
}

export function renderAccounts() {
  const list = document.getElementById("accountList");
  list.replaceChildren();

  getAccounts().forEach((account, index) => {
    const li = document.createElement("li");
    const aprText = account.type === "savings"
      ? ` | APR ${(account.aprBasisPoints || 0) / 100}%`
      : "";
    li.textContent =
      `${account.name} | ${account.type === "savings" ? "储蓄" :
        account.type === "checking" ? "活期" : "信用卡"} | ` +
      `$${(account.balanceCents / 100).toFixed(2)}${aprText} `;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "删除";
    button.setAttribute("aria-label", `删除账户 ${account.name}`);
    button.addEventListener("click", () => {
      const removed = getAccounts().splice(index, 1)[0];
      save();
      renderAccounts();
      showToast("账户已删除", "撤销", () => {
        getAccounts().splice(index, 0, removed);
        save();
        renderAccounts();
      });
    });
    li.appendChild(button);
    list.appendChild(li);
  });
}

export function addAccount() {
  const name = document.getElementById("newAccountName").value.trim();
  const balanceText =
    document.getElementById("newAccountBalance").value.trim();
  const type = document.getElementById("newAccountType").value;
  const aprText =
    document.getElementById("newAccountApr").value.trim();
  const apr = Number(aprText || 0);
  const aprBasisPoints = Math.round(apr * 100);
  const balance = Number(balanceText);
  const balanceCents = Math.round(balance * 100);

  if (!name || !balanceText || !Number.isFinite(balance) ||
      balance < 0 || !Number.isSafeInteger(balanceCents) ||
      balanceCents > 100000000000 ||
      Math.abs(balance * 100 - balanceCents) > 0.000001 ||
      !Number.isSafeInteger(aprBasisPoints) ||
      aprBasisPoints < 0 ||
      aprBasisPoints > 100000 ||
      Math.abs(apr * 100 - aprBasisPoints) > 0.000001) {
    showToast("请输入有效的账户名称和余额");
    return;
  }

  getAccounts().push({
    name,
    type,
    balanceCents,
    aprBasisPoints: type === "savings" ? aprBasisPoints : 0
  });
  save();
  renderAccounts();
  document.getElementById("newAccountName").value = "";
  document.getElementById("newAccountBalance").value = "";
  showToast("账户已添加");
}

export function renderGoals() {
  const list = document.getElementById("goalList");
  list.replaceChildren();

  getGoals().forEach((goal, index) => {
    const percent = goal.targetCents === 0
      ? 0
      : Math.min(100, Math.round(goal.savedCents / goal.targetCents * 100));
    const li = document.createElement("li");
    li.textContent =
      `${goal.name}: $${(goal.savedCents / 100).toFixed(2)} / ` +
      `$${(goal.targetCents / 100).toFixed(2)} (${percent}%)`;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "删除";
    button.setAttribute("aria-label", `删除储蓄目标 ${goal.name}`);
    button.addEventListener("click", () => {
      const removed = getGoals().splice(index, 1)[0];
      save();
      renderGoals();
      showToast("目标已删除", "撤销", () => {
        getGoals().splice(index, 0, removed);
        save();
        renderGoals();
      });
    });
    li.appendChild(button);
    list.appendChild(li);
  });
}

export function saveGoal() {
  const name = document.getElementById("goalName").value.trim();
  const targetText = document.getElementById("goalTarget").value.trim();
  const savedText = document.getElementById("goalSaved").value.trim();
  const targetCents = Math.round(Number(targetText) * 100);
  const savedCents = Math.round(Number(savedText || 0) * 100);

  if (!name || !targetText || targetCents <= 0 ||
      savedCents < 0 || !Number.isSafeInteger(targetCents) ||
      !Number.isSafeInteger(savedCents)) {
    showToast("请输入有效的目标名称、目标金额和已储蓄金额");
    return;
  }

  getGoals().push({ name, targetCents, savedCents });
  save();
  renderGoals();
  document.getElementById("goalName").value = "";
  document.getElementById("goalTarget").value = "";
  document.getElementById("goalSaved").value = "";
  showToast("储蓄目标已保存");
}

export function renderRecurring() {
  const list = document.getElementById("recurringList");
  list.replaceChildren();

  getRecurring().forEach((item, index) => {
    const li = document.createElement("li");
    li.id = `recurring-${index}`;
    const frequencyLabel = {
      monthly: "每月一次",
      semiannual: "每半年一次",
      annual: "每年一次"
    }[item.frequency || "monthly"];
    const startDate = item.startDate ||
      (item.startMonth ? `${item.startMonth}-${String(item.day || 1).padStart(2, "0")}` : "");
    li.textContent =
      `${item.name} | ${item.type} | $${(item.amountCents / 100).toFixed(2)} | ` +
      `${item.category} | ${frequencyLabel} | ` +
      `${startDate ? startDate + " 开始" : ""}`;

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "编辑";
    editButton.style.marginLeft = "10px";
    editButton.addEventListener("click", () =>
      editRecurring(index)
    );

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "删除";
    deleteButton.style.marginLeft = "8px";
    deleteButton.style.background = "#dc2626";
    deleteButton.addEventListener("click", () => {
      const removed = getRecurring().splice(index, 1)[0];
      save();
      renderRecurring();
      showToast("定期交易已删除", "撤销", () => {
        getRecurring().splice(index, 0, removed);
        save();
        renderRecurring();
      });
    });
    li.append(editButton, deleteButton);
    list.appendChild(li);
  });
}

export function editRecurring(index) {
  const li = document.getElementById(`recurring-${index}`);
  const item = getRecurring()[index];
  if (!li || !item) return;

  li.replaceChildren();
  li.classList.add("editable-record");

  const nameInput = document.createElement("input");
  nameInput.value = item.name;

  const typeSelect = document.createElement("select");
  [["expense", "支出"], ["income", "收入"]].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = item.type === value;
    typeSelect.appendChild(option);
  });

  const amountInput = document.createElement("input");
  amountInput.type = "number";
  amountInput.min = "0.01";
  amountInput.step = "0.01";
  amountInput.value = (item.amountCents / 100).toFixed(2);

  const categorySelect = document.createElement("select");
  ["餐饮", "住房", "交通", "购物", "娱乐", "教育", "工资", "其他"]
    .forEach(category => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      option.selected = item.category === category;
      categorySelect.appendChild(option);
    });

  const frequencySelect = document.createElement("select");
  [
    ["monthly", "每月一次"],
    ["semiannual", "每半年一次（一年两次）"],
    ["annual", "每年一次"]
  ].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = (item.frequency || "monthly") === value;
    frequencySelect.appendChild(option);
  });

  const dateInput = document.createElement("input");
  dateInput.type = "date";
  dateInput.value = item.startDate ||
    (item.startMonth
      ? `${item.startMonth}-${String(item.day || 1).padStart(2, "0")}`
      : "");

  const saveButton = document.createElement("button");
  saveButton.textContent = "保存";
  saveButton.addEventListener("click", () => {
    const name = nameInput.value.trim();
    const amount = Number(amountInput.value);
    const amountCents = Math.round(amount * 100);

    if (!name || !dateInput.value || !validDate(dateInput.value) ||
        !Number.isFinite(amount) || amount <= 0 ||
        !Number.isSafeInteger(amountCents) ||
        amountCents > 100000000000 ||
        Math.abs(amount * 100 - amountCents) > 0.000001) {
      showToast("请输入有效的定期交易信息");
      return;
    }

    getRecurring()[index] = {
      name,
      type: typeSelect.value,
      amountCents,
      category: categorySelect.value,
      frequency: frequencySelect.value,
      startDate: dateInput.value,
      day: Number(dateInput.value.slice(-2))
    };
    save();
    renderRecurring();
    showToast("定期交易已更新");
  });

  const cancelButton = document.createElement("button");
  cancelButton.textContent = "取消";
  cancelButton.style.background = "#6b7280";
  cancelButton.addEventListener("click", renderRecurring);

  li.append(
    nameInput,
    typeSelect,
    amountInput,
    categorySelect,
    frequencySelect,
    dateInput,
    saveButton,
    cancelButton
  );
}

export function addRecurring() {
  const name = document.getElementById("recurringName").value.trim();
  const type = document.getElementById("recurringType").value;
  const amountText =
    document.getElementById("recurringAmount").value.trim();
  const category =
    document.getElementById("recurringCategory").value;
  const frequency =
    document.getElementById("recurringFrequency").value;
  const startDate =
    document.getElementById("recurringStartDate").value;
  const amountCents = Math.round(Number(amountText) * 100);

  if (!name || !amountText || !Number.isSafeInteger(amountCents) ||
      amountCents <= 0 || !validDate(startDate) ||
      !["monthly", "semiannual", "annual"].includes(frequency) ||
      Math.abs(Number(amountText) * 100 - amountCents) > 0.000001) {
    showToast("请输入有效的定期交易信息");
    return;
  }

  getRecurring().push({
    name,
    type,
    amountCents,
    category,
    day: Number(startDate.slice(-2)),
    frequency,
    startDate
  });
  save();
  renderRecurring();
  document.getElementById("recurringName").value = "";
  document.getElementById("recurringAmount").value = "";
  showToast("定期交易已添加");
}

export function shouldApplyRecurring(item, monthKey) {
  if (!monthKey || !/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) {
    return false;
  }

  const frequency = item.frequency || "monthly";
  const startDate = item.startDate ||
    (item.startMonth
      ? `${item.startMonth}-${String(item.day || 1).padStart(2, "0")}`
      : monthKey + "-01");

  if (!validDate(startDate)) {
    return false;
  }

  const [startYear, startNumber] =
    startDate.slice(0, 7).split("-").map(Number);
  const [targetYear, targetNumber] =
    monthKey.split("-").map(Number);
  const startIndex = startYear * 12 + startNumber - 1;
  const targetIndex = targetYear * 12 + targetNumber - 1;

  if (targetIndex < startIndex) return false;
  if (frequency === "monthly") return true;

  const interval =
    frequency === "semiannual" ? 6 : 12;
  return (targetIndex - startIndex) % interval === 0;
}

export function applyRecurringTransactions(month) {
  const monthKey = month || new Date().toISOString().slice(0, 7);
  const transactions = getTransactions();
  const marker = "recurring:";

  getRecurring().forEach(item => {
    if (!shouldApplyRecurring(item, monthKey)) return;

    const legacyStartDate = item.startMonth
      ? `${item.startMonth}-${String(item.day || 1).padStart(2, "0")}`
      : "";
    const startDate = item.startDate || legacyStartDate;
    const requestedDay =
      startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)
        ? Number(startDate.slice(-2))
        : item.day || 1;

    const id =
      `${marker}${monthKey}-${item.name}-${item.day}-` +
      `${item.frequency || "monthly"}-${item.startDate || item.startMonth || ""}`;
    const exists = transactions.some(transaction =>
      transaction.id === id
    );
    if (exists) return;

    const [year, monthNumber] = monthKey.split("-").map(Number);
    const lastDay =
      new Date(year, monthNumber, 0).getDate();
    const day = String(Math.min(requestedDay, lastDay)).padStart(2, "0");
    transactions.push({
      id,
      date: `${monthKey}-${day}`,
      type: item.type,
      item: item.name,
      category: item.category,
      cents: item.amountCents
    });
  });
  save();
}
