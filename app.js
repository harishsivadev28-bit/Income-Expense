const { useState, useEffect, useMemo } = React;

// ---------- constants ----------
const STORAGE_KEY = "treasure-ledger-data-v1";
const DEFAULT_INCOME = ["Salary", "Freelance/Consulting", "NatureShe Sales", "Family Support", "Interest/Investment", "Refunds/Reimbursements", "Gifts Received", "Other Income"];
const DEFAULT_EXPENSE = ["Food & Dining", "Groceries", "Rent", "Electricity/Water/Gas", "Mobile & Internet", "Transport/Fuel", "Travel", "Study/Exam Fees", "Books & Stationery", "Subscriptions", "Shopping/Clothing", "Health & Medical", "Entertainment", "Gifts & Donations", "Household/Maintenance", "Insurance", "Loan/EMI", "Other Expense"];
const ACCOUNT_TYPES = ["Bank", "Cash", "Wallet/UPI"];
const ADD_NEW = "__add_new__";
const PIE_COLORS = ["#E63946", "#F5B700", "#2EC4B6", "#7B4FA0", "#FF8A65", "#4FC3F7", "#AED581", "#BA68C8", "#4DB6AC", "#F06292"];

const NAV = [
  { key: "dashboard", label: "Dashboard", icon: "🧭" },
  { key: "transactions", label: "Transactions", icon: "🗺️" },
  { key: "add", label: "Add Entry", icon: "➕" },
  { key: "budgets", label: "Budgets", icon: "🎯" },
  { key: "goals", label: "Goals", icon: "💎" },
  { key: "recurring", label: "Recurring", icon: "🔄" },
  { key: "ledgers", label: "Ledgers", icon: "⚓" },
];

// ---------- helpers ----------
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function formatINR(n) {
  const sign = n < 0 ? "-" : "";
  return sign + "₹" + Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function todayStr() { return new Date().toISOString().slice(0, 10); }
function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
function monthKeyOf(dateStr) { return dateStr.slice(0, 7); }

function periodStart(period) {
  const now = new Date();
  if (period === "week") { const d = new Date(now); d.setDate(d.getDate() - 6); return d.toISOString().slice(0, 10); }
  if (period === "month") { return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10); }
  if (period === "year") { return new Date(now.getFullYear(), 0, 1).toISOString().slice(0, 10); }
  return null;
}

function downloadCSV(entries, accounts) {
  const accName = (id) => (accounts.find((a) => a.id === id) || {}).name || "";
  const header = ["Date", "Type", "Category", "Account", "To Account", "Tag", "Amount", "Note"];
  const rows = entries.map((e) => [
    e.date, e.type, e.category || "", accName(e.accountId), e.toAccountId ? accName(e.toAccountId) : "",
    e.tag || "", e.amount, (e.note || "").replace(/,/g, ";"),
  ]);
  const csv = [header, ...rows].map((r) => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "transactions.csv"; a.click();
  URL.revokeObjectURL(url);
}

// ---------- small reusable UI ----------
function Field({ label, children, full }) {
  return (
    <div style={full ? { gridColumn: "1 / -1" } : {}}>
      <label className="field-label">{label}</label>
      {children}
    </div>
  );
}

function DonutChart({ data, size = 200 }) {
  const total = data.reduce((s, d) => s + d.amount, 0);
  if (total <= 0) return <p style={{ color: "var(--muted)" }}>No expenses logged for this period.</p>;
  let acc = 0;
  const stops = data.map((d, i) => {
    const start = (acc / total) * 360;
    acc += d.amount;
    const end = (acc / total) * 360;
    return `${PIE_COLORS[i % PIE_COLORS.length]} ${start}deg ${end}deg`;
  });
  const gradient = `conic-gradient(${stops.join(", ")})`;
  return (
    <div style={{ display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}>
      <div style={{ width: size, height: size, borderRadius: "50%", background: gradient, border: "3px solid var(--ink)", flexShrink: 0, position: "relative" }}>
        <div style={{ position: "absolute", inset: size * 0.28, background: "var(--card)", borderRadius: "50%", border: "2px solid var(--ink)", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
          <span style={{ fontSize: "0.65rem", color: "var(--muted)" }}>Total</span>
          <span className="display" style={{ fontWeight: 800, fontSize: "0.85rem" }}>{formatINR(total)}</span>
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 160 }}>
        {data.map((d, i) => (
          <div key={d.category} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, fontSize: "0.8rem" }}>
            <span style={{ width: 12, height: 12, borderRadius: "50%", background: PIE_COLORS[i % PIE_COLORS.length], border: "1.5px solid var(--ink)", flexShrink: 0 }}></span>
            <span style={{ flex: 1 }}>{d.category}</span>
            <span style={{ fontWeight: 700 }}>{formatINR(d.amount)}</span>
            <span style={{ color: "var(--muted)", fontSize: "0.7rem" }}>({((d.amount / total) * 100).toFixed(0)}%)</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniBarTrend({ data }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.income, d.expense)));
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 160, overflowX: "auto", paddingTop: 8 }}>
      {data.map((d) => (
        <div key={d.month} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, minWidth: 44 }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 120 }}>
            <div title={`Income ${formatINR(d.income)}`} style={{ width: 12, height: `${(d.income / max) * 100}%`, background: "var(--teal)", border: "1.5px solid var(--ink)", borderRadius: "3px 3px 0 0" }}></div>
            <div title={`Expense ${formatINR(d.expense)}`} style={{ width: 12, height: `${(d.expense / max) * 100}%`, background: "var(--red)", border: "1.5px solid var(--ink)", borderRadius: "3px 3px 0 0" }}></div>
          </div>
          <span style={{ fontSize: "0.62rem", color: "var(--muted)" }}>{d.month.slice(5)}/{d.month.slice(2, 4)}</span>
        </div>
      ))}
    </div>
  );
}

function Ring({ pct, label, sub }) {
  const p = Math.max(0, Math.min(100, pct));
  const color = p >= 100 ? "var(--teal)" : p >= 60 ? "var(--gold)" : "var(--red)";
  const gradient = `conic-gradient(${color} ${p * 3.6}deg, #00000022 0deg)`;
  return (
    <div className="ring-wrap">
      <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: gradient, border: "2.5px solid var(--ink)" }}></div>
      <div className="ring-center">
        <div>{p.toFixed(0)}%<br /><span style={{ fontWeight: 500, fontSize: "0.6rem" }}>{sub}</span></div>
      </div>
    </div>
  );
}

// ---------- main app ----------
function App() {
  const [entries, setEntries] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [customCats, setCustomCats] = useState({ income: [], expense: [] });
  const [budgets, setBudgets] = useState({});
  const [recurring, setRecurring] = useState([]);
  const [goals, setGoals] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [view, setView] = useState("dashboard");

  // dashboard controls
  const [period, setPeriod] = useState("month");
  const [scope, setScope] = useState("all");

  // add entry form
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(DEFAULT_EXPENSE[0]);
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayStr());
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [tag, setTag] = useState("Personal");
  const [error, setError] = useState("");

  // transactions filters
  const [search, setSearch] = useState("");
  const [filterAccount, setFilterAccount] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);

  // accounts form
  const [newAccName, setNewAccName] = useState("");
  const [newAccType, setNewAccType] = useState("Bank");
  const [newAccOpening, setNewAccOpening] = useState("");
  const [acctError, setAcctError] = useState("");

  // recurring form
  const [rType, setRType] = useState("expense");
  const [rCategory, setRCategory] = useState(DEFAULT_EXPENSE[0]);
  const [rAmount, setRAmount] = useState("");
  const [rAccountId, setRAccountId] = useState("");
  const [rDay, setRDay] = useState("1");
  const [rTag, setRTag] = useState("Personal");
  const [rNote, setRNote] = useState("");

  // goal form
  const [gName, setGName] = useState("");
  const [gTarget, setGTarget] = useState("");
  const [gAccountId, setGAccountId] = useState("all");
  const [gDeadline, setGDeadline] = useState("");

  // ---- load / save ----
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        setEntries(p.entries || []);
        setAccounts(p.accounts && p.accounts.length ? p.accounts : [{ id: "cash", name: "Cash Pouch", type: "Cash", openingBalance: 0 }]);
        setCustomCats(p.customCats || { income: [], expense: [] });
        setBudgets(p.budgets || {});
        setRecurring(p.recurring || []);
        setGoals(p.goals || []);
      } else {
        setAccounts([{ id: "cash", name: "Cash Pouch", type: "Cash", openingBalance: 0 }]);
      }
    } catch (e) {
      setAccounts([{ id: "cash", name: "Cash Pouch", type: "Cash", openingBalance: 0 }]);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ entries, accounts, customCats, budgets, recurring, goals }));
  }, [entries, accounts, customCats, budgets, recurring, goals, loaded]);

  useEffect(() => {
    const list = type === "income" ? [...DEFAULT_INCOME, ...customCats.income] : [...DEFAULT_EXPENSE, ...customCats.expense];
    setCategory(list[0]);
    setAddingCat(false);
  }, [type]);

  useEffect(() => {
    if (accounts.length) {
      if (!accountId) setAccountId(accounts[0].id);
      if (!toAccountId) setToAccountId(accounts.length > 1 ? accounts[1].id : accounts[0].id);
      if (!rAccountId) setRAccountId(accounts[0].id);
    }
  }, [accounts]);

  // ---- auto-post recurring ----
  useEffect(() => {
    if (!loaded) return;
    const today = new Date();
    const y = today.getFullYear(), m = today.getMonth();
    const mk = `${y}-${String(m + 1).padStart(2, "0")}`;
    let changed = false;
    const next = [...entries];
    recurring.forEach((r) => {
      const already = next.some((e) => e.recurringId === r.id && monthKeyOf(e.date) === mk);
      if (!already && today.getDate() >= Number(r.dayOfMonth)) {
        const day = Math.min(Number(r.dayOfMonth), daysInMonth(y, m));
        const dstr = `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        next.push({ id: uid(), type: r.type, amount: r.amount, category: r.category, note: (r.note ? r.note + " " : "") + "(auto)", date: dstr, accountId: r.accountId, tag: r.tag, recurringId: r.id });
        changed = true;
      }
    });
    if (changed) setEntries(next);
    // eslint-disable-next-line
  }, [loaded, recurring]);

  // ---- derived helpers ----
  const accountName = (id) => (accounts.find((a) => a.id === id) || {}).name || "—";
  const accountBalance = (id) => {
    const acc = accounts.find((a) => a.id === id);
    if (!acc) return 0;
    let bal = acc.openingBalance || 0;
    entries.forEach((e) => {
      if (e.type === "transfer") {
        if (e.accountId === id) bal -= e.amount;
        if (e.toAccountId === id) bal += e.amount;
      } else if (e.accountId === id) {
        bal += e.type === "income" ? e.amount : -e.amount;
      }
    });
    return bal;
  };
  const totalBalance = useMemo(() => accounts.reduce((s, a) => s + accountBalance(a.id), 0), [accounts, entries]);

  const sorted = useMemo(() => [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)), [entries]);

  const inScope = (e) => scope === "all" || e.tag === scope;
  const start = periodStart(period);
  const periodEntries = useMemo(() => sorted.filter((e) => e.type !== "transfer" && inScope(e) && (!start || e.date >= start)), [sorted, period, scope]);

  const totals = useMemo(() => {
    let income = 0, expense = 0;
    periodEntries.forEach((e) => (e.type === "income" ? (income += e.amount) : (expense += e.amount)));
    return { income, expense, net: income - expense };
  }, [periodEntries]);

  // month-over-month comparison (always calendar month, respects scope)
  const momCompare = useMemo(() => {
    const now = new Date();
    const curKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
    const sums = { cur: { income: 0, expense: 0 }, prev: { income: 0, expense: 0 } };
    sorted.forEach((e) => {
      if (e.type === "transfer" || !inScope(e)) return;
      const mk = monthKeyOf(e.date);
      const bucket = mk === curKey ? sums.cur : mk === prevKey ? sums.prev : null;
      if (!bucket) return;
      bucket[e.type] += e.amount;
    });
    const pct = (cur, prev) => (prev > 0 ? ((cur - prev) / prev) * 100 : cur > 0 ? 100 : 0);
    return {
      incomePct: pct(sums.cur.income, sums.prev.income),
      expensePct: pct(sums.cur.expense, sums.prev.expense),
      hasPrev: sums.prev.income > 0 || sums.prev.expense > 0,
    };
  }, [sorted, scope]);

  // spending insight
  const insight = useMemo(() => {
    const now = new Date();
    const curKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
    const cur = {}, prev = {};
    sorted.forEach((e) => {
      if (e.type !== "expense" || !inScope(e)) return;
      const mk = monthKeyOf(e.date);
      if (mk === curKey) cur[e.category] = (cur[e.category] || 0) + e.amount;
      if (mk === prevKey) prev[e.category] = (prev[e.category] || 0) + e.amount;
    });
    let best = null;
    Object.keys(cur).forEach((cat) => {
      const diff = cur[cat] - (prev[cat] || 0);
      if (diff > 0 && (!best || diff > best.diff)) best = { cat, diff, cur: cur[cat], prev: prev[cat] || 0 };
    });
    if (!best) {
      const curTotal = Object.values(cur).reduce((s, v) => s + v, 0);
      const prevTotal = Object.values(prev).reduce((s, v) => s + v, 0);
      if (prevTotal > 0 && curTotal < prevTotal) {
        const pct = (((prevTotal - curTotal) / prevTotal) * 100).toFixed(0);
        return `Nice — total spending is down ${pct}% from last month.`;
      }
      return "Keep logging entries to unlock spending insights.";
    }
    const pct = best.prev > 0 ? ((best.diff / best.prev) * 100).toFixed(0) : "100";
    return `You spent ${pct}% more on ${best.cat} this month than last (${formatINR(best.prev)} → ${formatINR(best.cur)}).`;
  }, [sorted, scope]);

  // runway
  const runway = useMemo(() => {
    const now = new Date();
    const months = [];
    for (let i = 1; i <= 3; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    }
    const sums = {};
    sorted.forEach((e) => {
      if (e.type !== "expense") return;
      const mk = monthKeyOf(e.date);
      if (months.includes(mk)) sums[mk] = (sums[mk] || 0) + e.amount;
    });
    const monthsWithData = Object.keys(sums).length;
    if (monthsWithData === 0) return null;
    const avg = Object.values(sums).reduce((s, v) => s + v, 0) / monthsWithData;
    if (avg <= 0) return null;
    return totalBalance / avg;
  }, [sorted, totalBalance]);

  // business vs personal split (respects period, ignores scope toggle)
  const splitByTag = useMemo(() => {
    const res = { Personal: { income: 0, expense: 0 }, Business: { income: 0, expense: 0 } };
    sorted.forEach((e) => {
      if (e.type === "transfer" || (start && e.date < start)) return;
      const t = e.tag === "Business" ? "Business" : "Personal";
      res[t][e.type] += e.amount;
    });
    return res;
  }, [sorted, period]);

  const monthlyTrend = useMemo(() => {
    const map = {};
    sorted.forEach((e) => {
      if (e.type === "transfer") return;
      const mk = monthKeyOf(e.date);
      if (!map[mk]) map[mk] = { month: mk, income: 0, expense: 0 };
      map[mk][e.type] += e.amount;
    });
    return Object.values(map).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
  }, [sorted]);

  const categoryTotals = useMemo(() => {
    return Object.entries(periodEntries.reduce((acc, e) => {
      if (e.type !== "expense") return acc;
      acc[e.category] = (acc[e.category] || 0) + e.amount;
      return acc;
    }, {})).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount).slice(0, 8);
  }, [periodEntries]);

  const recent = [...sorted].reverse().slice(0, 6);

  const quickAdds = useMemo(() => {
    const freq = {};
    entries.forEach((e) => {
      if (e.type === "transfer") return;
      const key = `${e.type}|${e.category}|${e.accountId}|${e.tag || "Personal"}`;
      freq[key] = (freq[key] || 0) + 1;
    });
    return Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([key]) => {
      const [t, cat, acc, tg] = key.split("|");
      return { type: t, category: cat, accountId: acc, tag: tg };
    });
  }, [entries]);

  // ---- filtered transactions list ----
  const filteredTx = useMemo(() => {
    return [...sorted].reverse().filter((e) => {
      if (filterAccount !== "all" && e.accountId !== filterAccount && e.toAccountId !== filterAccount) return false;
      if (filterType !== "all" && e.type !== filterType) return false;
      if (dateFrom && e.date < dateFrom) return false;
      if (dateTo && e.date > dateTo) return false;
      if (search) {
        const s = search.toLowerCase();
        const hay = `${e.category || ""} ${e.note || ""}`.toLowerCase();
        if (!hay.includes(s)) return false;
      }
      return true;
    });
  }, [sorted, filterAccount, filterType, dateFrom, dateTo, search]);

  // ---- actions ----
  function addEntry() {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return setError("Enter an amount greater than zero.");
    if (!date) return setError("Pick a date.");
    if (type === "transfer") {
      if (!accountId || !toAccountId) return setError("Select both ledgers.");
      if (accountId === toAccountId) return setError("Pick two different ledgers.");
      setEntries((prev) => [...prev, { id: uid(), type: "transfer", amount: amt, accountId, toAccountId, date, note: note.trim() }]);
    } else {
      if (!accountId) return setError("Select a ledger.");
      if (!category) return setError("Pick or add a category.");
      setEntries((prev) => [...prev, { id: uid(), type, amount: amt, category, note: note.trim(), date, accountId, tag }]);
    }
    setAmount(""); setNote(""); setError("");
  }

  function applyQuickAdd(q) {
    setType(q.type); setCategory(q.category); setAccountId(q.accountId); setTag(q.tag);
    setView("add");
  }

  function removeEntry(id) { setEntries((prev) => prev.filter((e) => e.id !== id)); }

  function startEdit(e) { setEditingId(e.id); setEditDraft({ ...e }); }
  function saveEdit() {
    setEntries((prev) => prev.map((e) => (e.id === editingId ? { ...editDraft, amount: parseFloat(editDraft.amount) || 0 } : e)));
    setEditingId(null); setEditDraft(null);
  }

  function confirmNewCategory() {
    const name = newCatName.trim();
    if (!name) return;
    setCustomCats((prev) => {
      const key = type === "income" ? "income" : "expense";
      const existing = key === "income" ? DEFAULT_INCOME : DEFAULT_EXPENSE;
      if (prev[key].includes(name) || existing.includes(name)) return prev;
      return { ...prev, [key]: [...prev[key], name] };
    });
    setCategory(name); setNewCatName(""); setAddingCat(false);
  }

  function addAccount() {
    if (!newAccName.trim()) return setAcctError("Give this ledger a name.");
    const opening = parseFloat(newAccOpening) || 0;
    setAccounts((prev) => [...prev, { id: uid(), name: newAccName.trim(), type: newAccType, openingBalance: opening }]);
    setNewAccName(""); setNewAccOpening(""); setAcctError("");
  }
  function removeAccount(id) {
    if (entries.some((e) => e.accountId === id || e.toAccountId === id)) return setAcctError("Can't remove — this ledger has entries against it.");
    if (accounts.length === 1) return setAcctError("At least one ledger must remain.");
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    setAcctError("");
  }
  function removeCategory(kind, name) { setCustomCats((prev) => ({ ...prev, [kind]: prev[kind].filter((c) => c !== name) })); }

  function setBudget(cat, val) { setBudgets((prev) => ({ ...prev, [cat]: parseFloat(val) || 0 })); }

  function addRecurring() {
    const amt = parseFloat(rAmount);
    if (!amt || amt <= 0 || !rAccountId) return;
    setRecurring((prev) => [...prev, { id: uid(), type: rType, category: rCategory, amount: amt, accountId: rAccountId, dayOfMonth: Number(rDay) || 1, tag: rTag, note: rNote.trim() }]);
    setRAmount(""); setRNote("");
  }
  function removeRecurring(id) { setRecurring((prev) => prev.filter((r) => r.id !== id)); }
  function logRecurringNow(r) {
    setEntries((prev) => [...prev, { id: uid(), type: r.type, amount: r.amount, category: r.category, note: (r.note ? r.note + " " : "") + "(manual)", date: todayStr(), accountId: r.accountId, tag: r.tag, recurringId: r.id }]);
  }

  function addGoal() {
    const target = parseFloat(gTarget);
    if (!gName.trim() || !target || target <= 0) return;
    setGoals((prev) => [...prev, { id: uid(), name: gName.trim(), targetAmount: target, accountId: gAccountId, deadline: gDeadline }]);
    setGName(""); setGTarget(""); setGDeadline("");
  }
  function removeGoal(id) { setGoals((prev) => prev.filter((g) => g.id !== id)); }
  function goalSaved(g) { return g.accountId === "all" ? totalBalance : accountBalance(g.accountId); }

  const categories = type === "income" ? [...DEFAULT_INCOME, ...customCats.income] : [...DEFAULT_EXPENSE, ...customCats.expense];
  const rCategories = rType === "income" ? [...DEFAULT_INCOME, ...customCats.income] : [...DEFAULT_EXPENSE, ...customCats.expense];
  const allExpenseCats = [...DEFAULT_EXPENSE, ...customCats.expense];

  return (
    <div className="app-wrap">
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <div className="comic-card-sm" style={{ background: "var(--gold)", padding: 10, fontSize: "1.4rem" }}>🧭</div>
        <div>
          <h1 className="display" style={{ color: "#FFF8E7", fontWeight: 800, margin: 0, fontSize: "1.6rem", lineHeight: 1 }}>Hari's Treasure Ledger</h1>
          <p style={{ color: "#BFE3F5", fontSize: "0.8rem", margin: "4px 0 0" }}>Chart your income, hunt down every expense</p>
        </div>
      </div>

      <div className="nav-row">
        {NAV.map((n) => (
          <button key={n.key} className={"nav-btn" + (view === n.key ? " active" : "")} onClick={() => setView(n.key)}>
            <span>{n.icon}</span> {n.label}
          </button>
        ))}
      </div>

      {view === "dashboard" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <select className="input" style={{ width: "auto" }} value={period} onChange={(e) => setPeriod(e.target.value)}>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
              <option value="year">This Year</option>
              <option value="all">All Time</option>
            </select>
            <select className="input" style={{ width: "auto" }} value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="all">All (Personal + Business)</option>
              <option value="Personal">Personal Only</option>
              <option value="Business">Business Only</option>
            </select>
          </div>

          <div className="comic-card" style={{ padding: 20, display: "flex", alignItems: "center", justifyContent: "space-between", background: "linear-gradient(135deg, var(--gold), #FFE28A)" }}>
            <div>
              <p className="display" style={{ fontSize: "0.7rem", textTransform: "uppercase", fontWeight: 700, opacity: 0.7, margin: 0 }}>Total Treasure (Net Worth)</p>
              <p className="display" style={{ fontSize: "1.9rem", fontWeight: 800, margin: "4px 0 0" }}>{formatINR(totalBalance)}</p>
            </div>
            <span style={{ fontSize: "2.4rem" }}>💎</span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="comic-card-sm" style={{ padding: 14 }}>
              <p style={{ fontSize: "0.7rem", textTransform: "uppercase", fontWeight: 700, margin: "0 0 4px" }}>📈 Income</p>
              <p className="display" style={{ color: "var(--teal)", fontSize: "1.3rem", fontWeight: 800, margin: 0 }}>{formatINR(totals.income)}</p>
              {period === "month" && momCompare.hasPrev && (
                <p style={{ fontSize: "0.7rem", color: momCompare.incomePct >= 0 ? "var(--teal)" : "var(--red)", margin: "4px 0 0" }}>
                  {momCompare.incomePct >= 0 ? "▲" : "▼"} {Math.abs(momCompare.incomePct).toFixed(0)}% vs last month
                </p>
              )}
            </div>
            <div className="comic-card-sm" style={{ padding: 14 }}>
              <p style={{ fontSize: "0.7rem", textTransform: "uppercase", fontWeight: 700, margin: "0 0 4px" }}>📉 Expenses</p>
              <p className="display" style={{ color: "var(--red)", fontSize: "1.3rem", fontWeight: 800, margin: 0 }}>{formatINR(totals.expense)}</p>
              {period === "month" && momCompare.hasPrev && (
                <p style={{ fontSize: "0.7rem", color: momCompare.expensePct <= 0 ? "var(--teal)" : "var(--red)", margin: "4px 0 0" }}>
                  {momCompare.expensePct >= 0 ? "▲" : "▼"} {Math.abs(momCompare.expensePct).toFixed(0)}% vs last month
                </p>
              )}
            </div>
          </div>

          <div className="comic-card-sm" style={{ padding: 14 }}>
            <p style={{ fontSize: "0.8rem", margin: 0 }}>💡 {insight}</p>
          </div>

          <div className="comic-card-sm" style={{ padding: 14 }}>
            <p style={{ fontSize: "0.7rem", textTransform: "uppercase", fontWeight: 700, margin: "0 0 4px" }}>⛽ Runway</p>
            {runway === null ? (
              <p style={{ fontSize: "0.8rem", color: "var(--muted)", margin: 0 }}>Log at least one full month of expenses to see your runway estimate.</p>
            ) : (
              <p className="display" style={{ fontSize: "1.2rem", fontWeight: 800, margin: 0 }}>{runway.toFixed(1)} months <span style={{ fontWeight: 400, fontSize: "0.75rem", color: "var(--muted)" }}>of expenses covered by current balance</span></p>
            )}
          </div>

          <div className="comic-card-sm" style={{ padding: 14 }}>
            <p className="display" style={{ fontWeight: 700, fontSize: "0.9rem", margin: "0 0 8px" }}>Personal vs Business</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: "0.78rem" }}>
              {["Personal", "Business"].map((t) => (
                <div key={t}>
                  <p style={{ fontWeight: 700, margin: "0 0 2px" }}>{t}</p>
                  <p style={{ margin: 0, color: "var(--teal)" }}>+{formatINR(splitByTag[t].income)}</p>
                  <p style={{ margin: 0, color: "var(--red)" }}>-{formatINR(splitByTag[t].expense)}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="display" style={{ color: "#FFF8E7", fontWeight: 700, marginBottom: 8 }}>Your Ledgers</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {accounts.map((a) => (
                <div key={a.id} className="comic-card-sm" style={{ padding: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <p style={{ fontSize: "0.8rem", fontWeight: 600, margin: 0 }}>{a.type === "Bank" ? "🏦" : "👛"} {a.name}</p>
                  </div>
                  <p style={{ fontWeight: 700, color: accountBalance(a.id) >= 0 ? "var(--teal)" : "var(--red)", fontSize: "0.8rem", margin: 0 }}>{formatINR(accountBalance(a.id))}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="comic-card-sm" style={{ padding: 14 }}>
            <p className="display" style={{ fontWeight: 700, fontSize: "0.9rem", margin: "0 0 10px" }}>Where Your Treasure Goes</p>
            <DonutChart data={categoryTotals} />
          </div>

          {monthlyTrend.length > 0 && (
            <div className="comic-card-sm" style={{ padding: 14 }}>
              <p className="display" style={{ fontWeight: 700, fontSize: "0.9rem", margin: "0 0 6px" }}>Treasure Over Time</p>
              <div style={{ display: "flex", gap: 12, fontSize: "0.7rem", marginBottom: 4 }}>
                <span><span style={{ display: "inline-block", width: 10, height: 10, background: "var(--teal)", border: "1px solid var(--ink)", marginRight: 4 }}></span>Income</span>
                <span><span style={{ display: "inline-block", width: 10, height: 10, background: "var(--red)", border: "1px solid var(--ink)", marginRight: 4 }}></span>Expense</span>
              </div>
              <MiniBarTrend data={monthlyTrend} />
            </div>
          )}

          <div className="comic-card-sm" style={{ padding: 14 }}>
            <p className="display" style={{ fontWeight: 700, fontSize: "0.9rem", margin: "0 0 8px" }}>Recent Log</p>
            {recent.length === 0 && <p style={{ color: "var(--muted)", fontSize: "0.8rem" }}>No entries yet.</p>}
            {recent.map((e) => (
              <div key={e.id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", padding: "5px 0", borderBottom: "1px solid #00000012" }}>
                <span>{e.type === "income" ? "🪙" : e.type === "transfer" ? "🔄" : "⚓"} {e.category || "Transfer"} <span style={{ color: "var(--muted)", fontSize: "0.7rem" }}>· {accountName(e.accountId)}</span></span>
                <span style={{ fontWeight: 600, color: e.type === "income" ? "var(--teal)" : e.type === "transfer" ? "var(--purple)" : "var(--red)" }}>
                  {e.type === "income" ? "+" : e.type === "transfer" ? "" : "-"}{formatINR(e.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === "transactions" && (
        <div className="comic-card" style={{ overflow: "hidden" }}>
          <div style={{ padding: 14, borderBottom: "2px solid var(--ink)", display: "flex", flexWrap: "wrap", gap: 8 }}>
            <input className="input" style={{ width: 160 }} placeholder="Search category/note" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="input" style={{ width: "auto" }} value={filterAccount} onChange={(e) => setFilterAccount(e.target.value)}>
              <option value="all">All Ledgers</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <select className="input" style={{ width: "auto" }} value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              <option value="all">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
              <option value="transfer">Transfer</option>
            </select>
            <input className="input" style={{ width: 130 }} type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            <input className="input" style={{ width: 130 }} type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            <button className="btn btn-ghost" onClick={() => downloadCSV(filteredTx, accounts)}>⬇ Export CSV</button>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ fontSize: "0.8rem" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid var(--ink)", textTransform: "uppercase", fontSize: "0.65rem" }}>
                  <th style={{ padding: "8px 14px" }}>Date</th>
                  <th style={{ padding: "8px" }}>Category</th>
                  <th style={{ padding: "8px" }}>Ledger</th>
                  <th style={{ padding: "8px" }}>Tag</th>
                  <th style={{ padding: "8px", textAlign: "right" }}>Amount</th>
                  <th style={{ padding: "8px" }}></th>
                </tr>
              </thead>
              <tbody>
                {filteredTx.length === 0 && <tr><td colSpan={6} style={{ padding: 24, textAlign: "center", color: "var(--muted)" }}>No matching entries.</td></tr>}
                {filteredTx.map((e) => editingId === e.id ? (
                  <tr key={e.id} style={{ borderBottom: "1px solid #00000018", background: "#00000008" }}>
                    <td style={{ padding: 8 }}><input className="input" type="date" value={editDraft.date} onChange={(ev) => setEditDraft({ ...editDraft, date: ev.target.value })} /></td>
                    <td style={{ padding: 8 }}><input className="input" value={editDraft.category || ""} onChange={(ev) => setEditDraft({ ...editDraft, category: ev.target.value })} /></td>
                    <td style={{ padding: 8 }}>
                      <select className="input" value={editDraft.accountId} onChange={(ev) => setEditDraft({ ...editDraft, accountId: ev.target.value })}>
                        {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    </td>
                    <td style={{ padding: 8 }}>
                      <select className="input" value={editDraft.tag || "Personal"} onChange={(ev) => setEditDraft({ ...editDraft, tag: ev.target.value })}>
                        <option>Personal</option><option>Business</option>
                      </select>
                    </td>
                    <td style={{ padding: 8 }}><input className="input" type="number" value={editDraft.amount} onChange={(ev) => setEditDraft({ ...editDraft, amount: ev.target.value })} /></td>
                    <td style={{ padding: 8, display: "flex", gap: 4 }}>
                      <button className="btn btn-teal" style={{ padding: "4px 8px" }} onClick={saveEdit}>✓</button>
                      <button className="btn btn-ghost" style={{ padding: "4px 8px" }} onClick={() => setEditingId(null)}>✕</button>
                    </td>
                  </tr>
                ) : (
                  <tr key={e.id} style={{ borderBottom: "1px solid #00000018" }} className="tx-row">
                    <td style={{ padding: "8px 14px", whiteSpace: "nowrap" }}>{e.date}</td>
                    <td style={{ padding: 8 }}>{e.category || `Transfer → ${accountName(e.toAccountId)}`} {e.note && <span style={{ color: "var(--muted)" }}>— {e.note}</span>}</td>
                    <td style={{ padding: 8, color: "var(--muted)" }}>{accountName(e.accountId)}</td>
                    <td style={{ padding: 8, color: "var(--muted)" }}>{e.tag || "—"}</td>
                    <td style={{ padding: 8, textAlign: "right", fontWeight: 600, color: e.type === "income" ? "var(--teal)" : e.type === "transfer" ? "var(--purple)" : "var(--red)" }}>
                      {e.type === "income" ? "+" : e.type === "transfer" ? "" : "-"}{formatINR(e.amount)}
                    </td>
                    <td style={{ padding: 8, display: "flex", gap: 6 }}>
                      <button onClick={() => startEdit(e)} title="Edit" style={{ background: "none", border: "none", cursor: "pointer" }}>✏️</button>
                      <button onClick={() => removeEntry(e.id)} title="Delete" style={{ background: "none", border: "none", cursor: "pointer" }}>🗑️</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === "add" && (
        <div className="comic-card" style={{ padding: 20 }}>
          <p className="display" style={{ fontWeight: 700, fontSize: "1.1rem", margin: "0 0 12px" }}>Add a Transaction</p>

          {quickAdds.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <p style={{ fontSize: "0.7rem", textTransform: "uppercase", fontWeight: 700, color: "var(--muted)", marginBottom: 6 }}>Quick Add</p>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {quickAdds.map((q, i) => (
                  <span key={i} className="chip" onClick={() => applyQuickAdd(q)}>{q.type === "income" ? "🪙" : "⚓"} {q.category}</span>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            <button className={"btn " + (type === "expense" ? "btn-red" : "btn-ghost")} onClick={() => setType("expense")}>📉 Expense</button>
            <button className={"btn " + (type === "income" ? "btn-teal" : "btn-ghost")} onClick={() => setType("income")}>📈 Income</button>
            <button className={"btn " + (type === "transfer" ? "btn-gold" : "btn-ghost")} onClick={() => setType("transfer")}>🔄 Transfer</button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Amount"><input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></Field>
            <Field label="Date"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>

            {type === "transfer" ? (
              <React.Fragment>
                <Field label="From Ledger">
                  <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                    {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </Field>
                <Field label="To Ledger">
                  <select className="input" value={toAccountId} onChange={(e) => setToAccountId(e.target.value)}>
                    {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </Field>
              </React.Fragment>
            ) : (
              <React.Fragment>
                <Field label="Ledger">
                  <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                    {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </Field>
                <Field label="Tag">
                  <select className="input" value={tag} onChange={(e) => setTag(e.target.value)}>
                    <option>Personal</option><option>Business</option>
                  </select>
                </Field>
                <Field label="Category" full>
                  {!addingCat ? (
                    <select className="input" value={category} onChange={(e) => e.target.value === ADD_NEW ? setAddingCat(true) : setCategory(e.target.value)}>
                      {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                      <option value={ADD_NEW}>➕ Add new category…</option>
                    </select>
                  ) : (
                    <div style={{ display: "flex", gap: 6 }}>
                      <input className="input" autoFocus value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="New category name" />
                      <button className="btn btn-teal" onClick={confirmNewCategory}>✓</button>
                      <button className="btn btn-ghost" onClick={() => { setAddingCat(false); setNewCatName(""); }}>✕</button>
                    </div>
                  )}
                </Field>
              </React.Fragment>
            )}
            <Field label="Note (optional)" full><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was this for?" /></Field>
          </div>
          {error && <p style={{ color: "var(--red)", fontSize: "0.75rem", marginTop: 10 }}>{error}</p>}
          <button className="btn btn-gold" style={{ marginTop: 14 }} onClick={addEntry}>➕ Save Entry</button>
        </div>
      )}

      {view === "budgets" && (
        <div className="comic-card" style={{ padding: 20 }}>
          <p className="display" style={{ fontWeight: 700, fontSize: "1.1rem", margin: "0 0 4px" }}>Monthly Budgets</p>
          <p style={{ fontSize: "0.78rem", color: "var(--muted)", margin: "0 0 16px" }}>Set a limit for any category — leave blank/0 to skip tracking it.</p>
          {(() => {
            const now = new Date();
            const mk = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
            const spend = {};
            sorted.forEach((e) => { if (e.type === "expense" && monthKeyOf(e.date) === mk) spend[e.category] = (spend[e.category] || 0) + e.amount; });
            return allExpenseCats.map((cat) => {
              const limit = budgets[cat] || 0;
              const cur = spend[cat] || 0;
              const pct = limit > 0 ? Math.min(150, (cur / limit) * 100) : 0;
              const color = pct >= 100 ? "var(--red)" : pct >= 80 ? "var(--gold)" : "var(--teal)";
              return (
                <div key={cat} style={{ marginBottom: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4, fontSize: "0.8rem" }}>
                    <span>{cat}</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      {limit > 0 && <span style={{ color: "var(--muted)" }}>{formatINR(cur)} / {formatINR(limit)}</span>}
                      <input className="input" type="number" style={{ width: 90 }} placeholder="Limit" defaultValue={limit || ""} onBlur={(e) => setBudget(cat, e.target.value)} />
                    </div>
                  </div>
                  {limit > 0 && <div className="progress-track"><div className="progress-fill" style={{ width: `${pct}%`, background: color }}></div></div>}
                </div>
              );
            });
          })()}
        </div>
      )}

      {view === "goals" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="comic-card" style={{ padding: 20 }}>
            <p className="display" style={{ fontWeight: 700, fontSize: "1.1rem", margin: "0 0 12px" }}>New Savings Goal</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Field label="Goal Name"><input className="input" value={gName} onChange={(e) => setGName(e.target.value)} placeholder="e.g. Emergency Fund" /></Field>
              <Field label="Target Amount"><input className="input" type="number" value={gTarget} onChange={(e) => setGTarget(e.target.value)} placeholder="50000" /></Field>
              <Field label="Linked Ledger">
                <select className="input" value={gAccountId} onChange={(e) => setGAccountId(e.target.value)}>
                  <option value="all">Total balance (all ledgers)</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </Field>
              <Field label="Deadline (optional)"><input className="input" type="date" value={gDeadline} onChange={(e) => setGDeadline(e.target.value)} /></Field>
            </div>
            <button className="btn btn-gold" style={{ marginTop: 14 }} onClick={addGoal}>➕ Create Goal</button>
          </div>
          <div className="comic-card" style={{ padding: 20 }}>
            <p className="display" style={{ fontWeight: 700, fontSize: "1rem", margin: "0 0 12px" }}>Your Goals</p>
            {goals.length === 0 && <p style={{ color: "var(--muted)", fontSize: "0.85rem" }}>No goals yet — add one above.</p>}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {goals.map((g) => {
                const saved = goalSaved(g);
                const pct = (saved / g.targetAmount) * 100;
                return (
                  <div key={g.id} style={{ display: "flex", alignItems: "center", gap: 14 }} className="comic-card-sm">
                    <div style={{ padding: 12 }}><Ring pct={pct} sub="saved" /></div>
                    <div style={{ flex: 1, paddingRight: 12 }}>
                      <p style={{ fontWeight: 700, margin: 0, fontSize: "0.85rem" }}>{g.name}</p>
                      <p style={{ margin: "2px 0", fontSize: "0.78rem", color: "var(--muted)" }}>{formatINR(saved)} of {formatINR(g.targetAmount)}</p>
                      {g.deadline && <p style={{ margin: 0, fontSize: "0.7rem", color: "var(--muted)" }}>by {g.deadline}</p>}
                    </div>
                    <button onClick={() => removeGoal(g.id)} style={{ background: "none", border: "none", cursor: "pointer", marginRight: 10 }}>🗑️</button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {view === "recurring" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="comic-card" style={{ padding: 20 }}>
            <p className="display" style={{ fontWeight: 700, fontSize: "1.1rem", margin: "0 0 12px" }}>New Recurring Transaction</p>
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <button className={"btn " + (rType === "expense" ? "btn-red" : "btn-ghost")} onClick={() => { setRType("expense"); setRCategory(DEFAULT_EXPENSE[0]); }}>Expense</button>
              <button className={"btn " + (rType === "income" ? "btn-teal" : "btn-ghost")} onClick={() => { setRType("income"); setRCategory(DEFAULT_INCOME[0]); }}>Income</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Field label="Category">
                <select className="input" value={rCategory} onChange={(e) => setRCategory(e.target.value)}>
                  {rCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Amount"><input className="input" type="number" value={rAmount} onChange={(e) => setRAmount(e.target.value)} placeholder="0.00" /></Field>
              <Field label="Ledger">
                <select className="input" value={rAccountId} onChange={(e) => setRAccountId(e.target.value)}>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </Field>
              <Field label="Day of Month">
                <input className="input" type="number" min="1" max="28" value={rDay} onChange={(e) => setRDay(e.target.value)} />
              </Field>
              <Field label="Tag">
                <select className="input" value={rTag} onChange={(e) => setRTag(e.target.value)}>
                  <option>Personal</option><option>Business</option>
                </select>
              </Field>
              <Field label="Note"><input className="input" value={rNote} onChange={(e) => setRNote(e.target.value)} placeholder="e.g. House rent" /></Field>
            </div>
            <button className="btn btn-gold" style={{ marginTop: 14 }} onClick={addRecurring}>➕ Add Recurring</button>
          </div>
          <div className="comic-card" style={{ padding: 20 }}>
            <p className="display" style={{ fontWeight: 700, fontSize: "1rem", margin: "0 0 12px" }}>Active Recurring</p>
            {recurring.length === 0 && <p style={{ color: "var(--muted)", fontSize: "0.85rem" }}>None yet. Rent, EMIs, subscriptions — set them up above and they'll log themselves each month.</p>}
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {recurring.map((r) => (
                <div key={r.id} className="comic-card-sm" style={{ padding: 12, display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem" }}>
                  <div>
                    <p style={{ margin: 0, fontWeight: 600 }}>{r.category} — {formatINR(r.amount)}</p>
                    <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.72rem" }}>Day {r.dayOfMonth} of month · {accountName(r.accountId)} · {r.tag}</p>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className="btn btn-ghost" style={{ padding: "4px 8px", fontSize: "0.7rem" }} onClick={() => logRecurringNow(r)}>Log now</button>
                    <button onClick={() => removeRecurring(r.id)} style={{ background: "none", border: "none", cursor: "pointer" }}>🗑️</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {view === "ledgers" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="comic-card" style={{ padding: 20 }}>
            <p className="display" style={{ fontWeight: 700, fontSize: "1.1rem", margin: "0 0 12px" }}>Create a New Ledger</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              <Field label="Name"><input className="input" value={newAccName} onChange={(e) => setNewAccName(e.target.value)} placeholder="e.g. SBI Savings" /></Field>
              <Field label="Type">
                <select className="input" value={newAccType} onChange={(e) => setNewAccType(e.target.value)}>
                  {ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Opening Balance"><input className="input" type="number" value={newAccOpening} onChange={(e) => setNewAccOpening(e.target.value)} placeholder="0.00" /></Field>
            </div>
            {acctError && <p style={{ color: "var(--red)", fontSize: "0.75rem", marginTop: 8 }}>{acctError}</p>}
            <button className="btn btn-gold" style={{ marginTop: 14 }} onClick={addAccount}>➕ Create Ledger</button>
          </div>

          <div className="comic-card" style={{ padding: 20 }}>
            <p className="display" style={{ fontWeight: 700, fontSize: "1rem", margin: "0 0 12px" }}>Your Ledgers</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {accounts.map((a) => (
                <div key={a.id} className="comic-card-sm" style={{ padding: "10px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.82rem" }}>
                  <span>{a.type === "Bank" ? "🏦" : "👛"} {a.name} <span style={{ color: "var(--muted)", fontSize: "0.68rem" }}>({a.type})</span></span>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontWeight: 600, color: accountBalance(a.id) >= 0 ? "var(--teal)" : "var(--red)" }}>{formatINR(accountBalance(a.id))}</span>
                    <button onClick={() => removeAccount(a.id)} style={{ background: "none", border: "none", cursor: "pointer" }}>🗑️</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {(customCats.income.length > 0 || customCats.expense.length > 0) && (
            <div className="comic-card" style={{ padding: 20 }}>
              <p className="display" style={{ fontWeight: 700, fontSize: "1rem", margin: "0 0 12px" }}>✨ Custom Categories</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {customCats.income.map((c) => (
                  <span key={c} className="chip" style={{ background: "var(--teal)", color: "white", borderColor: "var(--ink)" }}>{c} <span onClick={() => removeCategory("income", c)}>✕</span></span>
                ))}
                {customCats.expense.map((c) => (
                  <span key={c} className="chip" style={{ background: "var(--red)", color: "white", borderColor: "var(--ink)" }}>{c} <span onClick={() => removeCategory("expense", c)}>✕</span></span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
