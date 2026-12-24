import React, { useCallback, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { parseFiscalPages } from "./pdfImport.js";
import "./styles.css";

const API_URL = import.meta.env.VITE_API_URL || "";
const FISCAL_YEARS = ["FY24-25", "FY25-26", "FY26-27"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key) {
  const [year, month] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1));
}

function notify(message, type = "") {
  window.dispatchEvent(new CustomEvent("society-toast", { detail: { message, type } }));
}

function getErrorMessage(body, status) {
  return body?.message || body?.error || `Request failed (${status}).`;
}

async function request(path, auth, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(auth ? { Authorization: auth } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error("Cannot reach the Java API. Start the backend and check that PostgreSQL is running.");
  }
  if (!response.ok) {
    const text = await response.text();
    let body;
    try { body = JSON.parse(text); } catch { body = null; }
    throw new Error(getErrorMessage(body, response.status));
  }
  if (response.status === 204) return null;
  return response.json();
}

function Icon({ name }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7v10H3z" /><path d="M9 20v-6h6v6" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    sunrise: <><path d="M3 19h18M5 15a7 7 0 0 1 14 0M12 2v3m-8 1 2 2m14-2-2 2" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    chart: <><path d="M4 19V9m6 10V5m6 14v-7m5 7H2" /></>,
    building: <><path d="M4 21V5l8-3 8 3v16M2 21h20M8 8h1m6 0h1M8 12h1m6 0h1M10 21v-5h4v5" /></>,
    upload: <><path d="M12 16V4m-5 5 5-5 5 5M4 17v3h16v-3" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

async function parsePdf(file) {
  if (!file || (!file.type.includes("pdf") && !file.name.toLowerCase().endsWith(".pdf"))) throw new Error("Choose a PDF file.");
  if (file.size > 25 * 1024 * 1024) throw new Error("PDF must be smaller than 25 MB.");
  const [pdfjs, pdfWorker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker.default;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  try {
    if (doc.numPages > 50) throw new Error("Statement PDF must have 50 pages or fewer.");
    const pages = await Promise.all(Array.from({ length: doc.numPages }, async (_, index) => {
      const number = index + 1;
      const page = await doc.getPage(number);
      const content = await page.getTextContent();
      return content.items.map((item) => ({ x: item.transform[4], y: item.transform[5], text: item.str }));
    }));
    return parseFiscalPages(pages);
  } finally { await doc.destroy(); }
}

function initialMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function App() {
  const [auth, setAuth] = useState("");
  const [login, setLogin] = useState({ username: "", password: "" });
  const [screen, setScreen] = useState("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [admin, setAdmin] = useState(null);
  const [villas, setVillas] = useState([]);
  const [payments, setPayments] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [month, setMonth] = useState(initialMonth);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [dialog, setDialog] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [registerQuery, setRegisterQuery] = useState("");
  const [drafts, setDrafts] = useState({});
  const [pdfRows, setPdfRows] = useState(null);
  const [pdfName, setPdfName] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const callApi = useCallback((path, options = {}) => request(path, auth, options), [auth]);

  const loadData = useCallback(async (credential = auth) => {
    const api = (path) => request(path, credential);
    const [villasData, paymentsData, bookingsData] = await Promise.all([
      api("/api/villas"), api("/api/payments"), api("/api/bookings"),
    ]);
    setVillas(villasData);
    setPayments(paymentsData);
    setBookings(bookingsData);
  }, [auth]);

  const signIn = async (event) => {
    event.preventDefault();
    setBusy(true); setError("");
    const credential = `Basic ${btoa(`${login.username}:${login.password}`)}`;
    try {
      const account = await request("/api/auth/me", credential);
      if (account.role !== "ADMIN") throw new Error("Administrator access only.");
      setAuth(credential); setAdmin(account); await loadData(credential); setScreen("app");
    } catch (reason) { setError(reason.message || "Sign-in failed."); }
    finally { setBusy(false); }
  };

  const signOut = () => {
    setAuth(""); setAdmin(null); setVillas([]); setPayments([]); setBookings([]); setScreen("login");
  };

  const selectedKey = monthKey(month);
  const paymentsByUnit = useMemo(() => {
    const map = new Map();
    payments.forEach((payment) => map.set(`${payment.villaId}:${payment.billingMonth}`, payment));
    return map;
  }, [payments]);
  const monthPayment = (villa) => paymentsByUnit.get(`${villa.id}:${selectedKey}`);
  const currentKey = monthKey(initialMonth());
  const getStatus = (villa) => monthPayment(villa) ? "paid" : selectedKey > currentKey ? "upcoming" : "pending";
  const sortedVillas = [...villas].sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true, sensitivity: "base" }));
  const visible = sortedVillas.filter((villa) => {
    const status = getStatus(villa);
    const matchesText = !query || [villa.number, villa.ownerName].some((value) => String(value || "").toLowerCase().includes(query.toLowerCase()));
    return matchesText && (filter === "all" || filter === status || filter === "pending" && status === "upcoming");
  });
  const paid = villas.filter((villa) => monthPayment(villa));
  const unpaid = villas.filter((villa) => !monthPayment(villa) && getStatus(villa) !== "upcoming");
  const collection = paid.reduce((sum, villa) => sum + Number(monthPayment(villa).amount || villa.monthlyCharge), 0);
  const expected = villas.filter((villa) => getStatus(villa) !== "upcoming").reduce((sum, villa) => sum + Number(villa.monthlyCharge), 0);
  const arrears = villas.reduce((sum, villa) => sum + Number(villa.arrearsAmount || 0), 0);
  const fiscalSums = FISCAL_YEARS.map((year) => [year, villas.reduce((sum, villa) => sum + Number(villa.fiscalYearDues?.[year] || 0), 0)]);

  const changeMonth = (amount) => setMonth((date) => new Date(date.getFullYear(), date.getMonth() + amount, 1));
  const openVilla = (villa = null) => {
    setEditing(villa);
    setForm(villa
      ? { number: villa.number, ownerName: villa.ownerName || "", monthlyCharge: villa.monthlyCharge }
      : { number: "", ownerName: "", monthlyCharge: "" });
    setDialog("villa");
  };

  async function saveVilla(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const body = {
        ...(editing || {}),
        number: form.number.trim(),
        ownerName: form.ownerName.trim(),
        ownerPhone: editing?.ownerPhone || null,
        unitType: editing?.unitType || null,
        monthlyCharge: Number(form.monthlyCharge),
        arrearsMonths: editing?.arrearsMonths || 0,
        arrearsAmount: editing?.arrearsAmount || 0,
        arrearsSource: editing?.arrearsSource || null,
        fiscalYearDues: editing?.fiscalYearDues || {},
        fiscalYearMonths: editing?.fiscalYearMonths || {},
      };
      if (editing) await callApi(`/api/villas/${editing.id}`, { method: "PUT", body: JSON.stringify(body) });
      else await callApi("/api/villas", { method: "POST", body: JSON.stringify(body) });
      await loadData(); setDialog(""); notify(editing ? "Unit updated." : "Villa added.");
    } catch (reason) { notify(reason.message, "error"); }
    finally { setBusy(false); }
  }

  async function deleteVilla(villa) {
    if (!window.confirm(`Delete Villa ${villa.number}? Villas with payment or booking history cannot be deleted.`)) return;
    try { await callApi(`/api/villas/${villa.id}`, { method: "DELETE" }); await loadData(); notify("Villa deleted."); }
    catch (reason) { notify(reason.message, "error"); }
  }

  async function recordPayment(villa) {
    const payment = monthPayment(villa);
    try {
      if (payment) {
        if (!window.confirm(`Undo the ${monthLabel(selectedKey)} payment for Villa ${villa.number}?`)) return;
        await callApi(`/api/payments/${payment.id}`, { method: "DELETE" });
      } else {
        await callApi("/api/payments", { method: "POST", body: JSON.stringify({ villaId: villa.id, billingMonth: selectedKey, amount: villa.monthlyCharge }) });
      }
      await loadData(); notify(payment ? "Payment record removed." : `Payment recorded for Villa ${villa.number}.`);
    } catch (reason) { notify(reason.message, "error"); }
  }

  async function saveRegister(villa) {
    const fields = drafts[villa.id] || {};
    const payload = {
      ...villa, ...fields,
      number: String(fields.number ?? villa.number).trim(),
      ownerName: String(fields.ownerName ?? villa.ownerName ?? "").trim(),
      ownerPhone: String(fields.ownerPhone ?? villa.ownerPhone ?? "").trim(),
      unitType: fields.unitType ?? villa.unitType ?? "",
      monthlyCharge: Number(fields.monthlyCharge ?? villa.monthlyCharge),
      arrearsMonths: Number(fields.arrearsMonths ?? villa.arrearsMonths ?? 0),
      arrearsAmount: Number(fields.arrearsAmount ?? villa.arrearsAmount ?? 0),
      fiscalYearDues: Object.fromEntries(FISCAL_YEARS.map((year) => [year, Number(fields.fiscalYearDues?.[year] ?? villa.fiscalYearDues?.[year] ?? 0)])),
      fiscalYearMonths: Object.fromEntries(FISCAL_YEARS.map((year) => [year, String(fields.fiscalYearMonths?.[year] ?? villa.fiscalYearMonths?.[year] ?? "")])),
    };
    try {
      await callApi(`/api/villas/${villa.id}`, { method: "PUT", body: JSON.stringify(payload) });
      setDrafts((existing) => { const next = { ...existing }; delete next[villa.id]; return next; });
      await loadData(); notify(`${payload.number} saved.`);
    } catch (reason) { notify(reason.message, "error"); }
  }

  async function applyPdfImport() {
    if (!pdfRows?.length || pdfRows.some((row) => row.errors.length)) return;
    if (!window.confirm(`Import ${pdfRows.length} rows from this statement? Matching units will be updated; omitted units and all payment records remain unchanged.`)) return;
    setBusy(true);
    try {
      const importedAt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date());
      const records = pdfRows.map(({ errors: _errors, ...record }) => ({
        ...record, arrearsSource: `PDF import · ${importedAt}`,
      }));
      await callApi("/api/villas/import", { method: "POST", body: JSON.stringify(records) });
      setPdfRows(null); setPdfName(""); await loadData(); notify(`${records.length} statement rows imported.`);
    } catch (reason) { notify(reason.message, "error"); }
    finally { setBusy(false); }
  }

  async function addBooking(event) {
    event.preventDefault();
    try {
      await callApi("/api/bookings", { method: "POST", body: JSON.stringify({
        villaId: form.villaId, bookingDate: form.bookingDate, charge: 1500, status: "CONFIRMED",
      }) });
      await loadData(); setDialog(""); notify("Club House date booked.");
    } catch (reason) { notify(reason.message, "error"); }
  }

  async function cancelBooking(booking) {
    if (!window.confirm(`Cancel the Club House booking for ${booking.bookingDate}?`)) return;
    try {
      await callApi(`/api/bookings/${booking.id}`, { method: "PATCH", body: JSON.stringify({ status: "CANCELLED" }) });
      await loadData(); notify("Booking cancelled.");
    } catch (reason) { notify(reason.message, "error"); }
  }

  React.useEffect(() => {
    const handle = (event) => { setToast(event.detail); window.setTimeout(() => setToast(null), 3400); };
    window.addEventListener("society-toast", handle);
    return () => window.removeEventListener("society-toast", handle);
  }, []);

  if (screen === "login") {
    return <main className="login-page">
      <section className="login-card">
        <div className="brand-lockup"><div className="brand-icon"><Icon name="sunrise" /></div><div><strong>Shubh Savera Society</strong><span>Raipura · Kota</span></div></div>
        <div className="login-kicker">PRIVATE ADMIN PORTAL</div>
        <h1>Welcome back.</h1>
        <p>Sign in to manage villa maintenance, collections, and the society register.</p>
        <form onSubmit={signIn}>
          <label>Administrator email<input type="text" autoComplete="username" value={login.username} onChange={(event) => setLogin({ ...login, username: event.target.value })} required placeholder="admin@shubhsaverakota.com" /></label>
          <label>Password<input type="password" autoComplete="current-password" value={login.password} onChange={(event) => setLogin({ ...login, password: event.target.value })} required placeholder="Your secure password" /></label>
          {error && <div className="form-error">{error}</div>}
          <button className="button primary wide" disabled={busy}>{busy ? "Verifying…" : "Sign in securely"} <Icon name="arrow" /></button>
        </form>
        <div className="login-foot"><span className="secure-dot" /> Administrator access only</div>
      </section>
      {toast && <div className={`toast ${toast.type || ""}`} role="status" aria-live="polite">{toast.message}</div>}
    </main>;
  }

  const paidCount = paid.length;
  const pendingCount = unpaid.length;
  return <div className="app">
    <header className="topbar">
      <a className="brand-lockup" href="#" onClick={(event) => event.preventDefault()}><div className="brand-icon"><Icon name="sunrise" /></div><div><strong>Shubh Savera Society</strong><span>Raipura · Kota</span></div></a>
      <div className="header-tools"><span className="admin-pill"><span />Administrator</span><button className="button outline" onClick={signOut}>Sign out</button></div>
    </header>
    <main className="main">
      <section className="hero">
        <div className="hero-copy"><div className="eyebrow">SOCIETY OVERVIEW · {monthLabel(selectedKey).toUpperCase()}</div><h1>Good morning<span>,</span><br />{admin?.username || "Administrator"}.</h1><p>Your maintenance overview, thoughtfully organized.</p></div>
        <div className="month-control"><div className="month-switch"><button aria-label="Previous month" onClick={() => changeMonth(-1)}>‹</button><strong>{monthLabel(selectedKey)}</strong><button aria-label="Next month" onClick={() => changeMonth(1)}>›</button></div><button className="text-button" onClick={() => setMonth(initialMonth())}>Return to this month</button></div>
        <div className="sun-disc" aria-hidden="true" />
      </section>

      <section className="metrics">
        <article className="metric-card metric-villas"><div className="metric-head"><span>REGISTERED VILLAS</span><span className="metric-icon green"><Icon name="building" /></span></div><strong>{villas.length}</strong><small>Units in the society register</small></article>
        <article className="metric-card emphasis"><div className="metric-head"><span>COLLECTED · {monthLabel(selectedKey).toUpperCase()}</span><span className="metric-icon light"><Icon name="chart" /></span></div><strong>{money(collection)}</strong><small>{paidCount} {paidCount === 1 ? "villa" : "villas"} recorded as paid</small></article>
        <article className="metric-card metric-pending"><div className="metric-head"><span>STILL TO COLLECT</span><span className="metric-icon amber"><Icon name="chart" /></span></div><strong>{money(unpaid.reduce((sum, villa) => sum + Number(villa.monthlyCharge), 0))}</strong><small>{pendingCount} pending for this month</small></article>
        <article className="metric-card metric-arrears"><div className="metric-head"><span>PDF ARREARS</span><span className="metric-icon sand"><Icon name="calendar" /></span></div><strong>{money(arrears)}</strong><small>Imported statement balance · separate</small></article>
      </section>

      <section className="statement-strip"><div><span className="strip-label">STATEMENT DUE MONTHS</span><strong>{villas.reduce((sum, villa) => sum + Number(villa.arrearsMonths || 0), 0)}</strong><span className="strip-note">Total due months from PDF</span></div><div className="fiscal-summary">{fiscalSums.map(([year, count]) => <div key={year}><span>{year}</span><strong>{count}</strong><small>months</small></div>)}</div><div className="strip-info">Historical “Paid” status uses recorded monthly receipts. PDF arrears are a separate snapshot.</div></section>

      <section className="section-heading"><div><div className="eyebrow">COLLECTIONS</div><h2>Maintenance by unit</h2><p>{monthLabel(selectedKey)} · {visible.length} of {villas.length} villas</p></div><div className="heading-actions"><label className="search-field"><Icon name="search" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search villa or owner" /></label><button className="button primary" onClick={() => openVilla()}><span>＋</span> Add villa</button></div></section>
      <div className="filter-tabs">{[["all", "All villas"], ["pending", "Pending"], ["paid", "Paid"]].map(([value, label]) => <button key={value} className={filter === value ? "selected" : ""} onClick={() => setFilter(value)}>{label}<span>{value === "all" ? villas.length : value === "paid" ? paidCount : pendingCount}</span></button>)}</div>
      <section className="table-card"><div className="table-scroll"><table className="unit-table"><thead><tr><th>VILLA OWNER</th><th>MONTHLY CONTRIBUTION</th><th>{monthLabel(selectedKey).toUpperCase()}</th><th>PDF ARREARS</th><th>STATUS</th><th /></tr></thead><tbody>
        {visible.map((villa) => {
          const payment = monthPayment(villa); const status = getStatus(villa);
          return <tr key={villa.id}><td><div className="owner-cell"><div className="unit-avatar">{villa.unitType || "V"}</div><div><strong>Villa {villa.number}</strong><small>{villa.ownerName || "Villa owner"}{villa.ownerPhone ? ` · ${villa.ownerPhone}` : ""}</small></div></div></td><td><strong>{money(villa.monthlyCharge)}</strong><small>Monthly maintenance</small></td><td><strong>{money(payment?.amount || villa.monthlyCharge)}</strong><small>{payment ? `Received ${new Date(payment.paidAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : status === "upcoming" ? "Future month" : `${monthLabel(selectedKey)} charge`}</small></td><td><strong>{money(villa.arrearsAmount)}</strong><small>{villa.arrearsMonths || 0} months in statement</small></td><td><span className={`status ${status}`}>{status === "paid" ? "Paid" : status === "upcoming" ? "Not due" : "Pending"}</span></td><td><div className="row-actions"><button className={payment ? "button mini outline" : "button mini primary"} onClick={() => recordPayment(villa)}>{payment ? "Undo" : status === "upcoming" ? "Record" : "Mark paid"}</button><button className="icon-action" aria-label={`Edit Villa ${villa.number}`} onClick={() => openVilla(villa)}>•••</button></div></td></tr>;
        })}
        {!visible.length && <tr><td className="empty-row" colSpan="6">{villas.length ? "No villas match your search." : "No villas yet — import your statement or add a villa to get started."}</td></tr>}
      </tbody></table></div></section>

      <section className="club-card"><div className="club-intro"><div className="metric-icon green"><Icon name="home" /></div><div><div className="eyebrow">SOCIETY AMENITY</div><h2>Club House</h2><p>Upcoming reservations · ₹1,500 per day</p></div></div><button className="button outline" onClick={() => { setForm({ villaId: villas[0]?.id || "", bookingDate: new Date().toISOString().slice(0, 10) }); setDialog("booking"); }}>＋ Reserve a date</button><div className="booking-list">{bookings.filter((booking) => booking.status !== "CANCELLED").sort((a, b) => a.bookingDate.localeCompare(b.bookingDate)).map((booking) => <div className="booking-item" key={booking.id}><span className="date-badge">{new Date(`${booking.bookingDate}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</span><div><strong>Villa {villas.find((villa) => villa.id === booking.villaId)?.number || "—"}</strong><small>{booking.status}</small></div><button className="text-button danger" onClick={() => cancelBooking(booking)}>Cancel</button></div>)}{!bookings.length && <span className="muted">No upcoming Club House reservations.</span>}</div></section>

      <section className="register-panel"><div><div className="eyebrow">PDF-BASED RECORDS</div><h2>Villa maintenance register</h2><p>Search, review, and edit owner, contact, contribution, and arrears details.</p></div><button className="button primary" onClick={() => setDialog("register")}>Open register <Icon name="arrow" /></button></section>
      <footer>Shubh Savera Society Raipura Kota <span>·</span> Secure administrator portal</footer>
    </main>

    {dialog === "villa" && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setDialog("")}><form className="modal" onSubmit={saveVilla}><div className="modal-head"><div><div className="eyebrow">UNIT DETAILS</div><h2>{editing ? "Edit villa" : "Add a villa"}</h2></div><button type="button" className="icon-action" onClick={() => setDialog("")}><Icon name="close" /></button></div><label>Villa number<input required maxLength="24" value={form.number} onChange={(event) => setForm({ ...form, number: event.target.value })} placeholder="A-001" /></label><label>Villa owner name<input required maxLength="120" value={form.ownerName} onChange={(event) => setForm({ ...form, ownerName: event.target.value })} placeholder="Owner name from register" /></label><label>Monthly maintenance (₹)<input type="number" min="1" step="1" required value={form.monthlyCharge} onChange={(event) => setForm({ ...form, monthlyCharge: event.target.value })} /></label><div className="form-error">{error}</div><div className="modal-actions">{editing && <button className="button danger-outline" type="button" onClick={() => deleteVilla(editing)}>Delete villa</button>}<span /><button className="button outline" type="button" onClick={() => setDialog("")}>Cancel</button><button className="button primary" disabled={busy}>{busy ? "Saving…" : "Save villa"}</button></div></form></div>}

    {dialog === "booking" && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setDialog("")}><form className="modal" onSubmit={addBooking}><div className="modal-head"><div><div className="eyebrow">SOCIETY AMENITY</div><h2>Reserve Club House</h2></div><button type="button" className="icon-action" onClick={() => setDialog("")}><Icon name="close" /></button></div><label>Villa<select required value={form.villaId} onChange={(event) => setForm({ ...form, villaId: event.target.value })}>{villas.map((villa) => <option key={villa.id} value={villa.id}>Villa {villa.number} · {villa.ownerName}</option>)}</select></label><label>Booking date<input required type="date" min={new Date().toISOString().slice(0, 10)} value={form.bookingDate} onChange={(event) => setForm({ ...form, bookingDate: event.target.value })} /></label><div className="modal-actions"><span /><button type="button" className="button outline" onClick={() => setDialog("")}>Cancel</button><button className="button primary">Book for ₹1,500</button></div></form></div>}

    {dialog === "register" && <div className="modal-backdrop register-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setDialog("")}><section className="modal register-modal"><div className="modal-head"><div><div className="eyebrow">PDF-BASED RECORDS</div><h2>Villa owner register</h2><p>PDFs are parsed in this browser. The file itself is never uploaded.</p></div><button type="button" className="icon-action" onClick={() => { setDialog(""); setPdfRows(null); }}><Icon name="close" /></button></div><div className="register-toolbar"><label className="search-field"><Icon name="search" /><input value={registerQuery} onChange={(event) => setRegisterQuery(event.target.value)} placeholder="Search unit, owner, or mobile" /></label><label className={`button outline upload-button ${pdfLoading ? "is-loading" : ""}`}><Icon name="upload" /> {pdfLoading ? "Reading & checking PDF…" : "Import updated PDF"}<input type="file" accept=".pdf,application/pdf" hidden disabled={pdfLoading} onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; setPdfRows(null); setPdfLoading(true); setPdfName(file.name); try { setPdfRows(await parsePdf(file)); } catch (reason) { notify(reason.message, "error"); } finally { setPdfLoading(false); event.target.value = ""; } }} /></label></div><p className="register-note">Month labels in the PDF describe dues, not payment receipts. Import updates unit records only; payment history is unchanged.</p>
      {pdfRows && <div className="pdf-preview"><div><strong>{pdfRows.length} rows from {pdfName}</strong><span className={pdfRows.some((row) => row.errors.length) ? "preview-warning" : "preview-success"}>{pdfRows.filter((row) => !row.errors.length).length} valid · {pdfRows.filter((row) => row.errors.length).length} need attention</span></div><button className="button primary" disabled={busy || pdfRows.some((row) => row.errors.length)} onClick={applyPdfImport}>{busy ? "Importing…" : "Confirm PDF import"}</button><div className="preview-table"><table><thead><tr><th>Unit</th><th>Villa owner</th><th>Type</th><th>Monthly</th><th>Due months</th><th>Arrears</th><th>Validation</th></tr></thead><tbody>{pdfRows.slice(0, 25).map((row, i) => <tr key={`${row.number}-${i}`}><td>{row.number}</td><td>{row.ownerName}</td><td>{row.unitType}</td><td>{money(row.monthlyCharge)}</td><td>{row.arrearsMonths}</td><td>{money(row.arrearsAmount)}</td><td className={row.errors.length ? "bad" : ""}>{row.errors.join(", ") || "Ready"}</td></tr>)}</tbody></table>{pdfRows.length > 25 && <small>Showing the first 25 rows; all parsed rows will be included in the confirmed import.</small>}</div></div>}
      <div className="register-totals">{villas.length} units · {money(villas.reduce((sum, villa) => sum + Number(villa.monthlyCharge), 0))} monthly total · {money(arrears)} PDF arrears</div>
      <div className="register-table-wrap"><table className="register-table"><thead><tr><th>Villa</th><th>Villa owner</th><th>Mobile</th><th>Type</th><th>Monthly ₹</th>{FISCAL_YEARS.map((year) => <th key={year}>{year} due / months</th>)}<th>Due months</th><th>Arrears ₹</th><th>Source</th><th>Action</th></tr></thead><tbody>{sortedVillas.filter((villa) => [villa.number, villa.ownerName, villa.ownerPhone].some((value) => String(value || "").toLowerCase().includes(registerQuery.toLowerCase()))).map((villa) => { const d = drafts[villa.id] || {}; return <tr key={villa.id}><td><input aria-label="Villa number" value={d.number ?? villa.number} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, number: event.target.value } })} /></td><td><input aria-label="Villa owner" value={d.ownerName ?? villa.ownerName ?? ""} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, ownerName: event.target.value } })} /></td><td><input aria-label="Owner mobile" value={d.ownerPhone ?? villa.ownerPhone ?? ""} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, ownerPhone: event.target.value } })} /></td><td><select value={d.unitType ?? villa.unitType ?? ""} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, unitType: event.target.value } })}><option value="">—</option><option>V</option><option>P</option></select></td><td><input type="number" min="1" value={d.monthlyCharge ?? villa.monthlyCharge} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, monthlyCharge: event.target.value } })} /></td>{FISCAL_YEARS.map((year) => <td key={year}><div className="fiscal-fields"><input aria-label={`${year} due count`} type="number" min="0" value={d.fiscalYearDues?.[year] ?? villa.fiscalYearDues?.[year] ?? 0} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, fiscalYearDues: { ...(d.fiscalYearDues || {}), [year]: event.target.value } } })} /><input aria-label={`${year} due month labels`} placeholder="Months" value={d.fiscalYearMonths?.[year] ?? villa.fiscalYearMonths?.[year] ?? ""} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, fiscalYearMonths: { ...(d.fiscalYearMonths || {}), [year]: event.target.value } } })} /></div></td>)}<td><input type="number" min="0" value={d.arrearsMonths ?? villa.arrearsMonths ?? 0} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, arrearsMonths: event.target.value } })} /></td><td><input type="number" min="0" value={d.arrearsAmount ?? villa.arrearsAmount ?? 0} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, arrearsAmount: event.target.value } })} /></td><td>{villa.arrearsSource || "—"}</td><td><button className="button mini primary" onClick={() => saveRegister(villa)}>Save</button></td></tr>; })}</tbody></table></div>
    </section></div>}
    {toast && <div className={`toast ${toast.type || ""}`}>{toast.message}</div>}
  </div>;
}

createRoot(document.getElementById("root")).render(<App />);
