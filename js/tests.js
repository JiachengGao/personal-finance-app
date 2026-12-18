import {
  load,
  validDate,
  validTransaction,
  validBudgets,
  validSavings
} from "./storage.js";
import { money } from "./transactions.js";
import { calculateMonthlyData } from "./analysis.js";

const results = [];

function test(name, condition) {
  results.push(`${condition ? "PASS" : "FAIL"}: ${name}`);
  if (!condition) throw new Error(name);
}

test("validDate accepts a real leap-day", validDate("2024-02-29"));
test("validDate rejects an impossible date", !validDate("2023-02-29"));
test("money formats integer cents", money(12345) === "123.45");

test("validTransaction accepts an expense", validTransaction({
  date: "2026-12-17",
  type: "expense",
  item: "Lunch",
  category: "餐饮",
  cents: 1250
}));

test("validTransaction rejects non-integer cents", !validTransaction({
  date: "2026-12-17",
  type: "expense",
  item: "Lunch",
  category: "餐饮",
  cents: 12.5
}));

test("validBudgets accepts valid month data", validBudgets({
  "2026-12": 50000
}));

test("validSavings accepts an account", validSavings({
  name: "Emergency Fund",
  balanceCents: 100000,
  aprBasisPoints: 250
}));

localStorage.setItem("personalFinance_v1", JSON.stringify([
  {
    date: "2026-12-01",
    type: "income",
    item: "Salary",
    category: "工资",
    cents: 500000
  },
  {
    date: "2026-12-02",
    type: "expense",
    item: "Rent",
    category: "住房",
    cents: 150000
  }
]));
localStorage.setItem("personalFinance_budgets_v1", "{}");
localStorage.removeItem("personalFinance_savings_v1");
load();

const monthly = calculateMonthlyData("2026-12");
test("monthly income uses cents correctly", monthly.incomeCents === 500000);
test("monthly expense uses cents correctly", monthly.expenseCents === 150000);
test("monthly balance is income minus expense",
  monthly.balanceCents === 350000);

document.getElementById("testResults").textContent =
  results.join("\n");
