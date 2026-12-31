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

export function editTransaction(index, onChanged) {
  const li = document.getElementById(`transaction-${index}`);
  if (!li) return;

  li.replaceChildren();
  const transaction = getTransactions()[index];

  const dateInput = document.createElement("input");
  dateInput.type = "date";
  dateInput.value = transaction.date || "";
  dateInput.setAttribute("aria-label", "交易日期");

  const typeSelect = document.createElement("select");
  typeSelect.setAttribute("aria-label", "交易类型");
  [["expense", "支出"], ["income", "收入"]].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = transaction.type === value;
    typeSelect.appendChild(option);
  });

  const itemInput = document.createElement("input");
  itemInput.value = transaction.item;
  itemInput.placeholder = "项目名称";
  itemInput.setAttribute("aria-label", "交易项目");

  const categorySelect = document.createElement("select");
  categorySelect.setAttribute("aria-label", "交易类别");
  ["餐饮", "住房", "交通", "购物", "娱乐", "教育", "工资", "其他"]
    .forEach(category => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      option.selected = transaction.category === category;
      categorySelect.appendChild(option);
    });

  const amountInput = document.createElement("input");
  amountInput.type = "number";
  amountInput.min = "0.01";
  amountInput.step = "0.01";
  amountInput.value = money(transaction.cents);
  amountInput.setAttribute("aria-label", "交易金额");

  const saveButton = document.createElement("button");
  saveButton.type = "button";
  saveButton.textContent = "保存";

  const cancelButton = document.createElement("button");
  cancelButton.type = "button";
  cancelButton.textContent = "取消";
  cancelButton.style.background = "#6b7280";
  cancelButton.style.marginLeft = "8px";

  saveButton.addEventListener("click", () => {
    const date = dateInput.value;
    const item = itemInput.value.trim();
    const rawAmount = amountInput.value.trim();
    const amount = Number(rawAmount);
    const cents = Math.round(amount * 100);

    if (
      !validDate(date) ||
      !item ||
      !rawAmount ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !Number.isSafeInteger(cents) ||
      Math.abs(amount * 100 - cents) > 0.000001 ||
      cents > 100000000000
    ) {
      showToast("请填写有效的日期、项目及金额");
      return;
    }

    getTransactions()[index] = {
      ...transaction,
      date,
      type: typeSelect.value,
      item,
      category: categorySelect.value,
      cents
    };
    save();
    onChanged();
    showToast("交易已更新");
  });

  cancelButton.addEventListener("click", onChanged);

  li.classList.add("editable-record");
  li.append(
    dateInput,
    typeSelect,
    itemInput,
    categorySelect,
    amountInput,
    saveButton,
    cancelButton
  );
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
    li.id = `transaction-${index}`;
    const text = document.createElement("span");
    text.textContent =
      `${transaction.date || "日期未指定"} | ` +
      `${transaction.type === "income" ? "收入" : "支出"} | ` +
      `${transaction.item} | ` +
      `${transaction.category} | $${money(transaction.cents)} `;
    text.style.color =
      transaction.type === "income" ? "#16a34a" : "#dc2626";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "编辑";
    editButton.style.marginLeft = "10px";
    editButton.addEventListener("click", () =>
      editTransaction(index, onChanged)
    );

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "删除";
    deleteButton.style.background = "#dc2626";
    deleteButton.style.marginLeft = "8px";
    deleteButton.addEventListener("click", () =>
      deleteTransaction(index, onChanged)
    );
    li.append(text, editButton, deleteButton);
    list.appendChild(li);
  });
}
