export const TRANSACTIONS_KEY = "personalFinance_v1";
export const BUDGETS_KEY = "personalFinance_budgets_v1";
export const SAVINGS_KEY = "personalFinance_savings_v1";
export const ACCOUNTS_KEY = "personalFinance_accounts_v1";
export const GOALS_KEY = "personalFinance_goals_v1";
export const RECURRING_KEY = "personalFinance_recurring_v1";

let transactions = [];
let budgets = {};
let savings = null;
let accounts = [];
let goals = [];
let recurring = [];

export function getTransactions() {
  return transactions;
}

export function getBudgets() {
  return budgets;
}

export function getSavings() {
  return savings;
}

export function setSavings(value) {
  savings = value;
}

export function getAccounts() { return accounts; }
export function setAccounts(value) { accounts = value; }
export function getGoals() { return goals; }
export function setGoals(value) { goals = value; }
export function getRecurring() { return recurring; }
export function setRecurring(value) { recurring = value; }

export function validDate(value) {
  if (typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);

  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day;
}

export function validTransaction(transaction) {
  return transaction && typeof transaction === "object" &&
    !Array.isArray(transaction) &&
    ["income", "expense"].includes(transaction.type) &&
    typeof transaction.item === "string" &&
    transaction.item.trim().length > 0 &&
    typeof transaction.category === "string" &&
    Number.isSafeInteger(transaction.cents) &&
    transaction.cents > 0 &&
    transaction.cents <= 100000000000 &&
    (transaction.date === undefined || validDate(transaction.date));
}

export function validBudgets(value) {
  return value && typeof value === "object" &&
    !Array.isArray(value) &&
    Object.entries(value).every(([month, cents]) =>
      /^\d{4}-(0[1-9]|1[0-2])$/.test(month) &&
      Number.isSafeInteger(cents) &&
      cents >= 0 &&
      cents <= 100000000000
    );
}

export function validSavings(value) {
  return value === null ||
    (value && typeof value === "object" &&
      !Array.isArray(value) &&
      typeof value.name === "string" &&
      value.name.trim().length > 0 &&
      Number.isSafeInteger(value.balanceCents) &&
      value.balanceCents >= 0 &&
      value.balanceCents <= 100000000000 &&
      Number.isSafeInteger(value.aprBasisPoints) &&
      value.aprBasisPoints >= 0 &&
      value.aprBasisPoints <= 100000);
}

export function validRecurring(value) {
  return value && typeof value === "object" &&
    !Array.isArray(value) &&
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    ["income", "expense"].includes(value.type) &&
    typeof value.category === "string" &&
    Number.isSafeInteger(value.amountCents) &&
    value.amountCents > 0 &&
    value.amountCents <= 100000000000 &&
    ((value.startDate !== undefined &&
      /^\d{4}-\d{2}-\d{2}$/.test(value.startDate) &&
      validDate(value.startDate)) ||
     (Number.isInteger(value.day) &&
      value.day >= 1 &&
      value.day <= 31)) &&
    ["monthly", "semiannual", "annual"].includes(
      value.frequency || "monthly"
    ) &&
    (value.startDate === undefined ||
      /^\d{4}-\d{2}-\d{2}$/.test(value.startDate) &&
      validDate(value.startDate)) &&
    (value.startMonth === undefined ||
      /^\d{4}-(0[1-9]|1[0-2])$/.test(value.startMonth));
}

export function save() {
  try {
    localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(transactions));
    localStorage.setItem(BUDGETS_KEY, JSON.stringify(budgets));
    localStorage.setItem(SAVINGS_KEY, JSON.stringify(savings));
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    localStorage.setItem(GOALS_KEY, JSON.stringify(goals));
    localStorage.setItem(RECURRING_KEY, JSON.stringify(recurring));
    document.getElementById("status").textContent =
      "已尝试自动保存，请定期下载备份。";
    return true;
  } catch (error) {
    document.getElementById("status").textContent =
      "自动保存失败，请立即下载备份！";
    return false;
  }
}

export function load() {
  try {
    const raw = localStorage.getItem(TRANSACTIONS_KEY);
    if (raw !== null) {
      const data = JSON.parse(raw);
      if (!Array.isArray(data) || !data.every(validTransaction)) {
        throw new Error("交易数据格式错误");
      }
      transactions = data;
    }
  } catch (error) {
    alert("读取交易记录失败，请使用备份恢复。");
  }

  try {
    const raw = localStorage.getItem(BUDGETS_KEY);
    if (raw !== null) {
      const data = JSON.parse(raw);
      if (!validBudgets(data)) {
        throw new Error("预算格式错误");
      }
      budgets = data;
    }
  } catch (error) {
    alert("读取预算失败，请检查备份。");
  }

  try {
    const raw = localStorage.getItem(SAVINGS_KEY);
    if (raw !== null) {
      const data = JSON.parse(raw);
      if (!validSavings(data)) {
        throw new Error("储蓄账户格式错误");
      }
      savings = data;
    }
  } catch (error) {
    alert("读取储蓄账户失败，请检查备份。");
  }

  for (const [key, validate, setter] of [
    [ACCOUNTS_KEY, Array.isArray, setAccounts],
    [GOALS_KEY, Array.isArray, setGoals],
    [
      RECURRING_KEY,
      data => Array.isArray(data) &&
        data.every(validRecurring),
      setRecurring
    ]
  ]) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const data = JSON.parse(raw);
        if (!validate(data)) throw new Error("数据格式错误");
        setter(data);
      }
    } catch (error) {
      alert("读取部分财务数据失败，请检查备份。");
    }
  }

  if (accounts.length === 0 && savings !== null) {
    accounts = [{
      name: savings.name,
      type: "savings",
      balanceCents: savings.balanceCents,
      aprBasisPoints: savings.aprBasisPoints
    }];
  }
}

export function exportData() {
  const data = {
    version: 3,
    transactions,
    budgets,
    savings,
    accounts,
    goals,
    recurring
  };
  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "finance-backup-v2.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importData(file, onImported) {
  if (file.size > 2000000) {
    alert("备份文件过大");
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const data = Array.isArray(parsed)
        ? {
            transactions: parsed,
            budgets: {},
            savings: null,
            accounts: [],
            goals: [],
            recurring: []
          }
        : {
            ...parsed,
            savings: parsed.savings === undefined
              ? null
              : parsed.savings,
            accounts: parsed.accounts || [],
            goals: parsed.goals || [],
            recurring: parsed.recurring || []
          };

      if (
        !data ||
        !Array.isArray(data.transactions) ||
        data.transactions.length > 10000 ||
        !data.transactions.every(validTransaction) ||
        !validBudgets(data.budgets) ||
        !validSavings(data.savings) ||
        !Array.isArray(data.accounts) ||
        !Array.isArray(data.goals) ||
        !Array.isArray(data.recurring) ||
        !data.recurring.every(validRecurring)
      ) {
        throw new Error("无效备份格式");
      }

      if (!confirm("恢复备份会替换当前所有交易和预算，确定吗？")) {
        return;
      }

      const previousTransactions = transactions;
      const previousBudgets = budgets;
      const previousSavings = savings;
      const previousAccounts = accounts;
      const previousGoals = goals;
      const previousRecurring = recurring;
      transactions = data.transactions;
      budgets = data.budgets;
      savings = data.savings;
      accounts = data.accounts;
      goals = data.goals;
      recurring = data.recurring;

      if (!save()) {
        transactions = previousTransactions;
        budgets = previousBudgets;
        savings = previousSavings;
        accounts = previousAccounts;
        goals = previousGoals;
        recurring = previousRecurring;
        alert("恢复成功！但自动保存失败，请立即下载备份。");
        return;
      }

      onImported();
      alert("恢复成功！");
    } catch (error) {
      alert("恢复失败：" + error.message);
    }
  };
  reader.onerror = () => alert("文件读取失败");
  reader.readAsText(file);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === "\"") {
      if (quoted && next === "\"") {
        field += "\"";
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(field);
      if (row.some(value => value.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (quoted) throw new Error("CSV 引号未闭合");
  row.push(field);
  if (row.some(value => value.trim() !== "")) rows.push(row);
  return rows;
}

function parseBankDate(value) {
  const trimmed = value.trim();
  const parts = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (parts) {
    const [, month, day, year] = parts;
    return [
      year,
      month.padStart(2, "0"),
      day.padStart(2, "0")
    ].join("-");
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : "";
}

function parseBankAmount(value) {
  const trimmed = value.trim();
  const negative = /^\(.*\)$/.test(trimmed);
  const number = Number(
    trimmed.replace(/[,$()]/g, "").replace(/^\+/, "")
  );
  return Number.isFinite(number)
    ? Math.round((negative ? -Math.abs(number) : number) * 100)
    : null;
}

export function importBankCsv(file, onImported) {
  if (file.size > 10000000) {
    alert("银行 CSV 文件过大");
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const rows = parseCsv(String(reader.result));
      if (rows.length < 2) throw new Error("CSV 文件为空");

      const headers = rows[0].map(value => value.trim());
      const index = name => headers.findIndex(
        header => header.toLowerCase() === name.toLowerCase()
      );
      const descriptionIndex = index("Description");
      const categoryIndex = index("Category");
      const amountIndex = index("Amount");
      const detailsIndex = index("Details");
      const typeIndex = index("Type");
      const dateIndex = index("Transaction Date") >= 0
        ? index("Transaction Date")
        : index("Posting Date");

      if (
        dateIndex < 0 ||
        descriptionIndex < 0 ||
        amountIndex < 0
      ) {
        throw new Error(
          "无法识别 Chase CSV 格式，请确认包含日期、Description 和 Amount 列"
        );
      }

      const imported = [];
      for (const values of rows.slice(1)) {
        const rawDate = values[dateIndex] || "";
        const date = parseBankDate(rawDate);
        const cents = parseBankAmount(values[amountIndex] || "");
        const item = (values[descriptionIndex] || "").trim();

        if (!validDate(date) || cents === null || !item) continue;

        const details = detailsIndex >= 0
          ? (values[detailsIndex] || "").trim().toUpperCase()
          : "";
        const rawType = typeIndex >= 0
          ? (values[typeIndex] || "").trim().toUpperCase()
          : "";

        if (detailsIndex < 0 && rawType === "PAYMENT") {
          continue;
        }

        let type;

        if (details === "DEBIT" || rawType === "SALE") {
          type = "expense";
        } else if (details === "CREDIT" || rawType === "RETURN") {
          type = cents < 0 ? "expense" : "income";
        } else {
          type = cents < 0 ? "income" : "expense";
        }

        if (rawType === "RETURN" && cents > 0) type = "income";

        const category = categoryIndex >= 0
          ? (values[categoryIndex] || "").trim() || "其他"
          : "银行导入";

        imported.push({
          date,
          type,
          item,
          category,
          cents: Math.abs(cents)
        });
      }

      if (imported.length === 0) {
        throw new Error("未找到可导入的有效交易");
      }

      const existingKeys = new Set(transactions.map(transaction =>
        `${transaction.date}|${transaction.type}|${transaction.item}|${transaction.cents}`
      ));
      const newTransactions = imported.filter(transaction => {
        const key =
          `${transaction.date}|${transaction.type}|${transaction.item}|${transaction.cents}`;
        if (existingKeys.has(key)) return false;
        existingKeys.add(key);
        return true;
      });

      if (newTransactions.length === 0) {
        alert("没有新交易；所有交易均已存在。");
        return;
      }

      if (!confirm(
        `找到 ${imported.length} 条交易，其中 ${newTransactions.length} 条为新交易。是否追加导入？`
      )) return;

      transactions.push(...newTransactions);
      if (!save()) {
        transactions.splice(
          transactions.length - newTransactions.length,
          newTransactions.length
        );
        alert("导入失败，未能保存到浏览器。");
        return;
      }

      onImported();
      alert(`已导入 ${newTransactions.length} 条交易。`);
    } catch (error) {
      alert(`银行 CSV 导入失败：${error.message}`);
    }
  };
  reader.onerror = () => alert("银行 CSV 文件读取失败");
  reader.readAsText(file);
}
