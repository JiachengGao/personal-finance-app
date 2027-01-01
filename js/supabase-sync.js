const SUPABASE_URL = "https://yvoiovvupdyakhlublue.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_wQrgWw9k3wpuBYpHleq3BQ_AjoarSeD";
const APP_URL =
  "https://jiachenggao.github.io/personal-finance-app/";

const statusElement = document.getElementById("cloudStatus");
const loginButton = document.getElementById("cloudLoginButton");
const pullButton = document.getElementById("cloudPullButton");
const pushButton = document.getElementById("cloudPushButton");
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
  pullButton.hidden = !signedIn;
  pushButton.hidden = !signedIn;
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

function statesMatch(left, right) {
  return JSON.stringify(left || {}) === JSON.stringify(right || {});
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

export async function invokeGeminiProxy(payload) {
  const session = await getSession();
  if (!session) {
    throw new Error("请先使用 GitHub 登录后再使用 AI。");
  }

  const { data, error } = await getClient().functions.invoke("gemini-ai", {
    body: payload
  });
  if (error) throw error;
  return data;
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

      const bothHaveDifferentData =
        hasMeaningfulState(state) &&
        cloudHasData &&
        !statesMatch(state, cloud.state);

      if (bothHaveDifferentData) {
        const uploadLocal = confirm(
          "本设备和云端都有不同的数据。\n\n" +
          "确定要用本设备数据覆盖云端吗？\n" +
          "取消后不会修改云端或本设备。"
        );
        if (!uploadLocal) {
          const useCloud = confirm(
            "是否改为用云端数据替换本设备数据？"
          );
          if (useCloud) {
            window.dispatchEvent(new CustomEvent("finance-cloud-state", {
              detail: cloud.state
            }));
            setStatus("已从云端加载数据。");
          } else {
            setStatus("检测到云端/本地冲突，已暂停同步。请先下载备份。");
          }
          return false;
        }
      } else if (cloudHasData && (localIsEmpty || cloudIsNewer)) {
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

export async function pullCloudState() {
  try {
    const session = await getSession();
    if (!session) {
      setStatus("请先使用 GitHub 登录。");
      return false;
    }
    currentUser = session.user;
    const cloud = await loadCloudState();
    if (!cloud) {
      setStatus("云端暂无数据。");
      return false;
    }
    if (!confirm("从云端拉取数据会替换本设备当前数据。是否继续？")) {
      return false;
    }
    window.dispatchEvent(new CustomEvent("finance-cloud-state", {
      detail: cloud.state
    }));
    setStatus("已从云端拉取数据。");
    return true;
  } catch (error) {
    setStatus(`拉取云端数据失败：${error.message}`);
    return false;
  }
}

export async function pushCloudState(state) {
  try {
    const session = await getSession();
    if (!session) {
      setStatus("请先使用 GitHub 登录。");
      return false;
    }
    currentUser = session.user;
    await saveCloudState(state);
    setStatus("已将本设备数据推送到云端。");
    return true;
  } catch (error) {
    setStatus(`推送云端数据失败：${error.message}`);
    return false;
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

pullButton.addEventListener("click", () => pullCloudState());

pushButton.addEventListener("click", () => {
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
