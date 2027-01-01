import {
  load,
  exportData,
  importData,
  importBankCsv,
  undoLastRestore,
  APP_STATE_KEY,
  RESTORE_SNAPSHOT_KEY,
  blockStorageWrites,
  replaceStateFromCloud,
  getStateSnapshot
} from "./storage.js";
import { generateDirectAiAnalysis } from "./ai.js";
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
import {
  initializeSupabaseSync,
  syncCloudState,
  pullCloudState,
  pushCloudState
} from "./supabase-sync.js";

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
document.getElementById("recurringStartDate").value = today();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .then(registration => {
        const offerUpdate = () => {
          if (!registration.waiting) return;
          if (confirm("发现新版本，是否立即更新？")) {
            registration.waiting.postMessage({ type: "SKIP_WAITING" });
          }
        };

        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed") offerUpdate();
          });
        });
        offerUpdate();
      })
      .catch(error => {
        console.error("Service worker registration failed:", error);
      });
  });

  let hasReloadedForUpdate = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hasReloadedForUpdate) return;
    hasReloadedForUpdate = true;
    window.location.reload();
  });
}

let externalStorageChange = false;
window.addEventListener("storage", event => {
  if (event.key !== APP_STATE_KEY || externalStorageChange) return;
  externalStorageChange = true;
  blockStorageWrites();
  if (confirm("另一个页面已更新财务数据。是否重新加载以使用最新数据？")) {
    window.location.reload();
  } else {
    document.getElementById("status").textContent =
      "检测到其他页面的数据更新；当前页面未同步，请重新加载后再保存。";
  }
});

document.getElementById("addButton")
  .addEventListener("click", () => addTransaction(refresh));
document.getElementById("budgetButton")
  .addEventListener("click", () => saveBudget(refresh));
document.getElementById("month")
  .addEventListener("change", refresh);
document.getElementById("exportButton")
  .addEventListener("click", () => {
    if (confirm("备份是明文文件，包含全部财务数据。是否下载？")) {
      exportData();
    }
  });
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
document.getElementById("undoRestoreButton")
  .addEventListener("click", () =>
    undoLastRestore(refresh)
  );

window.addEventListener("finance-request-cloud-sync", () => {
  pushCloudState(getStateSnapshot());
});

window.addEventListener("finance-state-changed", event => {
  syncCloudState(event.detail, { pull: false }).catch(() => {});
});

window.addEventListener("finance-cloud-state", event => {
  try {
    replaceStateFromCloud(event.detail);
    renderAccounts();
    renderGoals();
    renderRecurring();
    refresh();
  } catch (error) {
    alert(`加载云端数据失败：${error.message}`);
  }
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
document.getElementById("aiDirectButton")
  .addEventListener("click", generateDirectAiAnalysis);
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
initializeSupabaseSync();
syncCloudState(getStateSnapshot(), { pull: true }).catch(() => {});
window.addEventListener("online", () => {
  syncCloudState(getStateSnapshot()).catch(() => {});
});
document.getElementById("undoRestoreButton").hidden =
  !localStorage.getItem(RESTORE_SNAPSHOT_KEY);
applyRecurringTransactions(document.getElementById("month").value);
renderAccounts();
renderGoals();
renderRecurring();
refresh();
