import {
  load,
  validDate,
  validTransaction,
  validBudgets,
  validSavings,
  validRecurring,
  validAccount,
  validGoal,
  parseCsv,
  parseChaseCsv,
  APP_STATE_KEY
} from "./storage.js";
import { money } from "./transactions.js";
import { calculateMonthlyData } from "./analysis.js";
import { shouldApplyRecurring } from "./ui.js";

const results = [];

function test(name, condition) {
  results.push(`${condition ? "PASS" : "FAIL"}: ${name}`);
  if (!condition) throw new Error(name);
}

test("validDate accepts a real leap-day", validDate("2024-02-29"));
test("validDate rejects an impossible date", !validDate("2023-02-29"));
test("money formats integer cents", money(12345) === "123.45");

test("validAccount rejects malformed account objects", !validAccount({
  name: "Checking",
  type: "checking",
  balanceCents: "100"
}));

test("validGoal rejects malformed goal objects", !validGoal({
  name: "Trip",
  targetCents: 10000,
  savedCents: null
}));

test("parseCsv handles quoted commas", parseCsv(
  'Description,Amount\n"Coffee, Tea",12.34'
)[1][0] === "Coffee, Tea");

test("parseChaseCsv ignores card payment rows", parseChaseCsv(
  "Transaction Date,Description,Category,Type,Amount\n" +
  "12/31/2026,Coffee,Food & Drink,Sale,12.34\n" +
  "12/31/2026,Card Payment,Payment,Payment,-100"
).length === 1);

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

test("validRecurring accepts semiannual schedules", validRecurring({
  name: "Insurance",
  type: "expense",
  amountCents: 30000,
  category: "住房",
  frequency: "semiannual",
  startDate: "2026-12-15"
}));

test("monthly recurring transactions apply every month",
  shouldApplyRecurring({
    frequency: "monthly",
    startMonth: "2026-12"
  }, "2027-03"));

test("monthly recurring transactions do not apply before start month",
  !shouldApplyRecurring({
    frequency: "monthly",
    startMonth: "2026-12"
  }, "2026-11"));

test("semiannual recurring transactions apply every six months",
  shouldApplyRecurring({
    frequency: "semiannual",
    startMonth: "2026-12"
  }, "2027-06"));

test("semiannual recurring transactions skip off months",
  !shouldApplyRecurring({
    frequency: "semiannual",
    startMonth: "2026-12"
  }, "2027-02"));

test("annual recurring transactions apply only after twelve months",
  shouldApplyRecurring({
    frequency: "annual",
    startMonth: "2026-12"
  }, "2027-12"));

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
localStorage.removeItem(APP_STATE_KEY);
load();

const monthly = calculateMonthlyData("2026-12");
test("monthly income uses cents correctly", monthly.incomeCents === 500000);
test("monthly expense uses cents correctly", monthly.expenseCents === 150000);
test("monthly balance is income minus expense",
  monthly.balanceCents === 350000);

document.getElementById("testResults").textContent =
  results.join("\n");
