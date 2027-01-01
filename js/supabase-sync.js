const SUPABASE_URL = "https://yvoiovvupdyakhlublue.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_wQrgWw9k3wpuBYpHleq3BQ_AjoarSeD";
const APP_URL =
  "https://jiachenggao.github.io/personal-finance-app/";

const statusElement = document.getElementById("cloudStatus");
const loginButton = document.getElementById("cloudLoginButton");
const syncButton = document.getElementById("cloudSyncButton");
const logoutButton = document.getElementById("cloudLogoutButton");

let client = null;
let currentUser = null;
let syncInProgress = false;
let pendingSync = null;

function setStatus(message) {
  statusElement.textContent = message;
}

function setSignedIn(signedIn) {
  loginButton.hidden = signedIn;
  syncButton.hidden = !signedIn;
  logoutButton.hidden = !signedIn;
}

function hasMeaningfulState(state) {
  return Boolean(state && (
    state.transactions?.length ||
    Object.keys(state.budgets || {}).length ||
    state.savings ||
    state.accounts?.length ||
    state.goals?.length ||
    state.recurring?.length
  ));
}

function getClient() {
  if (!window.supabase) {
    throw new Error("Supabase 浏览器库未加载");
  }
  if (!client) {
    client = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY
    );
  }
  return client;
}

async function getSession() {
  const { data, error } = await getClient().auth.getSession();
  if (error) throw error;
  return data.session;
}

async function loadCloudState() {
  if (!currentUser) return null;
  const { data, error } = await getClient()
    .from("app_state")
    .select("state,updated_at")
    .eq("user_id", currentUser.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function saveCloudState(state) {
  if (!currentUser) return;
  const normalizedState = {
    version: 4,
    updatedAt: new Date().toISOString(),
    transactions: state.transactions || [],
    budgets: state.budgets || {},
    savings: state.savings || null,
    accounts: state.accounts || [],
    goals: state.goals || [],
    recurring: state.recurring || []
  };
  const { error } = await getClient()
    .from("app_state")
    .upsert({
      user_id: currentUser.id,
      state: normalizedState,
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
  if (error) throw error;
}

export async function syncCloudState(state, options = {}) {
  if (syncInProgress) {
    pendingSync = { state, options };
    return false;
  }
  syncInProgress = true;
  try {
    const session = await getSession();
    if (!session) {
      setStatus("请先使用 GitHub 登录。");
      return false;
    }
    currentUser = session.user;

    const cloud = await loadCloudState();
    if (cloud && options.pull !== false) {
      const localUpdatedAt = state.updatedAt || "";
      const cloudUpdatedAt = cloud.updated_at || "";
      const cloudIsNewer = !localUpdatedAt ||
        cloudUpdatedAt > localUpdatedAt;
      const localIsEmpty = !hasMeaningfulState(state);
      const cloudHasData = hasMeaningfulState(cloud.state);

      if (cloudHasData && (localIsEmpty || cloudIsNewer)) {
        if (options.confirm === false ||
            confirm("云端有更新的数据。是否用云端数据替换本设备的数据？")) {
          window.dispatchEvent(new CustomEvent("finance-cloud-state", {
            detail: cloud.state
          }));
          setStatus("已从云端加载数据。");
          return true;
        }
      }
    }

    await saveCloudState(state);
    setStatus(
      `云端同步完成：交易 ${state.transactions?.length || 0} 条，` +
      `账户 ${state.accounts?.length || 0} 个，目标 ${state.goals?.length || 0} 个，` +
      `定期交易 ${state.recurring?.length || 0} 条。`
    );
    return true;
  } catch (error) {
    console.error("Cloud sync failed:", error);
    setStatus(`云端同步失败：${error.message}`);
    return false;
  } finally {
    syncInProgress = false;
    if (pendingSync) {
      const next = pendingSync;
      pendingSync = null;
      syncCloudState(next.state, next.options).catch(() => {});
    }
  }
}

loginButton.addEventListener("click", async () => {
  try {
    const { error } = await getClient().auth.signInWithOAuth({
      provider: "github",
      options: {
        redirectTo: APP_URL
      }
    });
    if (error) throw error;
  } catch (error) {
    setStatus(`GitHub 登录失败：${error.message}`);
  }
});

syncButton.addEventListener("click", () => {
  window.dispatchEvent(new CustomEvent("finance-request-cloud-sync"));
});

logoutButton.addEventListener("click", async () => {
  try {
    const { error } = await getClient().auth.signOut();
    if (error) throw error;
    currentUser = null;
    setSignedIn(false);
    setStatus("已退出云端登录。");
  } catch (error) {
    setStatus(`退出登录失败：${error.message}`);
  }
});

export async function initializeSupabaseSync() {
  try {
    const session = await getSession();
    currentUser = session?.user || null;
    setSignedIn(Boolean(session));
    setStatus(session
      ? `已登录：${session.user.email || session.user.user_metadata?.user_name || "GitHub 用户"}`
      : "未登录云端。");
  } catch (error) {
    setStatus(`云端初始化失败：${error.message}`);
  }
}
