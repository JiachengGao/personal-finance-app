export function showToast(message, actionLabel, action) {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;

  if (actionLabel && action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = actionLabel;
    button.addEventListener("click", () => {
      action();
      toast.remove();
    });
    toast.appendChild(button);
  }

  container.appendChild(toast);
  setTimeout(() => toast.remove(), 5000);
}
