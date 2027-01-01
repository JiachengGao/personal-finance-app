export const TRANSACTIONS_KEY = "personalFinance_v1";
export const BUDGETS_KEY = "personalFinance_budgets_v1";
export const SAVINGS_KEY = "personalFinance_savings_v1";
export const ACCOUNTS_KEY = "personalFinance_accounts_v1";
export const GOALS_KEY = "personalFinance_goals_v1";
export const RECURRING_KEY = "personalFinance_recurring_v1";
export const APP_STATE_KEY = "personalFinance_state_v1";
export const RECOVERY_KEY = "personalFinance_recovery_v1";
export const RESTORE_SNAPSHOT_KEY = "personalFinance_restore_snapshot_v1";

let transactions = [];
let budgets = {};
let savings = null;
let accounts = [];
let goals = [];
let recurring = [];
let storageBlocked = false;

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

export function validAccount(value) {
  return value && typeof value === "object" &&
    !Array.isArray(value) &&
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    ["checking", "savings", "credit"].includes(value.type) &&
    Number.isSafeInteger(value.balanceCents) &&
    value.balanceCents >= 0 &&
    value.balanceCents <= 100000000000 &&
    Number.isSafeInteger(value.aprBasisPoints) &&
    value.aprBasisPoints >= 0 &&
    value.aprBasisPoints <= 100000;
}

export function validGoal(value) {
  return value && typeof value === "object" &&
    !Array.isArray(value) &&
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    Number.isSafeInteger(value.targetCents) &&
    value.targetCents > 0 &&
    value.targetCents <= 100000000000 &&
    Number.isSafeInteger(value.savedCents) &&
    value.savedCents >= 0 &&
    value.savedCents <= 100000000000;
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
  if (storageBlocked) {
    const status = document.getElementById("status");
    if (status) {
      status.textContent = "存储数据需要恢复，已暂停自动覆盖。";
    }

    return false;
  }

  try {
    const state = {
      version: 4,
      updatedAt: new Date().toISOString(),
      transactions,
      budgets,
      savings,
      accounts,
      goals,
      recurring
    };
    localStorage.setItem(APP_STATE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent("finance-state-changed", {
      detail: state
    }));
    const status = document.getElementById("status");
    if (status) status.textContent =
      "已自动保存，请定期下载备份。";
    return true;
  } catch (error) {
    const status = document.getElementById("status");
    if (status) status.textContent =
      "自动保存失败，请立即下载备份！";
    return false;
  }
}

export function blockStorageWrites() {
  storageBlocked = true;
}

export function allowStorageWrites() {
  storageBlocked = false;
}

function validState(value) {
  return value && typeof value === "object" &&
    !Array.isArray(value) &&
    Array.isArray(value.transactions) &&
    value.transactions.every(validTransaction) &&
    validBudgets(value.budgets) &&
    validSavings(value.savings) &&
    Array.isArray(value.accounts) &&
    value.accounts.every(validAccount) &&
    Array.isArray(value.goals) &&
    value.goals.every(validGoal) &&
    Array.isArray(value.recurring) &&
    value.recurring.every(validRecurring);
}

function quarantine(key, raw, error) {
  storageBlocked = true;
  try {
    const existing = JSON.parse(
      localStorage.getItem(RECOVERY_KEY) || "[]"
    );
    existing.push({
      key,
      raw,
      error: error.message,
      quarantinedAt: new Date().toISOString()
    });
    localStorage.setItem(RECOVERY_KEY, JSON.stringify(existing));
  } catch {
    // Keep storage blocked even if recovery storage is unavailable.
  }
  alert("存储数据格式异常，已暂停覆盖以避免数据丢失，请恢复有效备份。");
}

function applyState(state) {
  transactions = state.transactions;
  budgets = state.budgets;
  savings = state.savings;
  accounts = state.accounts;
  goals = state.goals;
  recurring = state.recurring;
}

export function getStateSnapshot() {
  let storedUpdatedAt = null;
  try {
    const stored = JSON.parse(
      localStorage.getItem(APP_STATE_KEY) || "null"
    );
    storedUpdatedAt = stored?.updatedAt || null;
  } catch {
    storedUpdatedAt = null;
  }

  return {
    version: 4,
    updatedAt: storedUpdatedAt || new Date().toISOString(),
    transactions,
    budgets,
    savings,
    accounts,
    goals,
    recurring
  };
}

function restoreStateSnapshot(state) {
  if (!validState(state)) throw new Error("恢复快照格式无效");
  applyState(state);
}

export function undoLastRestore(onRestored) {
  try {
    const raw = localStorage.getItem(RESTORE_SNAPSHOT_KEY);
    if (!raw) {
      alert("没有可撤销的恢复快照");
      return false;
    }
    restoreStateSnapshot(JSON.parse(raw));
    allowStorageWrites();
    if (!save()) {
      alert("撤销恢复失败，请立即下载备份");
      return false;
    }
    localStorage.removeItem(RESTORE_SNAPSHOT_KEY);
    onRestored();
    alert("已撤销最近一次恢复");
    return true;
  } catch (error) {
    alert(`撤销恢复失败：${error.message}`);
    return false;
  }
}

export function load() {
  storageBlocked = false;
  const stateRaw = localStorage.getItem(APP_STATE_KEY);
  if (stateRaw !== null) {
    try {
      const state = JSON.parse(stateRaw);
      if (!validState(state)) throw new Error("应用数据格式错误");
      applyState(state);
      return;
    } catch (error) {
      quarantine(APP_STATE_KEY, stateRaw, error);
      return;
    }

  }

  try {
    const raw = localStorage.getItem(TRANSACTIONS_KEY);
    if (raw !== null) transactions = JSON.parse(raw);
    if (!Array.isArray(transactions) ||
        !transactions.every(validTransaction)) {
      throw new Error("交易数据格式错误");
    }
  } catch (error) {
    quarantine(TRANSACTIONS_KEY,
      localStorage.getItem(TRANSACTIONS_KEY), error);
    return;
  }

  try {
    const raw = localStorage.getItem(BUDGETS_KEY);
    if (raw !== null) budgets = JSON.parse(raw);
    if (!validBudgets(budgets)) throw new Error("预算格式错误");
  } catch (error) {
    quarantine(BUDGETS_KEY,
      localStorage.getItem(BUDGETS_KEY), error);
    return;
  }

  try {
    const raw = localStorage.getItem(SAVINGS_KEY);
    if (raw !== null) savings = JSON.parse(raw);
    if (!validSavings(savings)) throw new Error("储蓄账户格式错误");
  } catch (error) {
    quarantine(SAVINGS_KEY,
      localStorage.getItem(SAVINGS_KEY), error);
    return;
  }

  for (const [key, validate, setter] of [
    [ACCOUNTS_KEY, value =>
      Array.isArray(value) && value.every(validAccount), setAccounts],
    [GOALS_KEY, value =>
      Array.isArray(value) && value.every(validGoal), setGoals],
    [RECURRING_KEY, value =>
      Array.isArray(value) && value.every(validRecurring), setRecurring]
  ]) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const data = JSON.parse(raw);
        if (!validate(data)) throw new Error("数据格式错误");
        setter(data);
      }
    } catch (error) {
      quarantine(key, localStorage.getItem(key), error);
      return;
    }
  }

  if (accounts.length === 0 && savings !== null) {
    accounts = [{
      name: savings.name,
      type: "savings",
      balanceCents: savings.balanceCents,
      aprBasisPoints: savings.aprBasisPoints
    }];
    savings = null;
  }

  save();
}

export function replaceStateFromCloud(state) {
  if (!validState(state)) throw new Error("云端数据格式无效");
  applyState(state);
  localStorage.setItem(
    APP_STATE_KEY,
    JSON.stringify({
      version: 4,
      updatedAt: state.updatedAt || new Date().toISOString(),
      transactions,
      budgets,
      savings,
      accounts,
      goals,
      recurring
    })
  );
  if (!save()) throw new Error("无法保存云端数据到本设备");
  return true;
}

export function exportData() {
  const data = {
    version: 4,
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
  link.download = "finance-backup-v4.json";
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
        !data.accounts.every(validAccount) ||
        !Array.isArray(data.goals) ||
        !data.goals.every(validGoal) ||
        !Array.isArray(data.recurring) ||
        !data.recurring.every(validRecurring)
      ) {
        throw new Error("无效备份格式");
      }

      const summary =
        `交易 ${data.transactions.length} 条，预算 ${Object.keys(data.budgets).length} 个，` +
        `账户 ${data.accounts.length} 个，目标 ${data.goals.length} 个，` +
        `定期交易 ${data.recurring.length} 条`;
      if (!confirm(
        `备份预览：${summary}\n\n恢复会替换当前全部数据，并保留一次撤销快照。是否继续？`
      )) {
        return;
      }

      const previousTransactions = transactions;
      const previousBudgets = budgets;
      const previousSavings = savings;
      const previousAccounts = accounts;
      const previousGoals = goals;
      const previousRecurring = recurring;
      localStorage.setItem(
        RESTORE_SNAPSHOT_KEY,
        JSON.stringify(getStateSnapshot())
      );
      transactions = data.transactions;
      budgets = data.budgets;
      savings = data.savings;
      accounts = data.accounts;
      goals = data.goals;
      recurring = data.recurring;
      allowStorageWrites();

      if (!save()) {
        localStorage.removeItem(RESTORE_SNAPSHOT_KEY);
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
      const undoButton = document.getElementById("undoRestoreButton");
      if (undoButton) undoButton.hidden = false;
      alert("恢复成功！");
    } catch (error) {
      alert("恢复失败：" + error.message);
    }
  };
  reader.onerror = () => alert("文件读取失败");
  reader.readAsText(file);
}

export function parseCsv(text) {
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

export function parseBankDate(value) {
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

export function parseBankAmount(value) {
  const trimmed = value.trim();
  const negative = /^\(.*\)$/.test(trimmed);
  const number = Number(
    trimmed.replace(/[,$()]/g, "").replace(/^\+/, "")
  );
  return Number.isFinite(number)
    ? Math.round((negative ? -Math.abs(number) : number) * 100)
    : null;
}

export function parseChaseCsv(text) {
  const rows = parseCsv(text);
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

  if (dateIndex < 0 || descriptionIndex < 0 || amountIndex < 0) {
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

    if (rawType === "PAYMENT") continue;

    let type;
    if (rawType === "RETURN") {
      type = "income";
    } else if (rawType === "SALE") {
      type = "expense";
    } else if (details === "DEBIT") {
      type = "expense";
    } else if (details === "CREDIT") {
      type = "income";
    } else {
      type = cents < 0 ? "expense" : "income";
    }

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
  return imported;
}

export function importBankCsv(file, onImported) {
  if (file.size > 10000000) {
    alert("银行 CSV 文件过大");
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = parseChaseCsv(String(reader.result));
      const existingKeys = new Set(transactions.map(transaction =>
        `${transaction.date}|${transaction.type}|${transaction.item}|${transaction.cents}`
      ));
      const seenInFile = new Set();
      let exactMatches = 0;
      let duplicatesInFile = 0;
      const newTransactions = [];

      imported.forEach(transaction => {
        const key =
          `${transaction.date}|${transaction.type}|${transaction.item}|${transaction.cents}`;
        if (existingKeys.has(key)) {
          exactMatches += 1;
          return;
        }
        if (seenInFile.has(key)) {
          duplicatesInFile += 1;
          return;
        }
        seenInFile.add(key);
        newTransactions.push(transaction);
      });

      if (newTransactions.length === 0) {
        alert("没有新交易；所有交易均已存在。");
        return;
      }

      if (!confirm(
        `CSV 预览：共 ${imported.length} 条，匹配已有记录 ${exactMatches} 条，` +
        `文件内重复 ${duplicatesInFile} 条，新交易 ${newTransactions.length} 条。\n\n是否追加新交易？`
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
