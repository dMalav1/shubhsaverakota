import React, { useCallback, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { parseFiscalPages } from "./pdfImport.js";
import "./styles.css";

const API_URL = import.meta.env.VITE_API_URL || "";
const FISCAL_YEARS = ["FY24-25", "FY25-26", "FY26-27"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
let notificationId = 0;

const HINDI = {
  "PRIVATE ADMIN PORTAL": "निजी व्यवस्थापक पोर्टल",
  "Welcome back.": "वापस स्वागत है।",
  "Sign in to manage villa maintenance, collections, and the society register.": "विला रखरखाव, भुगतान और सोसायटी रजिस्टर देखने के लिए साइन इन करें।",
  "Administrator email": "व्यवस्थापक ईमेल",
  Password: "पासवर्ड",
  "Your secure password": "अपना सुरक्षित पासवर्ड",
  "Verifying…": "जाँच हो रही है…",
  "Sign in securely": "सुरक्षित रूप से साइन इन करें",
  "Administrator access only": "केवल व्यवस्थापक के लिए",
  Administrator: "व्यवस्थापक",
  "Sign out": "साइन आउट",
  "SOCIETY OVERVIEW": "सोसायटी विवरण",
  "Good morning": "सुप्रभात",
  "Your maintenance overview, thoughtfully organized.": "रखरखाव और भुगतान का पूरा विवरण।",
  "Previous month": "पिछला महीना",
  "Next month": "अगला महीना",
  "Return to this month": "वर्तमान महीने पर जाएँ",
  "REGISTERED VILLAS": "पंजीकृत विला",
  "Units in the society register": "सोसायटी रजिस्टर में इकाइयाँ",
  "COLLECTED": "जमा राशि",
  "villa recorded as paid": "विला का भुगतान दर्ज",
  "villas recorded as paid": "विलाओं का भुगतान दर्ज",
  "STILL TO COLLECT": "अभी वसूली बाकी",
  "pending for this month": "इस महीने का बकाया",
  "PDF ARREARS": "पीडीएफ बकाया",
  "Imported statement balance · separate": "आयातित विवरण की शेष राशि · अलग",
  "STATEMENT DUE MONTHS": "विवरण के बकाया महीने",
  "Total due months from PDF": "पीडीएफ़ से कुल बकाया महीने",
  "months": "महीने",
  "Historical “Paid” status uses recorded monthly receipts. PDF arrears are a separate snapshot.": "“भुगतान” स्थिति दर्ज मासिक रसीदों पर आधारित है। पीडीएफ़ का बकाया अलग विवरण है।",
  COLLECTIONS: "भुगतान संग्रह",
  "Maintenance by unit": "इकाई अनुसार रखरखाव",
  "Search villa or owner": "विला या मालिक खोजें",
  "Add villa": "विला जोड़ें",
  "All villas": "सभी विला",
  Pending: "बाकी",
  Paid: "भुगतान हुआ",
  "VILLA OWNER": "विला मालिक",
  "MONTHLY CONTRIBUTION": "मासिक योगदान",
  STATUS: "स्थिति",
  "Villa owner": "विला मालिक",
  "Monthly maintenance": "मासिक रखरखाव",
  "Future month": "आगामी महीना",
  "Not due": "अभी देय नहीं",
  Undo: "वापस लें",
  Record: "दर्ज करें",
  "Mark paid": "भुगतान दर्ज करें",
  "No villas match your search.": "आपकी खोज से कोई विला नहीं मिला।",
  "No villas yet — import your statement or add a villa to get started.": "अभी कोई विला नहीं है — विवरण आयात करें या नया विला जोड़ें।",
  "SOCIETY AMENITY": "सोसायटी सुविधा",
  "Upcoming reservations · ₹1,600 per day": "आगामी बुकिंग · ₹1,600 प्रतिदिन",
  "Reserve a date": "तारीख बुक करें",
  Cancel: "रद्द करें",
  "No upcoming Club House reservations.": "क्लब हाउस की कोई आगामी बुकिंग नहीं।",
  "PDF-BASED RECORDS": "पीडीएफ़ आधारित रिकॉर्ड",
  "Villa maintenance register": "विला रखरखाव रजिस्टर",
  "Search, review, and edit owner, contact, contribution, and arrears details.": "मालिक, संपर्क, योगदान और बकाया खोजें, देखें और संपादित करें।",
  "Open register": "रजिस्टर खोलें",
  "Secure administrator portal": "सुरक्षित व्यवस्थापक पोर्टल",
  "UNIT DETAILS": "इकाई विवरण",
  "Edit villa": "विला संपादित करें",
  "Add a villa": "विला जोड़ें",
  "Villa number": "विला नंबर",
  "Villa owner name": "विला मालिक का नाम",
  "Monthly maintenance (₹)": "मासिक रखरखाव (₹)",
  "Delete villa": "विला हटाएँ",
  "Save villa": "विला सहेजें",
  "Reserve Club House": "क्लब हाउस बुक करें",
  Villa: "विला",
  "Booking date": "बुकिंग की तारीख",
  "Book for ₹1,600": "₹1,600 में बुक करें",
  "Villa owner register": "विला मालिक रजिस्टर",
  "PDFs are parsed in this browser. The file itself is never uploaded.": "पीडीएफ़ इसी ब्राउज़र में पढ़ी जाती है। फ़ाइल अपलोड नहीं होती।",
  "Search unit, owner, or mobile": "इकाई, मालिक या मोबाइल खोजें",
  "Reading & checking PDF…": "पीडीएफ़ पढ़ और जाँच रहे हैं…",
  "Import updated PDF": "नई पीडीएफ़ आयात करें",
  "Month labels in the PDF describe dues, not payment receipts. Import updates unit records only; payment history is unchanged.": "पीडीएफ़ के महीने बकाया दर्शाते हैं, रसीदें नहीं। आयात इकाई विवरण अपडेट करता है; भुगतान इतिहास नहीं बदलता।",
  "Confirm PDF import": "पीडीएफ़ आयात की पुष्टि करें",
  "need attention": "जाँच आवश्यक",
  Ready: "तैयार",
  "Showing the first 25 rows; all parsed rows will be included in the confirmed import.": "पहली 25 पंक्तियाँ दिखाई गई हैं; पुष्टि पर सभी पंक्तियाँ आयात होंगी।",
  "monthly total": "मासिक कुल",
  "due / months": "बकाया / महीने",
  units: "इकाइयाँ",
  "Monthly ₹": "मासिक ₹",
  "Arrears ₹": "बकाया ₹",
  "Owner mobile": "मालिक का मोबाइल",
  Months: "महीने",
  villas: "विला",
  Received: "प्राप्त",
  charge: "शुल्क",
  "months in statement": "विवरण में महीने",
  Mobile: "मोबाइल",
  Type: "प्रकार",
  Source: "स्रोत",
  Action: "कार्य",
  Save: "सहेजें",
  "Dismiss notification": "सूचना बंद करें",
  Success: "सफल",
  "Action couldn't complete": "कार्य पूरा नहीं हो सका",
  "Language": "भाषा",
  "Theme": "थीम",
  English: "अंग्रेज़ी",
  Hindi: "हिन्दी",
  Light: "लाइट",
  Dark: "डार्क",
  "Owner name from register": "रजिस्टर में दिया मालिक का नाम",
  "Saving…": "सहेजा जा रहा है…",
  "Booked": "बुक किया गया",
  "CONFIRM ACTION": "कार्य की पुष्टि करें",
  "Keep it": "नहीं, रहने दें",
  "Yes, continue": "हाँ, जारी रखें",
  "Delete Villa": "विला हटाएँ",
  "Villas with payment or booking history cannot be deleted.": "भुगतान या बुकिंग इतिहास वाले विला हटाए नहीं जा सकते।",
  "Undo payment": "भुगतान वापस लें",
  "Undo the": "यह भुगतान वापस लें:",
  "payment for Villa": "विला के लिए भुगतान",
  "Import statement": "विवरण आयात करें",
  "Import {count} statement rows? Matching units will be updated; omitted units and all payment records remain unchanged.": "{count} विवरण पंक्तियाँ आयात करें? मिलती इकाइयाँ अपडेट होंगी; छोड़ी गई इकाइयाँ और भुगतान रिकॉर्ड अपरिवर्तित रहेंगे।",
  Close: "बंद करें",
  "Importing…": "आयात हो रहा है…",
  "Attach payment proof": "भुगतान प्रमाण संलग्न करें",
  "Choose screenshot": "स्क्रीनशॉट चुनें",
  "Screenshot is required": "स्क्रीनशॉट अनिवार्य है",
  "JPG, PNG, or PDF up to 5 MB; PDFs may have up to 10 pages.": "JPG, PNG या PDF, अधिकतम 5 MB; PDF में अधिकतम 10 पृष्ठ।",
  "Record payment": "भुगतान दर्ज करें",
  "PAYMENT EVIDENCE": "भुगतान प्रमाण",
  "Payment proof must be a JPG, PNG, or PDF no larger than 5 MB.": "भुगतान प्रमाण JPG, PNG या PDF होना चाहिए और 5 MB से बड़ा नहीं होना चाहिए।",
  "Choose file": "फ़ाइल चुनें",
  "No file selected": "कोई फ़ाइल नहीं चुनी",
  "Payment recorded.": "भुगतान दर्ज हुआ।",
  "Payment recorded, but receipt download failed:": "भुगतान दर्ज हो गया, लेकिन रसीद डाउनलोड नहीं हुई:",
  "Downloading receipt…": "रसीद डाउनलोड हो रही है…",
  "Receipt download": "रसीद डाउनलोड",
  "payment screenshot": "भुगतान स्क्रीनशॉट",
  "Receipt is ready to view.": "रसीद देखने के लिए तैयार है।",
  "View receipt": "रसीद देखें",
  "PAYMENT RECEIPT": "भुगतान रसीद",
  "BOOKING PAYMENT": "बुकिंग भुगतान",
  "₹1,600 · payment proof required": "₹1,600 · भुगतान प्रमाण आवश्यक",
  "Cancel booking": "बुकिंग रद्द करें",
  "Cancel this Club House booking? Its record will be kept, but it will no longer appear in this list.": "क्या यह क्लब हाउस बुकिंग रद्द करें? रिकॉर्ड रखा जाएगा, लेकिन सूची में नहीं दिखेगा।",
  "Club House booking cancelled.": "क्लब हाउस बुकिंग रद्द हुई।",
  Cancelled: "रद्द",
  "Payment proof": "भुगतान प्रमाण",
  "Club House booking recorded.": "क्लब हाउस बुकिंग दर्ज हुई।",
  "Developed by Dhiren Malav": "विकसित: धीरेन मालव",
  valid: "सही",
  "rows from": "पंक्तियाँ —",
  "Villa added.": "विला जोड़ा गया।",
  "Unit updated.": "इकाई अपडेट हुई।",
  "Villa deleted.": "विला हटाया गया।",
  "Payment record removed.": "भुगतान रिकॉर्ड हटाया गया।",
  "Club House date booked.": "क्लब हाउस की तारीख बुक हुई।",
  Unit: "इकाई",
  Monthly: "मासिक",
  "Due months": "बकाया महीने",
  Arrears: "बकाया",
  Validation: "जाँच",
};

function translate(value, language) {
  return language === "hi" ? (HINDI[value] || value) : value;
}

function Preferences({ language, setLanguage, theme, setTheme }) {
  return <div className="preferences">
    <label><span>{translate("Language", language)}</span><select aria-label={translate("Language", language)} value={language} onChange={(event) => setLanguage(event.target.value)}><option value="en">English</option><option value="hi">हिन्दी</option></select></label>
    <label><span>{translate("Theme", language)}</span><select aria-label={translate("Theme", language)} value={theme} onChange={(event) => setTheme(event.target.value)}><option value="light">{translate("Light", language)}</option><option value="dark">{translate("Dark", language)}</option></select></label>
  </div>;
}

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
  window.dispatchEvent(new CustomEvent("society-toast", { detail: { id: ++notificationId, message, type } }));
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
        ...(options.body && !(options.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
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

async function uploadPayment(formData, auth) {
  let response;
  try {
    response = await fetch(`${API_URL}/api/payments`, {
      method: "POST",
      headers: { Authorization: auth },
      body: formData,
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
  return response.json();
}

async function fetchPdf(path, auth) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: auth },
  });
  if (!response.ok) {
    const text = await response.text();
    let body;
    try { body = JSON.parse(text); } catch { body = null; }
    throw new Error(getErrorMessage(body, response.status));
  }
  return response.blob();
}

function isValidProofFile(file) {
  if (!file) return false;
  if (!["image/png", "image/jpeg", "application/pdf"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    notify("Payment proof must be a JPG, PNG, or PDF no larger than 5 MB.", "error");
    return false;
  }
  return true;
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

function Notification({ toast, onDismiss, language }) {
  if (!toast) return null;
  const isError = toast.type === "error";
  return <aside
    key={toast.id}
    className={`notification ${isError ? "error" : "success"}`}
    role={isError ? "alert" : "status"}
    aria-live={isError ? "assertive" : "polite"}
  >
    <span className="notification-icon" aria-hidden="true">{isError ? "!" : "✓"}</span>
    <div className="notification-copy">
      <strong>{translate(isError ? "Action couldn't complete" : "Success", language)}</strong>
      <span>{translate(toast.message, language)}</span>
    </div>
    <button className="notification-close" type="button" aria-label={translate("Dismiss notification", language)} onClick={onDismiss}>
      <Icon name="close" />
    </button>
  </aside>;
}

function ReceiptPdfPage({ document, pageNumber, onError }) {
  const canvasRef = React.useRef(null);

  React.useEffect(() => {
    let disposed = false;
    let renderTask;
    (async () => {
      try {
        const page = await document.getPage(pageNumber);
        if (disposed) return;
        const canvas = canvasRef.current;
        const context = canvas.getContext("2d");
        const baseViewport = page.getViewport({ scale: 1 });
        const ratio = window.devicePixelRatio || 1;
        const scale = Math.min(1.5, (canvas.parentElement.clientWidth - 24) / baseViewport.width);
        const viewport = page.getViewport({ scale: Math.max(scale, 0.1) });
        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        renderTask = page.render({
          canvasContext: context,
          viewport,
          transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0],
        });
        await renderTask.promise;
      } catch (reason) {
        if (!disposed && reason.name !== "RenderingCancelledException") onError(reason);
      }
    })();
    return () => {
      disposed = true;
      renderTask?.cancel();
    };
  }, [document, pageNumber, onError]);

  return <canvas ref={canvasRef} className="receipt-page" />;
}

function ReceiptPdfPreview({ file }) {
  const [document, setDocument] = React.useState(null);
  const [error, setError] = React.useState("");
  const onPageError = React.useCallback((reason) => setError(reason.message || "Unable to render this receipt."), []);

  React.useEffect(() => {
    let disposed = false;
    let loadedDocument;
    setDocument(null);
    setError("");
    (async () => {
      try {
        const [pdfjs, pdfWorker] = await Promise.all([
          import("pdfjs-dist"),
          import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
        ]);
        if (disposed) return;
        pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker.default;
        const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() });
        loadedDocument = await loadingTask.promise;
        if (disposed) {
          await loadedDocument.destroy();
          return;
        }
        setDocument(loadedDocument);
      } catch (reason) {
        if (!disposed) setError(reason.message || "Unable to open this receipt.");
      }
    })();
    return () => {
      disposed = true;
      loadedDocument?.destroy();
    };
  }, [file]);

  if (error) return <div className="receipt-preview-error">{error}</div>;
  if (!document) return <div className="receipt-preview-loading">Preparing receipt…</div>;
  return <div className="receipt-pages">{Array.from({ length: document.numPages }, (_, index) =>
    <ReceiptPdfPage key={index + 1} document={document} pageNumber={index + 1} onError={onPageError} />,
  )}</div>;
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
  const [language, setLanguage] = useState(() => localStorage.getItem("society-language") || "en");
  const [theme, setTheme] = useState(() => localStorage.getItem("society-theme") || "light");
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
  const [confirmation, setConfirmation] = useState(null);
  const [paymentVilla, setPaymentVilla] = useState(null);
  const [paymentProof, setPaymentProof] = useState(null);
  const [proofPreview, setProofPreview] = useState("");
  const [receiptPreview, setReceiptPreview] = useState(null);
  const t = (value) => translate(value, language);
  const askConfirmation = (title, message, action) => setConfirmation({ title, message, action });

  React.useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = language;
    localStorage.setItem("society-theme", theme);
    localStorage.setItem("society-language", language);
  }, [theme, language]);

  React.useEffect(() => {
    if (!paymentProof) {
      setProofPreview("");
      return undefined;
    }
    const url = URL.createObjectURL(paymentProof);
    setProofPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [paymentProof]);

  React.useEffect(() => {
    if (!receiptPreview) return undefined;
    return () => URL.revokeObjectURL(receiptPreview.url);
  }, [receiptPreview?.url]);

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
    askConfirmation(t("Delete villa"), `${t("Delete Villa")} ${villa.number}? ${t("Villas with payment or booking history cannot be deleted.")}`, async () => {
      try { await callApi(`/api/villas/${villa.id}`, { method: "DELETE" }); await loadData(); notify("Villa deleted."); }
      catch (reason) { notify(reason.message, "error"); }
    });
  }

  async function recordPayment(villa) {
    const payment = monthPayment(villa);
    try {
      if (payment) {
        askConfirmation(t("Undo payment"), `${t("Undo the")} ${monthLabel(selectedKey)} ${t("payment for Villa")} ${villa.number}?`, async () => {
          try {
            await callApi(`/api/payments/${payment.id}`, { method: "DELETE" });
            await loadData();
            notify("Payment record removed.");
          } catch (reason) { notify(reason.message, "error"); }
        });
        return;
      } else {
        setPaymentProof(null);
        setPaymentVilla(villa);
        return;
      }
      await loadData(); notify(`Payment recorded for Villa ${villa.number}.`);
    } catch (reason) { notify(reason.message, "error"); }
  }

  async function submitPayment(event) {
    event.preventDefault();
    if (!paymentVilla || !paymentProof) return;
    setBusy(true);
    const formData = new FormData();
    formData.append("villaId", String(paymentVilla.id));
    formData.append("billingMonth", selectedKey);
    formData.append("amount", String(paymentVilla.monthlyCharge));
    formData.append("proof", paymentProof);
    try {
      const savedPayment = await uploadPayment(formData, auth);
      setPaymentVilla(null);
      setPaymentProof(null);
      notify(`Payment recorded for Villa ${paymentVilla.number}.`);
      try {
        await loadData();
      } catch (reason) {
        notify(`Payment recorded, but the dashboard could not refresh: ${reason.message}`, "error");
      }
      const villaNumber = String(paymentVilla.number).replace(/[^a-zA-Z0-9_-]/g, "-");
      const chargeMonth = monthLabel(savedPayment.billingMonth).replace(/[^a-zA-Z0-9]+/g, "-");
      notify("Receipt is ready to view.");
      await showReceipt(
        `/api/payments/${savedPayment.id}/receipt.pdf`,
        t("PAYMENT RECEIPT"),
        `Villa-${villaNumber}_${chargeMonth}_Maintenance-Receipt.pdf`,
      );
    } catch (reason) {
      notify(reason.message, "error");
    } finally { setBusy(false); }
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
    askConfirmation(t("Import statement"), t("Import {count} statement rows? Matching units will be updated; omitted units and all payment records remain unchanged.").replace("{count}", pdfRows.length), async () => {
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
    });
  }

  async function addBooking(event) {
    event.preventDefault();
    if (!paymentProof) return;
    setBusy(true);
    const formData = new FormData();
    formData.append("villaId", String(form.villaId));
    formData.append("bookingDate", form.bookingDate);
    formData.append("proof", paymentProof);
    try {
      const savedBooking = await request("/api/bookings", auth, { method: "POST", body: formData });
      setDialog(""); setPaymentProof(null);
      notify("Club House date booked.");
      try {
        await loadData();
      } catch (reason) {
        notify(`Club House booking recorded, but the dashboard could not refresh: ${reason.message}`, "error");
      }
      await showReceipt(`/api/bookings/${savedBooking.id}/receipt.pdf`, t("PAYMENT RECEIPT"), `club-house-booking-${savedBooking.id}.pdf`);
    } catch (reason) {
      notify(reason.message, "error");
    } finally { setBusy(false); }
  }

  async function showReceipt(path, title, filename) {
    try {
      const blob = await fetchPdf(path, auth);
      setReceiptPreview({ blob, url: URL.createObjectURL(blob), title });
    } catch (reason) {
      notify(reason.message, "error");
    }
  }

  async function cancelBooking(booking) {
    const villa = villas.find((item) => item.id === booking.villaId);
    askConfirmation(
      t("Cancel booking"),
      `${t("Cancel this Club House booking? Its record will be kept, but it will no longer appear in this list.")} ${t("Villa")} ${villa?.number || "—"} · ${booking.bookingDate}`,
      async () => {
        try {
          await callApi(`/api/bookings/${booking.id}/cancel`, { method: "POST" });
          await loadData();
          notify("Club House booking cancelled.");
        } catch (reason) { notify(reason.message, "error"); }
      },
    );
  }

  React.useEffect(() => () => {
    if (receiptPreview?.url) URL.revokeObjectURL(receiptPreview.url);
  }, [receiptPreview?.url]);

  React.useEffect(() => {
    const handle = (event) => setToast(event.detail);
    window.addEventListener("society-toast", handle);
    return () => window.removeEventListener("society-toast", handle);
  }, []);

  React.useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => {
      setToast((current) => current?.id === toast.id ? null : current);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (screen === "login") {
    return <main className="login-page">
      <section className="login-card">
        <div className="brand-lockup"><div className="brand-icon"><Icon name="sunrise" /></div><div><strong>Shubh Savera Society</strong><span>Raipura · Kota</span></div></div>
        <Preferences language={language} setLanguage={setLanguage} theme={theme} setTheme={setTheme} />
        <div className="login-kicker">{t("PRIVATE ADMIN PORTAL")}</div>
        <h1>{t("Welcome back.")}</h1>
        <p>{t("Sign in to manage villa maintenance, collections, and the society register.")}</p>
        <form onSubmit={signIn}>
          <label>{t("Administrator email")}<input type="text" autoComplete="username" value={login.username} onChange={(event) => setLogin({ ...login, username: event.target.value })} required placeholder="admin@shubhsaverakota.com" /></label>
          <label>{t("Password")}<input type="password" autoComplete="current-password" value={login.password} onChange={(event) => setLogin({ ...login, password: event.target.value })} required placeholder={t("Your secure password")} /></label>
          {error && <div className="form-error">{error}</div>}
          <button className="button primary wide" disabled={busy}>{busy ? t("Verifying…") : t("Sign in securely")} <Icon name="arrow" /></button>
        </form>
        <div className="login-foot"><span className="secure-dot" /> {t("Administrator access only")}</div>
      </section>
      <Notification toast={toast} onDismiss={() => setToast(null)} language={language} />
      <div className="site-watermark" aria-hidden="true">{t("Developed by Dhiren Malav")}</div>
    </main>;
  }

  const paidCount = paid.length;
  const pendingCount = unpaid.length;
  return <div className="app">
    <header className="topbar">
      <a className="brand-lockup" href="#" onClick={(event) => event.preventDefault()}><div className="brand-icon"><Icon name="sunrise" /></div><div><strong>Shubh Savera Society</strong><span>Raipura · Kota</span></div></a>
      <div className="header-tools"><Preferences language={language} setLanguage={setLanguage} theme={theme} setTheme={setTheme} /><span className="admin-pill"><span />{t("Administrator")}</span><button className="button outline" onClick={signOut}>{t("Sign out")}</button></div>
    </header>
    <main className="main">
      <section className="hero">
        <div className="hero-copy"><div className="eyebrow">{t("SOCIETY OVERVIEW")} · {monthLabel(selectedKey).toUpperCase()}</div><h1>{t("Good morning")}<span>,</span><br />{admin?.username || t("Administrator")}.</h1><p>{t("Your maintenance overview, thoughtfully organized.")}</p></div>
        <div className="month-control"><div className="month-switch"><button aria-label={t("Previous month")} onClick={() => changeMonth(-1)}>‹</button><strong>{monthLabel(selectedKey)}</strong><button aria-label={t("Next month")} onClick={() => changeMonth(1)}>›</button></div><button className="text-button" onClick={() => setMonth(initialMonth())}>{t("Return to this month")}</button></div>
        <div className="sun-disc" aria-hidden="true" />
      </section>

      <section className="metrics">
        <article className="metric-card metric-villas"><div className="metric-head"><span>{t("REGISTERED VILLAS")}</span><span className="metric-icon green"><Icon name="building" /></span></div><strong>{villas.length}</strong><small>{t("Units in the society register")}</small></article>
        <article className="metric-card emphasis"><div className="metric-head"><span>{t("COLLECTED")} · {monthLabel(selectedKey).toUpperCase()}</span><span className="metric-icon light"><Icon name="chart" /></span></div><strong>{money(collection)}</strong><small>{paidCount} {t(paidCount === 1 ? "villa recorded as paid" : "villas recorded as paid")}</small></article>
        <article className="metric-card metric-pending"><div className="metric-head"><span>{t("STILL TO COLLECT")}</span><span className="metric-icon amber"><Icon name="chart" /></span></div><strong>{money(unpaid.reduce((sum, villa) => sum + Number(villa.monthlyCharge), 0))}</strong><small>{pendingCount} {t("pending for this month")}</small></article>
        <article className="metric-card metric-arrears"><div className="metric-head"><span>{t("PDF ARREARS")}</span><span className="metric-icon sand"><Icon name="calendar" /></span></div><strong>{money(arrears)}</strong><small>{t("Imported statement balance · separate")}</small></article>
      </section>

      <section className="statement-strip"><div><span className="strip-label">{t("STATEMENT DUE MONTHS")}</span><strong>{villas.reduce((sum, villa) => sum + Number(villa.arrearsMonths || 0), 0)}</strong><span className="strip-note">{t("Total due months from PDF")}</span></div><div className="fiscal-summary">{fiscalSums.map(([year, count]) => <div key={year}><span>{year}</span><strong>{count}</strong><small>{t("months")}</small></div>)}</div><div className="strip-info">{t("Historical “Paid” status uses recorded monthly receipts. PDF arrears are a separate snapshot.")}</div></section>

      <section className="section-heading"><div><div className="eyebrow">{t("COLLECTIONS")}</div><h2>{t("Maintenance by unit")}</h2><p>{monthLabel(selectedKey)} · {visible.length} / {villas.length} {t("villas")}</p></div><div className="heading-actions"><label className="search-field"><Icon name="search" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Search villa or owner")} /></label><button className="button primary" onClick={() => openVilla()}><span>＋</span> {t("Add villa")}</button></div></section>
      <div className="filter-tabs">{[["all", "All villas"], ["pending", "Pending"], ["paid", "Paid"]].map(([value, label]) => <button key={value} className={filter === value ? "selected" : ""} onClick={() => setFilter(value)}>{t(label)}<span>{value === "all" ? villas.length : value === "paid" ? paidCount : pendingCount}</span></button>)}</div>
      <section className="table-card"><div className="table-scroll"><table className="unit-table"><thead><tr><th>{t("VILLA OWNER")}</th><th>{t("MONTHLY CONTRIBUTION")}</th><th>{monthLabel(selectedKey).toUpperCase()}</th><th>{t("PDF ARREARS")}</th><th>{t("STATUS")}</th><th /></tr></thead><tbody>
        {visible.map((villa) => {
          const payment = monthPayment(villa); const status = getStatus(villa);
          const villaNumber = String(villa.number).replace(/[^a-zA-Z0-9_-]/g, "-");
          const chargeMonth = monthLabel(selectedKey).replace(/[^a-zA-Z0-9]+/g, "-");
          const receiptFilename = `Villa-${villaNumber}_${chargeMonth}_Maintenance-Receipt.pdf`;
          return <tr key={villa.id}><td><div className="owner-cell"><div className="unit-avatar">{villa.unitType || "V"}</div><div><strong>{t("Villa")} {villa.number}</strong><small>{villa.ownerName || t("Villa owner")}{villa.ownerPhone ? ` · ${villa.ownerPhone}` : ""}</small></div></div></td><td><strong>{money(villa.monthlyCharge)}</strong><small>{t("Monthly maintenance")}</small></td><td><strong>{money(payment?.amount || villa.monthlyCharge)}</strong><small>{payment ? `${t("Received")} ${new Date(payment.paidAt).toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short" })}` : status === "upcoming" ? t("Future month") : `${monthLabel(selectedKey)} ${t("charge")}`}</small></td><td><strong>{money(villa.arrearsAmount)}</strong><small>{villa.arrearsMonths || 0} {t("months in statement")}</small></td><td><span className={`status ${status}`}>{t(status === "paid" ? "Paid" : status === "upcoming" ? "Not due" : "Pending")}</span></td><td><div className="row-actions">{payment && <button className="text-button" onClick={() => showReceipt(`/api/payments/${payment.id}/receipt.pdf`, t("PAYMENT RECEIPT"), receiptFilename)}>{t("View receipt")}</button>}<button className={payment ? "button mini outline" : "button mini primary"} onClick={() => recordPayment(villa)}>{t(payment ? "Undo" : status === "upcoming" ? "Record" : "Mark paid")}</button><button className="icon-action" aria-label={`${t("Edit villa")} ${villa.number}`} onClick={() => openVilla(villa)}>•••</button></div></td></tr>;
        })}
        {!visible.length && <tr><td className="empty-row" colSpan="6">{t(villas.length ? "No villas match your search." : "No villas yet — import your statement or add a villa to get started.")}</td></tr>}
      </tbody></table></div></section>

      <section className="club-card"><div className="club-intro"><div className="metric-icon green"><Icon name="home" /></div><div><div className="eyebrow">{t("SOCIETY AMENITY")}</div><h2>Club House</h2><p>{t("Upcoming reservations · ₹1,600 per day")}</p></div></div><button className="button outline" onClick={() => { setForm({ villaId: villas[0]?.id || "", bookingDate: new Date().toISOString().slice(0, 10) }); setPaymentProof(null); setDialog("booking"); }}>＋ {t("Reserve a date")}</button><div className="booking-list">{bookings.filter((booking) => !["CANCELLED", "CANCELED"].includes(booking.status)).sort((a, b) => b.bookingDate.localeCompare(a.bookingDate)).map((booking) => {
        const villa = villas.find((item) => item.id === booking.villaId);
        const bookingDate = new Date(`${booking.bookingDate}T00:00:00`).toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN", { day: "2-digit", month: "short", year: "numeric" });
        return <article className="booking-item" key={booking.id}>
          <span className="date-badge">{new Date(`${booking.bookingDate}T00:00:00`).toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN", { day: "2-digit", month: "short" })}</span>
          <div className="booking-description"><strong>{t("Villa")} {villa?.number || "—"} · {bookingDate}</strong><small>{t("Booked")} · {money(booking.charge)}</small></div>
          <div className="booking-actions"><button className="text-button" disabled={!booking.proofAttached} onClick={() => showReceipt(`/api/bookings/${booking.id}/receipt.pdf`, t("PAYMENT RECEIPT"), `club-house-booking-${booking.id}.pdf`)}>{t("View receipt")}</button><button className="text-button danger-text" onClick={() => cancelBooking(booking)}>{t("Cancel booking")}</button></div>
        </article>;
      })}{!bookings.some((booking) => !["CANCELLED", "CANCELED"].includes(booking.status)) && <span className="muted">{t("No upcoming Club House reservations.")}</span>}</div></section>

      <section className="register-panel"><div><div className="eyebrow">{t("PDF-BASED RECORDS")}</div><h2>{t("Villa maintenance register")}</h2><p>{t("Search, review, and edit owner, contact, contribution, and arrears details.")}</p></div><button className="button primary" onClick={() => setDialog("register")}>{t("Open register")} <Icon name="arrow" /></button></section>
      <footer>Shubh Savera Society Raipura Kota <span>·</span> {t("Secure administrator portal")}</footer>
    </main>
    <div className="site-watermark" aria-hidden="true">{t("Developed by Dhiren Malav")}</div>

    {dialog === "villa" && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setDialog("")}><form className="modal" onSubmit={saveVilla}><div className="modal-head"><div><div className="eyebrow">{t("UNIT DETAILS")}</div><h2>{t(editing ? "Edit villa" : "Add a villa")}</h2></div><button type="button" className="icon-action" aria-label={t("Close")} onClick={() => setDialog("")}><Icon name="close" /></button></div><label>{t("Villa number")}<input required maxLength="24" value={form.number} onChange={(event) => setForm({ ...form, number: event.target.value })} placeholder="A-001" /></label><label>{t("Villa owner name")}<input required maxLength="120" value={form.ownerName} onChange={(event) => setForm({ ...form, ownerName: event.target.value })} placeholder={t("Owner name from register")} /></label><label>{t("Monthly maintenance (₹)")}<input type="number" min="1" step="1" required value={form.monthlyCharge} onChange={(event) => setForm({ ...form, monthlyCharge: event.target.value })} /></label><div className="form-error">{error}</div><div className="modal-actions">{editing && <button className="button danger-outline" type="button" onClick={() => deleteVilla(editing)}>{t("Delete villa")}</button>}<span /><button className="button outline" type="button" onClick={() => setDialog("")}>{t("Cancel")}</button><button className="button primary" disabled={busy}>{busy ? t("Saving…") : t("Save villa")}</button></div></form></div>}

    {paymentVilla && <div className="modal-backdrop"><form className="modal payment-modal" onSubmit={submitPayment}><div className="modal-head"><div><div className="eyebrow">{t("PAYMENT EVIDENCE")}</div><h2>{t("Record payment")}</h2><p>{t("Villa")} {paymentVilla.number} · {monthLabel(selectedKey)} · {money(paymentVilla.monthlyCharge)}</p></div><button type="button" className="icon-action" aria-label={t("Close")} onClick={() => { setPaymentVilla(null); setPaymentProof(null); }}><Icon name="close" /></button></div><label>{t("Attach payment proof")}<div className="proof-picker"><span className="button outline"><Icon name="upload" />{t("Choose file")}</span><strong>{paymentProof?.name || t("No file selected")}</strong><input required type="file" accept="image/png,image/jpeg,application/pdf,.jpg,.jpeg,.png,.pdf" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; if (!["image/png", "image/jpeg", "application/pdf"].includes(file.type) || file.size > 5 * 1024 * 1024) { setPaymentProof(null); event.target.value = ""; notify("Payment proof must be a JPG, PNG, or PDF no larger than 5 MB.", "error"); return; } setPaymentProof(file); }} /></div></label><small className="proof-help">{t("JPG, PNG, or PDF up to 5 MB; PDFs may have up to 10 pages.")}</small>{proofPreview && <div className="proof-preview">{paymentProof.type === "application/pdf" ? <span className="pdf-proof-icon">PDF</span> : <img src={proofPreview} alt={t("payment screenshot")} />}<span>{paymentProof.name}</span></div>}<div className="modal-actions"><span /><button type="button" className="button outline" onClick={() => { setPaymentVilla(null); setPaymentProof(null); }}>{t("Cancel")}</button><button className="button primary" disabled={busy || !paymentProof}>{busy ? t("Saving…") : t("Record payment")}</button></div></form></div>}

    {dialog === "booking" && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !busy && (setDialog(""), setPaymentProof(null))}><form className="modal payment-modal" onSubmit={addBooking}><div className="modal-head"><div><div className="eyebrow">{t("BOOKING PAYMENT")}</div><h2>{t("Reserve Club House")}</h2><p>{t("₹1,600 · payment proof required")}</p></div><button type="button" className="icon-action" aria-label={t("Close")} disabled={busy} onClick={() => { setDialog(""); setPaymentProof(null); }}><Icon name="close" /></button></div><label>{t("Villa")}<select required value={form.villaId} onChange={(event) => setForm({ ...form, villaId: event.target.value })}>{villas.map((villa) => <option key={villa.id} value={villa.id}>{t("Villa")} {villa.number} · {villa.ownerName}</option>)}</select></label><label>{t("Booking date")}<input required type="date" min={new Date().toISOString().slice(0, 10)} value={form.bookingDate} onChange={(event) => setForm({ ...form, bookingDate: event.target.value })} /></label><label>{t("Attach payment proof")}<div className="proof-picker"><span className="button outline"><Icon name="upload" />{t("Choose file")}</span><strong>{paymentProof?.name || t("No file selected")}</strong><input required type="file" accept="image/png,image/jpeg,application/pdf,.jpg,.jpeg,.png,.pdf" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; if (isValidProofFile(file)) setPaymentProof(file); else { setPaymentProof(null); event.target.value = ""; } }} /></div></label><small className="proof-help">{t("JPG, PNG, or PDF up to 5 MB; PDFs may have up to 10 pages.")}</small>{proofPreview && <div className="proof-preview">{paymentProof.type === "application/pdf" ? <span className="pdf-proof-icon">PDF</span> : <img src={proofPreview} alt={t("payment screenshot")} />}<span>{paymentProof.name}</span></div>}<div className="modal-actions"><span /><button type="button" className="button outline" disabled={busy} onClick={() => { setDialog(""); setPaymentProof(null); }}>{t("Cancel")}</button><button className="button primary" disabled={busy || !paymentProof}>{busy ? t("Saving…") : t("Book for ₹1,600")}</button></div></form></div>}

    {receiptPreview && <div className="modal-backdrop receipt-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setReceiptPreview(null)}><section className="modal receipt-modal" role="dialog" aria-modal="true" aria-label={receiptPreview.title}><div className="modal-head"><div><div className="eyebrow">{receiptPreview.title}</div><h2>{t("Shubh Savera Society")}</h2></div><button type="button" className="icon-action" aria-label={t("Close")} onClick={() => setReceiptPreview(null)}><Icon name="close" /></button></div><ReceiptPdfPreview file={receiptPreview.blob} /></section></div>}

    {dialog === "register" && <div className="modal-backdrop register-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setDialog("")}><section className="modal register-modal"><div className="modal-head"><div><div className="eyebrow">{t("PDF-BASED RECORDS")}</div><h2>{t("Villa owner register")}</h2><p>{t("PDFs are parsed in this browser. The file itself is never uploaded.")}</p></div><button type="button" className="icon-action" aria-label={t("Close")} onClick={() => { setDialog(""); setPdfRows(null); }}><Icon name="close" /></button></div><div className="register-toolbar"><label className="search-field"><Icon name="search" /><input value={registerQuery} onChange={(event) => setRegisterQuery(event.target.value)} placeholder={t("Search unit, owner, or mobile")} /></label><label className={`button outline upload-button ${pdfLoading ? "is-loading" : ""}`}><Icon name="upload" /> {pdfLoading ? t("Reading & checking PDF…") : t("Import updated PDF")}<input type="file" accept=".pdf,application/pdf" hidden disabled={pdfLoading} onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; setPdfRows(null); setPdfLoading(true); setPdfName(file.name); try { setPdfRows(await parsePdf(file)); } catch (reason) { notify(reason.message, "error"); } finally { setPdfLoading(false); event.target.value = ""; } }} /></label></div><p className="register-note">{t("Month labels in the PDF describe dues, not payment receipts. Import updates unit records only; payment history is unchanged.")}</p>
      {pdfRows && <div className="pdf-preview"><div><strong>{pdfRows.length} {t("rows from")} {pdfName}</strong><span className={pdfRows.some((row) => row.errors.length) ? "preview-warning" : "preview-success"}>{pdfRows.filter((row) => !row.errors.length).length} {t("valid")} · {pdfRows.filter((row) => row.errors.length).length} {t("need attention")}</span></div><button className="button primary" disabled={busy || pdfRows.some((row) => row.errors.length)} onClick={applyPdfImport}>{busy ? t("Importing…") : t("Confirm PDF import")}</button><div className="preview-table"><table><thead><tr><th>{t("Unit")}</th><th>{t("Villa owner")}</th><th>{t("Type")}</th><th>{t("Monthly")}</th><th>{t("Due months")}</th><th>{t("Arrears")}</th><th>{t("Validation")}</th></tr></thead><tbody>{pdfRows.slice(0, 25).map((row, i) => <tr key={`${row.number}-${i}`}><td>{row.number}</td><td>{row.ownerName}</td><td>{row.unitType}</td><td>{money(row.monthlyCharge)}</td><td>{row.arrearsMonths}</td><td>{money(row.arrearsAmount)}</td><td className={row.errors.length ? "bad" : ""}>{row.errors.join(", ") || t("Ready")}</td></tr>)}</tbody></table>{pdfRows.length > 25 && <small>{t("Showing the first 25 rows; all parsed rows will be included in the confirmed import.")}</small>}</div></div>}
      <div className="register-totals">{villas.length} {t("units")} · {money(villas.reduce((sum, villa) => sum + Number(villa.monthlyCharge), 0))} {t("monthly total")} · {money(arrears)} {t("PDF ARREARS")}</div>
      <div className="register-table-wrap"><table className="register-table"><thead><tr><th>{t("Villa")}</th><th>{t("Villa owner")}</th><th>{t("Mobile")}</th><th>{t("Type")}</th><th>{t("Monthly ₹")}</th>{FISCAL_YEARS.map((year) => <th key={year}>{year} {t("due / months")}</th>)}<th>{t("Due months")}</th><th>{t("Arrears ₹")}</th><th>{t("Source")}</th><th>{t("Action")}</th></tr></thead><tbody>{sortedVillas.filter((villa) => [villa.number, villa.ownerName, villa.ownerPhone].some((value) => String(value || "").toLowerCase().includes(registerQuery.toLowerCase()))).map((villa) => { const d = drafts[villa.id] || {}; return <tr key={villa.id}><td><input aria-label={t("Villa number")} value={d.number ?? villa.number} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, number: event.target.value } })} /></td><td><input aria-label={t("Villa owner")} value={d.ownerName ?? villa.ownerName ?? ""} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, ownerName: event.target.value } })} /></td><td><input aria-label={t("Owner mobile")} value={d.ownerPhone ?? villa.ownerPhone ?? ""} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, ownerPhone: event.target.value } })} /></td><td><select aria-label={t("Type")} value={d.unitType ?? villa.unitType ?? ""} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, unitType: event.target.value } })}><option value="">—</option><option>V</option><option>P</option></select></td><td><input type="number" min="1" value={d.monthlyCharge ?? villa.monthlyCharge} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, monthlyCharge: event.target.value } })} /></td>{FISCAL_YEARS.map((year) => <td key={year}><div className="fiscal-fields"><input aria-label={`${year} due count`} type="number" min="0" value={d.fiscalYearDues?.[year] ?? villa.fiscalYearDues?.[year] ?? 0} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, fiscalYearDues: { ...(d.fiscalYearDues || {}), [year]: event.target.value } } })} /><input aria-label={`${year} due month labels`} placeholder={t("Months")} value={d.fiscalYearMonths?.[year] ?? villa.fiscalYearMonths?.[year] ?? ""} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, fiscalYearMonths: { ...(d.fiscalYearMonths || {}), [year]: event.target.value } } })} /></div></td>)}<td><input aria-label={t("Due months")} type="number" min="0" value={d.arrearsMonths ?? villa.arrearsMonths ?? 0} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, arrearsMonths: event.target.value } })} /></td><td><input aria-label={t("Arrears ₹")} type="number" min="0" value={d.arrearsAmount ?? villa.arrearsAmount ?? 0} onChange={(event) => setDrafts({ ...drafts, [villa.id]: { ...d, arrearsAmount: event.target.value } })} /></td><td>{villa.arrearsSource || "—"}</td><td><button className="button mini primary" onClick={() => saveRegister(villa)}>{t("Save")}</button></td></tr>; })}</tbody></table></div>
    </section></div>}
    {confirmation && <div className="modal-backdrop confirmation-backdrop"><section className="modal confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title"><div className="modal-head"><div><div className="eyebrow">{t("CONFIRM ACTION")}</div><h2 id="confirm-title">{confirmation.title}</h2><p>{confirmation.message}</p></div></div><div className="modal-actions"><span /><button className="button outline" onClick={() => setConfirmation(null)}>{t("Keep it")}</button><button className="button danger-outline" onClick={() => { const action = confirmation.action; setConfirmation(null); action(); }}>{t("Yes, continue")}</button></div></section></div>}
    <Notification toast={toast} onDismiss={() => setToast(null)} language={language} />
  </div>;
}

createRoot(document.getElementById("root")).render(<App />);
