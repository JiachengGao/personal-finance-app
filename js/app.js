import { load, exportData, importData } from "./storage.js";
import { addTransaction, renderTransactions } from "./transactions.js";
import { saveBudget } from "./budget.js";
import { updateMonthlyAnalysis, generateAIReport } from "./analysis.js";
import {
  loadSavings,
  saveSavings
} from "./savings.js";
import {
  initTheme,
  filterTransactions,
  drawExpenseChart,
  renderBudgetAlert,
  renderAccounts,
  addAccount,
  renderGoals,
  saveGoal,
  renderRecurring,
  addRecurring,
  applyRecurringTransactions
} from "./ui.js";

function today() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function refresh() {
  applyRecurringTransactions(document.getElementById("month").value);
  renderTransactions(refresh);
  const data = updateMonthlyAnalysis();
  filterTransactions();
  drawExpenseChart();
  renderBudgetAlert(data.expenseCents);
}

document.getElementById("date").value = today();
document.getElementById("month").value = today().slice(0, 7);
document.getElementById("recurringStartMonth").value =
  today().slice(0, 7);

document.getElementById("addButton")
  .addEventListener("click", () => addTransaction(refresh));
document.getElementById("budgetButton")
  .addEventListener("click", () => saveBudget(refresh));
document.getElementById("month")
  .addEventListener("change", refresh);
document.getElementById("exportButton")
  .addEventListener("click", exportData);
document.getElementById("importButton")
  .addEventListener("click", () =>
    document.getElementById("importFile").click()
  );
document.getElementById("importFile")
  .addEventListener("change", event => {
    const file = event.target.files[0];
    if (file) importData(file, refresh);
    event.target.value = "";
  });
document.getElementById("aiAnalysisButton")
  .addEventListener("click", generateAIReport);
document.getElementById("saveAccountButton")
  .addEventListener("click", saveSavings);
document.getElementById("transactionSearch")
  .addEventListener("input", filterTransactions);
document.getElementById("transactionTypeFilter")
  .addEventListener("change", filterTransactions);
document.getElementById("addAccountButton")
  .addEventListener("click", addAccount);
document.getElementById("saveGoalButton")
  .addEventListener("click", saveGoal);
document.getElementById("addRecurringButton")
  .addEventListener("click", addRecurring);

initTheme();
load();
applyRecurringTransactions(document.getElementById("month").value);
loadSavings();
renderAccounts();
renderGoals();
renderRecurring();
refresh();
