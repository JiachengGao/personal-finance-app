import {
  load,
  exportData,
  importData,
  importBankCsv
} from "./storage.js";
import { addTransaction, renderTransactions } from "./transactions.js";
import { saveBudget } from "./budget.js";
import { updateMonthlyAnalysis, generateAIReport } from "./analysis.js";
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
import { updateFinalSummary } from "./analysis.js";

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
  updateFinalSummary();
}

document.getElementById("date").value = today();
document.getElementById("month").value = today().slice(0, 7);
document.getElementById("recurringStartDate").value = today();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(error => {
      console.error("Service worker registration failed:", error);
    });
  });
}

document.getElementById("addButton")
  .addEventListener("click", () => addTransaction(refresh));
document.getElementById("budgetButton")
  .addEventListener("click", () => saveBudget(refresh));
document.getElementById("month")
  .addEventListener("change", refresh);
document.getElementById("summaryType")
  .addEventListener("change", updateFinalSummary);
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
document.getElementById("importBankButton")
  .addEventListener("click", () =>
    document.getElementById("bankImportFile").click()
  );
document.getElementById("bankImportFile")
  .addEventListener("change", event => {
    const file = event.target.files[0];
    if (file) importBankCsv(file, refresh);
    event.target.value = "";
  });
document.getElementById("aiAnalysisButton")
  .addEventListener("click", generateAIReport);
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
document.getElementById("newAccountType")
  .addEventListener("change", event => {
    document.getElementById("newAccountApr").hidden =
      event.target.value !== "savings";
    document.getElementById("newAccountAprLabel").hidden =
      event.target.value !== "savings";
  });

initTheme();
load();
applyRecurringTransactions(document.getElementById("month").value);
renderAccounts();
renderGoals();
renderRecurring();
refresh();
