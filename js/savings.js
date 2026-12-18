import {
  getSavings,
  setSavings,
  save
} from "./storage.js";

export function money(cents) {
  return (cents / 100).toFixed(2);
}

export function loadSavings() {
  renderSavings();
}

export function renderSavings() {
  const savings = getSavings();
  const summary = document.getElementById("accountSummary");
  const interest = document.getElementById("accountInterest");
  const projected = document.getElementById("accountProjected");

  if (!savings) {
    summary.textContent = "尚未设置";
    interest.textContent = "$0.00";
    projected.textContent = "$0.00";
    return;
  }

  const apr = savings.aprBasisPoints / 100;
  const interestCents = Math.round(
    savings.balanceCents * savings.aprBasisPoints / 10000
  );

  document.getElementById("accountName").value = savings.name;
  document.getElementById("accountBalance").value =
    money(savings.balanceCents);
  document.getElementById("accountApr").value =
    apr.toFixed(2);
  summary.textContent =
    `${savings.name} | $${money(savings.balanceCents)} | APR ${apr.toFixed(2)}%`;
  interest.textContent = "$" + money(interestCents);
  projected.textContent =
    "$" + money(savings.balanceCents + interestCents);
}

export function saveSavings() {
  const name = document.getElementById("accountName").value.trim();
  const balanceText =
    document.getElementById("accountBalance").value.trim();
  const aprText =
    document.getElementById("accountApr").value.trim();
  const balance = Number(balanceText);
  const apr = Number(aprText);
  const balanceCents = Math.round(balance * 100);
  const aprBasisPoints = Math.round(apr * 100);

  if (
    !name ||
    !balanceText ||
    !aprText ||
    !Number.isFinite(balance) ||
    balance < 0 ||
    Math.abs(balance * 100 - balanceCents) > 0.000001 ||
    !Number.isSafeInteger(balanceCents) ||
    balanceCents > 100000000000 ||
    !Number.isFinite(apr) ||
    apr < 0 ||
    Math.abs(apr * 100 - aprBasisPoints) > 0.000001 ||
    !Number.isSafeInteger(aprBasisPoints) ||
    aprBasisPoints > 100000
  ) {
    alert("请输入有效的账户名称、余额和年利率");
    return;
  }

  const previousSavings = getSavings();
  setSavings({
    name,
    balanceCents,
    aprBasisPoints
  });

  if (!save()) {
    setSavings(previousSavings);
    renderSavings();
    return;
  }

  renderSavings();
  document.getElementById("status").textContent =
    "储蓄账户已保存。";
}
