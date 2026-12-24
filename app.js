(() => {
  "use strict";

  const config = window.SHUBH_SAVERA_SUPABASE || {};
  const configured = Boolean(config.url && config.anonKey && window.supabase);
  const client = configured
    ? window.supabase.createClient(config.url, config.anonKey)
    : null;
  const LATE_FEE = 100;
  const CLUB_CHARGE = 1500;
  const $ = (selector) => document.querySelector(selector);
  const rows = $("#villaRows");
  const dialog = $("#villaDialog");
  const form = $("#villaForm");
  const clubDialog = $("#clubDialog");
  const clubForm = $("#clubForm");
  const authRedirectUrl = `${location.origin}${location.pathname}`;
  let session = null;
  let profile = null;
  let role = null;
  let sessionActivation = null;
  let state = { villas: [], clubBookings: [], pendingProfiles: [] };
  let selectedMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let activeFilter = "all";
  let editingVillaId = null;
  let signupMode = false;
  let toastTimer;
  let installPrompt = null;

  const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const money = (amount) => new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 0
  }).format(amount);
  const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  const monthTitle = (date) => new Intl.DateTimeFormat("en-IN", {
    month: "long", year: "numeric"
  }).format(date);
  const todayInputValue = () => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  };
  const bookingDateLabel = (dateValue) => {
    const [year, month, day] = dateValue.split("-").map(Number);
    return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" })
      .format(new Date(year, month - 1, day));
  };

  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 3800);
  }

  function showAuthError(message) {
    $("#authError").textContent = message;
  }

  function showOperationError(action, error) {
    console.error(`${action} failed:`, error);
    showToast(`${action} failed: ${error.message || "Please try again."}`);
  }

  function paymentFor(villa) {
    return villa.payments?.[monthKey(selectedMonth)];
  }

  function statusFor(villa) {
    if (paymentFor(villa)) return "paid";
    const selected = monthKey(selectedMonth);
    const current = monthKey(new Date());
    if (selected > current) return "upcoming";
    if (selected < current || new Date().getDate() > 10) return "overdue";
    return "pending";
  }

  function feeFor(villa) {
    return statusFor(villa) === "overdue" ? LATE_FEE : 0;
  }

  function initials(name) {
    return (name || "?").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  }

  async function fetchResult(query) {
    const { data, error } = await query;
    if (error) throw error;
    return data;
  }

  async function refreshData() {
    const profileData = await fetchResult(
      client.from("profiles").select("*").eq("id", session.user.id).single()
    );
    profile = profileData;
    role = profile.is_admin ? "admin" : null;

    if (!profile.approved && !profile.is_admin) {
      state = { villas: [], clubBookings: [], pendingProfiles: [] };
      renderPending();
      return;
    }

    const memberships = await fetchResult(client.from("villa_memberships").select("*"));
    if (!profile.is_admin && !memberships.length) {
      state = { villas: [], clubBookings: [], pendingProfiles: [] };
      renderPending();
      return;
    }
    if (!profile.is_admin) role = memberships[0].role;

    const [villasData, paymentsData, bookingsData, profilesData] = await Promise.all([
      fetchResult(client.from("villas").select("*").order("number")),
      fetchResult(client.from("payments").select("*")),
      fetchResult(client.from("club_bookings").select("*").in("status", ["requested", "confirmed"]).gte("booking_date", todayInputValue()).order("booking_date")),
      fetchResult(client.from("profiles").select("*"))
    ]);

    const profileById = new Map(profilesData.map((item) => [item.id, item]));
    const membersByVilla = new Map();
    memberships.forEach((membership) => {
      if (profileById.get(membership.user_id)?.is_admin) return;
      const members = membersByVilla.get(membership.villa_id) || {};
      members[membership.role] = profileById.get(membership.user_id)?.full_name || membership.role;
      membersByVilla.set(membership.villa_id, members);
    });
    const paymentsByVilla = new Map();
    paymentsData.forEach((payment) => {
      const payments = paymentsByVilla.get(payment.villa_id) || {};
      payments[payment.billing_month] = { amount: payment.amount, paidAt: payment.paid_at, id: payment.id };
      paymentsByVilla.set(payment.villa_id, payments);
    });
    const villas = villasData.map((villa) => {
      const members = membersByVilla.get(villa.id) || {};
      const resident = profile.is_admin
        ? [members.owner && `Owner: ${members.owner}`, members.renter && `Renter: ${members.renter}`].filter(Boolean).join(" · ") ||
          villa.owner_name || "No resident accounts linked"
        : profile.full_name;
      return {
        id: villa.id,
        number: villa.number,
        resident,
        ownerName: villa.owner_name || "",
        ownerPhone: villa.owner_phone || "",
        unitType: villa.unit_type || "",
        charge: villa.monthly_charge,
        pdfArrearsMonths: villa.pdf_arrears_months || 0,
        pdfArrearsAmount: villa.pdf_arrears_amount || 0,
        pdfArrearsSource: villa.pdf_arrears_source || "",
        payments: paymentsByVilla.get(villa.id) || {}
      };
    });
    const villaById = new Map(villas.map((villa) => [villa.id, villa]));
    const clubBookings = bookingsData.map((booking) => ({
      id: booking.id,
      date: booking.booking_date,
      villaId: booking.villa_id,
      villa: villaById.get(booking.villa_id)?.number || "",
      resident: profileById.get(booking.requested_by)?.full_name || "Resident",
      status: booking.status,
      charge: booking.charge
    }));
    const pendingProfiles = profile.is_admin
      ? profilesData.filter((item) => !item.approved && item.id !== session.user.id)
      : [];
    state = { villas, clubBookings, pendingProfiles };
    $("#appShell").hidden = false;
    $("#authScreen").hidden = true;
    $("#accountName").textContent = profile.full_name;
    $("#accountRole").textContent = role === "admin" ? "Administrator" : role === "owner" ? "Villa owner" : "Renter";
    $("#adminPanel").hidden = !profile.is_admin;
    $("#inviteForm").hidden = !profile.is_admin;
    $("#addVillaButton").hidden = !profile.is_admin;
    $("#emptyAddButton").hidden = !profile.is_admin || villas.length > 0;
    $("#collectedFoot").setAttribute("aria-label", "Payments recorded for selected month");
    render();
    if ($("#maintenanceRegisterDialog").open) renderMaintenanceRegister();
  }

  function renderPending() {
    $("#appShell").hidden = true;
    $("#authScreen").hidden = false;
    $("#authForm").hidden = true;
    $("#authTitle").textContent = "Approval pending";
    $("#authDescription").textContent = "Your account request was received.";
    $("#authSwitch").hidden = true;
    $("#setupNote").hidden = true;
    $("#pendingNotice").hidden = false;
    $("#pendingSignOut").hidden = false;
    $("#authSecondary").textContent = "Please contact your society administrator if you need help.";
  }

  function resetAuthScreen() {
    $("#appShell").hidden = true;
    $("#authScreen").hidden = false;
    $("#authForm").hidden = false;
    $("#authTitle").textContent = signupMode ? "Join your society" : "Welcome back";
    $("#authDescription").textContent = signupMode
      ? "Create an account with your email, password, and mobile contact number. An administrator must approve your request."
      : "Administrators sign in with their registered email and password. Email address is the username.";
    $("#authSwitch").hidden = false;
    $("#pendingNotice").hidden = true;
    $("#pendingSignOut").hidden = true;
    $("#authNameField").hidden = !signupMode;
    $("#authRoleField").hidden = !signupMode;
    $("#authVillaField").hidden = !signupMode;
    $("#authPhoneField").hidden = !signupMode;
    $("#authName").required = signupMode;
    $("#authVilla").required = signupMode;
    $("#authPhone").required = signupMode;
    $("#authPassword").required = true;
    $("#authPassword").autocomplete = signupMode ? "new-password" : "current-password";
    $("#authSubmit").textContent = signupMode ? "Create account" : "Sign in";
    $("#forgotPasswordButton").hidden = signupMode;
    $("#showLoginButton").classList.toggle("active", !signupMode);
    $("#showSignupButton").classList.toggle("active", signupMode);
    $("#setupNote").hidden = configured;
    $("#authSubmit").disabled = !configured;
    showAuthError("");
  }

  async function activateSession(nextSession) {
    if (nextSession && session?.access_token === nextSession.access_token && profile) return;
    if (nextSession && sessionActivation?.accessToken === nextSession.access_token) {
      return sessionActivation.promise;
    }
    session = nextSession;
    if (!session) {
      profile = null;
      role = null;
      state = { villas: [], clubBookings: [], pendingProfiles: [] };
      resetAuthScreen();
      return;
    }
    const activation = { accessToken: session.access_token, promise: null };
    activation.promise = (async () => {
      try {
        await refreshData();
      } catch (error) {
        const missingProfiles = error.code === "PGRST205" || error.code === "PGRST116" ||
          /public\.profiles.*(schema cache|0 rows)|could not find the table.*profiles/i.test(error.message || "");
        await client.auth.signOut();
        if (missingProfiles) {
          showAuthError("Society database setup is incomplete. In Supabase SQL Editor, run the latest supabase/schema.sql, then sign in again.");
        } else {
          showOperationError("Loading society account", error);
        }
      }
    })();
    sessionActivation = activation;
    try {
      await activation.promise;
    } finally {
      if (sessionActivation === activation) sessionActivation = null;
    }
  }

  function renderClubBookings() {
    const upcoming = state.clubBookings.filter((booking) => booking.date >= todayInputValue());
    const list = $("#bookingList");
    if (!upcoming.length) {
      list.innerHTML = `<div class="club-empty">No upcoming bookings</div>`;
      return;
    }
    list.innerHTML = upcoming.map((booking) => {
      const statusText = booking.status === "requested" ? "Awaiting admin confirmation" : "Confirmed";
      const controls = role === "admin"
        ? `${booking.status === "requested" ? `<button type="button" data-confirm-club="${esc(booking.id)}">Confirm</button>` : ""}<button type="button" data-cancel-club="${esc(booking.id)}">Cancel booking</button>`
        : "";
      return `<div class="booking-chip">
        <strong>${esc(bookingDateLabel(booking.date))} · ${esc(statusText)}</strong>
        <span>Villa ${esc(booking.villa)} · ${esc(booking.resident)}</span>
        ${controls}
      </div>`;
    }).join("");
  }

  function renderPendingAccounts() {
    const list = $("#pendingList");
    if (!state.pendingProfiles.length) {
      list.innerHTML = `<div class="club-empty">No accounts are waiting for approval.</div>`;
      return;
    }
    list.innerHTML = state.pendingProfiles.map((resident) => {
      const requestedRole = ["owner", "renter"].includes(resident.requested_role) ? resident.requested_role : "owner";
      const options = state.villas.map((villa) =>
        `<option value="${esc(villa.id)}" ${villa.number.toLowerCase() === (resident.requested_villa_number || "").toLowerCase() ? "selected" : ""}>${esc(villa.number)}</option>`
      ).join("");
      return `<div class="pending-row" data-pending-user="${esc(resident.id)}">
        <div class="pending-person"><strong>${esc(resident.full_name)}</strong><span>${esc(resident.phone || "No phone")} · ${esc(resident.contact_email || "No email")} · Requested ${esc(resident.requested_role)} · Villa ${esc(resident.requested_villa_number || "not specified")}</span></div>
        <div class="pending-controls">
          <select aria-label="Assign villa">${options}</select>
          <select aria-label="Assign account role"><option value="owner" ${requestedRole === "owner" ? "selected" : ""}>Owner</option><option value="renter" ${requestedRole === "renter" ? "selected" : ""}>Renter</option></select>
        </div>
        <button class="primary-button action-button" type="button" data-approve-user="${esc(resident.id)}" ${state.villas.length ? "" : "disabled"}>Approve</button>
      </div>`;
    }).join("");
  }

  function renderMaintenanceRegister() {
    if (!profile?.is_admin) return;
    const query = $("#registerSearch").value.trim().toLowerCase();
    const villas = state.villas.filter((villa) =>
      [villa.number, villa.ownerName, villa.ownerPhone].some((value) => String(value || "").toLowerCase().includes(query))
    ).sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true, sensitivity: "base" }));
    $("#maintenanceRegisterRows").innerHTML = villas.map((villa) => `<tr data-register-row="${esc(villa.id)}">
      <td><input class="register-unit" data-register-field="number" maxlength="24" aria-label="Unit number" value="${esc(villa.number)}"></td>
      <td><input class="register-owner" data-register-field="owner_name" maxlength="120" aria-label="Owner name for ${esc(villa.number)}" value="${esc(villa.ownerName)}"></td>
      <td><input class="register-phone" data-register-field="owner_phone" maxlength="20" inputmode="tel" aria-label="Mobile number for ${esc(villa.number)}" value="${esc(villa.ownerPhone)}"></td>
      <td><select data-register-field="unit_type" aria-label="Unit type for ${esc(villa.number)}">
        <option value="" ${!villa.unitType ? "selected" : ""}>—</option>
        <option value="V" ${villa.unitType === "V" ? "selected" : ""}>V</option>
        <option value="P" ${villa.unitType === "P" ? "selected" : ""}>P</option>
      </select></td>
      <td><input class="register-charge" data-register-field="monthly_charge" type="number" min="1" max="1000000" step="1" aria-label="Monthly charge for ${esc(villa.number)}" value="${esc(villa.charge)}"></td>
      <td><input class="register-months" data-register-field="pdf_arrears_months" type="number" min="0" max="5000" step="1" aria-label="Arrears months for ${esc(villa.number)}" value="${esc(villa.pdfArrearsMonths)}"></td>
      <td><input class="register-arrears" data-register-field="pdf_arrears_amount" type="number" min="0" max="10000000" step="1" aria-label="PDF arrears for ${esc(villa.number)}" value="${esc(villa.pdfArrearsAmount)}"></td>
      <td>${esc(villa.pdfArrearsSource || "—")}</td>
      <td><button class="action-button" type="button" data-save-register="${esc(villa.id)}">Save</button>
        <button class="action-button quiet" type="button" data-delete-register="${esc(villa.id)}" aria-label="Delete unit ${esc(villa.number)}">Delete</button></td>
    </tr>`).join("");
    $("#maintenanceRegisterStatus").textContent = `${villas.length} of ${state.villas.length} units`;
  }

  function validateRegisterRecord(record) {
    const number = String(record.number || "").trim();
    const ownerName = String(record.owner_name || "").trim();
    const phone = String(record.owner_phone || "").trim();
    const charge = Number(record.monthly_charge);
    const months = Number(record.pdf_arrears_months);
    const arrears = Number(record.pdf_arrears_amount);
    const errors = [];
    if (!number || number.length > 24 || !/^[\w][\w./-]*$/u.test(number)) errors.push("invalid unit number");
    if (!ownerName || ownerName.length > 120) errors.push("owner name is missing or too long");
    if (!/^(?:\+?91[\s-]?)?[6-9]\d{9}$/.test(phone.replace(/[()\s-]/g, ""))) errors.push("mobile number is invalid");
    if (!["V", "P"].includes(record.unit_type)) errors.push("unit type must be V or P");
    if (!Number.isSafeInteger(charge) || charge < 1 || charge > 1000000) errors.push("monthly charge is invalid");
    if (!Number.isSafeInteger(months) || months < 0 || months > 5000) errors.push("arrears months are invalid");
    if (!Number.isSafeInteger(arrears) || arrears < 0 || arrears > 10000000) errors.push("arrears amount is invalid");
    return errors;
  }

  function parseMaintenancePages(pages) {
    const records = [];
    for (const items of pages) {
      const leftItems = items.filter((item) => item.x < 65 && String(item.text || "").trim())
        .sort((a, b) => b.y - a.y);
      const groups = [];
      leftItems.forEach((item) => {
        let group = groups.find((candidate) => Math.abs(candidate.y - item.y) < 1.5);
        if (!group) {
          group = { y: item.y, items: [] };
          groups.push(group);
        }
        group.items.push(item);
      });
      const units = groups.map((group) => ({
        y: group.y,
        unit: group.items.sort((a, b) => a.x - b.x).map((item) => String(item.text).trim()).join("").replace(/\s/g, "")
      })).filter((item) =>
        /^[A-Za-z0-9][A-Za-z0-9./-]{0,23}$/.test(item.unit) && !/^unitno\.?$/i.test(item.unit)
      ).sort((a, b) => b.y - a.y);
      for (let index = 0; index < units.length; index += 1) {
        const unit = units[index];
        const previousGap = index ? Math.abs(unit.y - units[index - 1].y) : Infinity;
        const nextGap = index + 1 < units.length ? Math.abs(unit.y - units[index + 1].y) : Infinity;
        const rowLimit = Math.min(20, Math.max(7, Math.min(previousGap, nextGap) / 2));
        const cell = (start, end) => items.filter((item) =>
          item.x >= start && item.x < end && Math.abs(item.y - unit.y) <= rowLimit
        ).sort((a, b) => a.x - b.x).map((item) => String(item.text || "").trim()).filter(Boolean).join(" ");
        const numeric = (start, end) => {
          const raw = cell(start, end).replace(/[₹,\s]/g, "");
          if (/^[-–—]$/.test(raw)) return 0;
          const value = raw;
          return /^\d+(?:\.0+)?$/.test(value) ? Number(value) : NaN;
        };
        const rawPhone = cell(120, 177).replace(/[^\d+]/g, "");
        const digits = rawPhone.replace(/\D/g, "");
        const phone = digits.length === 10 ? `+91${digits}` : digits.length === 12 && digits.startsWith("91") ? `+${digits}` : rawPhone;
        const arrearsMonths = numeric(580, 630);
        const arrearsAmount = numeric(678, 745);
        const record = {
          number: unit.unit,
          owner_name: cell(65, 120).replace(/\s+/g, " ").trim(),
          owner_phone: phone,
          unit_type: cell(180, 200).replace(/[^VP]/gi, "").toUpperCase(),
          pdf_arrears_months: arrearsMonths,
          monthly_charge: numeric(630, 678),
          pdf_arrears_amount: Number.isNaN(arrearsAmount) && arrearsMonths === 0 ? 0 : arrearsAmount
        };
        records.push(record);
      }
    }
    const seen = new Set();
    return records.map((record) => {
      const errors = validateRegisterRecord(record);
      const key = record.number.toLowerCase();
      if (seen.has(key)) errors.push("duplicate unit number");
      seen.add(key);
      return { ...record, errors };
    });
  }

  let pendingMaintenanceImport = null;
  let pdfJsPromise = null;

  function loadPdfJs() {
    if (!pdfJsPromise) {
      pdfJsPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
        script.onload = () => {
          if (!window.pdfjsLib) {
            reject(new Error("PDF reader did not initialize."));
            return;
          }
          window.pdfjsLib.GlobalWorkerOptions.workerSrc =
            "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
          resolve(window.pdfjsLib);
        };
        script.onerror = () => reject(new Error("Could not load the PDF reader. Check your internet connection and try again."));
        document.head.append(script);
      }).catch((error) => {
        pdfJsPromise = null;
        throw error;
      });
    }
    return pdfJsPromise;
  }

  async function readMaintenancePdf(file) {
    if (!file || file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      throw new Error("Choose a PDF file.");
    }
    const pdfjs = await loadPdfJs();
    const documentData = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = [];
    try {
      if (documentData.numPages > 50) throw new Error("Statement PDF must have 50 pages or fewer.");
      for (let pageNumber = 1; pageNumber <= documentData.numPages; pageNumber += 1) {
        const page = await documentData.getPage(pageNumber);
        const content = await page.getTextContent();
        pages.push(content.items.map((item) => ({
          x: item.transform[4],
          y: item.transform[5],
          text: item.str
        })));
      }
      return parseMaintenancePages(pages);
    } finally {
      await documentData.destroy();
    }
  }

  function showMaintenanceImportPreview(parsed, fileName) {
    pendingMaintenanceImport = { parsed, fileName };
    const preview = $("#maintenanceImportPreview");
    const valid = parsed.filter((record) => !record.errors.length);
    const invalid = parsed.filter((record) => record.errors.length);
    const total = valid.reduce((sum, record) => sum + record.pdf_arrears_amount, 0);
    const importedUnits = new Set(parsed.map((record) => record.number.toLowerCase()));
    const omitted = state.villas.filter((villa) => !importedUnits.has(villa.number.toLowerCase()));
    const previewRows = parsed.map((record) => `<tr>
      <td>${esc(record.number)}</td><td>${esc(record.owner_name || "—")}</td><td>${esc(record.owner_phone || "—")}</td>
      <td>${esc(record.unit_type || "—")}</td><td>${Number.isFinite(record.monthly_charge) ? money(record.monthly_charge) : "—"}</td>
      <td>${Number.isFinite(record.pdf_arrears_months) ? esc(record.pdf_arrears_months) : "—"}</td>
      <td>${Number.isFinite(record.pdf_arrears_amount) ? money(record.pdf_arrears_amount) : "—"}</td>
      <td class="${record.errors.length ? "import-preview-error" : ""}">${record.errors.length ? esc(record.errors.join("; ")) : "Ready"}</td>
    </tr>`).join("");
    preview.hidden = false;
    preview.innerHTML = `<strong>${parsed.length} units found · ${valid.length} valid · ${invalid.length} need attention</strong><br>
      Valid-row arrears total: ${money(total)}. ${omitted.length} existing units are absent from this PDF and will remain unchanged.
      ${invalid.length ? `<br><span style="color:var(--red)">Fix or re-export the PDF before importing: ${invalid.slice(0, 5).map((record) => `${esc(record.number)} (${esc(record.errors.join(", "))})`).join("; ")}${invalid.length > 5 ? `; and ${invalid.length - 5} more` : ""}</span>` : ""}
      <br>Source file: ${esc(fileName)}
      <div class="import-preview-table-wrap"><table class="import-preview-table">
        <thead><tr><th>Unit</th><th>Owner</th><th>Mobile</th><th>Type</th><th>Monthly ₹</th><th>Due months</th><th>Arrears ₹</th><th>Validation</th></tr></thead>
        <tbody>${previewRows}</tbody>
      </table></div>`;
    $("#applyMaintenanceImport").hidden = !valid.length || invalid.length > 0;
    $("#cancelMaintenanceImport").hidden = false;
    $("#maintenanceRegisterStatus").textContent = "PDF parsed locally. Confirm the preview before saving changes.";
  }

  function clearMaintenanceImport() {
    pendingMaintenanceImport = null;
    $("#maintenanceImportPreview").hidden = true;
    $("#maintenanceImportPreview").textContent = "";
    $("#applyMaintenanceImport").hidden = true;
    $("#cancelMaintenanceImport").hidden = true;
  }

  async function saveRegisterRow(button) {
    const row = button.closest("[data-register-row]");
    const fields = Object.fromEntries([...row.querySelectorAll("[data-register-field]")].map((input) =>
      [input.dataset.registerField, input.value.trim()]
    ));
    const villa = state.villas.find((item) => item.id === button.dataset.saveRegister);
    if (!villa) return;
    const record = {
      number: fields.number,
      owner_name: fields.owner_name,
      owner_phone: fields.owner_phone,
      unit_type: fields.unit_type,
      monthly_charge: Number(fields.monthly_charge),
      pdf_arrears_months: Number(fields.pdf_arrears_months),
      pdf_arrears_amount: Number(fields.pdf_arrears_amount)
    };
    const errors = validateRegisterRecord(record);
    if (state.villas.some((item) => item.id !== villa.id && item.number.toLowerCase() === record.number.toLowerCase())) {
      errors.push("unit number is already in use");
    }
    if (errors.length) {
      $("#maintenanceRegisterStatus").textContent = `${villa.number}: ${errors.join("; ")}.`;
      return;
    }
    const phoneDigits = record.owner_phone.replace(/\D/g, "");
    record.owner_phone = phoneDigits.length === 10 ? `+91${phoneDigits}` : `+${phoneDigits}`;
    button.disabled = true;
    try {
      const { error } = await client.from("villas").update({
        number: record.number,
        owner_name: record.owner_name,
        owner_phone: record.owner_phone,
        unit_type: record.unit_type,
        monthly_charge: record.monthly_charge,
        pdf_arrears_months: record.pdf_arrears_months,
        pdf_arrears_amount: record.pdf_arrears_amount,
        pdf_arrears_source: `Admin update · ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date())}`
      }).eq("id", villa.id);
      if (error) throw error;
      await refreshData();
      $("#maintenanceRegisterStatus").textContent = `${record.number} saved.`;
    } catch (error) {
      button.disabled = false;
      $("#maintenanceRegisterStatus").textContent = `Could not save ${villa.number}: ${error.message || "Please try again."}`;
    }
  }

  async function deleteRegisterRow(button) {
    if (!profile?.is_admin) return;
    const villa = state.villas.find((item) => item.id === button.dataset.deleteRegister);
    if (!villa || !window.confirm(`Permanently delete unit ${villa.number}, its resident links, payment history, and bookings? This cannot be undone.`)) return;
    button.disabled = true;
    try {
      const { error } = await client.from("villas").delete().eq("id", villa.id);
      if (error) throw error;
      await refreshData();
      $("#maintenanceRegisterStatus").textContent = `Unit ${villa.number} and its related records were deleted.`;
    } catch (error) {
      button.disabled = false;
      $("#maintenanceRegisterStatus").textContent = `Could not delete ${villa.number}: ${error.message || "Please try again."}`;
    }
  }

  async function applyMaintenancePdfImport() {
    if (!profile?.is_admin || !pendingMaintenanceImport) return;
    const { parsed } = pendingMaintenanceImport;
    if (!parsed.length || parsed.some((record) => record.errors.length)) {
      $("#maintenanceRegisterStatus").textContent = "The PDF has invalid or duplicate rows. Resolve them before importing.";
      return;
    }
    const importedUnits = new Set(parsed.map((record) => record.number.toLowerCase()));
    const omittedCount = state.villas.filter((villa) => !importedUnits.has(villa.number.toLowerCase())).length;
    const warning = `Import ${parsed.length} PDF rows? This will update owner details, unit type, monthly charges, and arrears snapshots for matching units, and add new units. ${omittedCount} existing units not present in the PDF will remain unchanged. Recorded payments and linked resident accounts will not be changed.`;
    if (!window.confirm(warning)) return;
    const button = $("#applyMaintenanceImport");
    button.disabled = true;
    $("#maintenanceRegisterStatus").textContent = "Saving PDF records…";
    try {
      const importedAt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date());
      const currentNumbers = new Map(state.villas.map((villa) => [villa.number.toLowerCase(), villa.number]));
      const { error } = await client.from("villas").upsert(parsed.map((record) => ({
        number: currentNumbers.get(record.number.toLowerCase()) || record.number,
        owner_name: record.owner_name,
        owner_phone: record.owner_phone,
        unit_type: record.unit_type,
        monthly_charge: record.monthly_charge,
        pdf_arrears_months: record.pdf_arrears_months,
        pdf_arrears_amount: record.pdf_arrears_amount,
        pdf_arrears_source: `PDF import · ${importedAt}`
      })), { onConflict: "number" });
      if (error) throw error;
      clearMaintenanceImport();
      $("#maintenancePdfInput").value = "";
      await refreshData();
      $("#maintenanceRegisterStatus").textContent = `${parsed.length} PDF records imported. Omitted units and payment history were left unchanged.`;
    } catch (error) {
      $("#maintenanceRegisterStatus").textContent = `PDF import failed: ${error.message || "Please try again."}`;
    } finally {
      button.disabled = false;
    }
  }

  function render() {
    if (!profile) return;
    const selectedKey = monthKey(selectedMonth);
    const visible = state.villas.filter((villa) => {
      const status = statusFor(villa);
      const query = $("#searchInput").value.trim().toLowerCase();
      const matchesQuery = !query || villa.number.toLowerCase().includes(query) || villa.resident.toLowerCase().includes(query);
      const matchesFilter = activeFilter === "all" ||
        (activeFilter === "pending" && (status === "pending" || status === "upcoming" || Number(villa.pdfArrearsAmount) > 0)) ||
        status === activeFilter;
      return matchesQuery && matchesFilter;
    }).sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true, sensitivity: "base" }));

    $("#monthLabel").textContent = monthTitle(selectedMonth);
    $("#villaCount").textContent = state.villas.length;
    const paid = state.villas.filter((villa) => paymentFor(villa));
    const unpaid = state.villas.filter((villa) => !paymentFor(villa));
    const collected = paid.reduce((sum, villa) => sum + Number(paymentFor(villa).amount || villa.charge), 0);
    const outstanding = state.villas.reduce((sum, villa) =>
      sum + Number(villa.pdfArrearsAmount) + (paymentFor(villa) ? 0 : Number(villa.charge) + feeFor(villa)), 0);
    const pdfArrears = state.villas.reduce((sum, villa) => sum + Number(villa.pdfArrearsAmount), 0);
    const pdfArrearsMonths = state.villas.reduce((sum, villa) => sum + Number(villa.pdfArrearsMonths), 0);
    const lateCount = unpaid.filter((villa) => feeFor(villa) > 0).length;
    $("#collectedAmount").textContent = money(collected);
    $("#collectedFoot").textContent = `${paid.length} ${paid.length === 1 ? "villa" : "villas"} paid`;
    $("#pendingAmount").textContent = money(outstanding);
    $("#pendingFoot").textContent = `${unpaid.length} current-month ${unpaid.length === 1 ? "villa" : "villas"} · includes PDF balances`;
    $("#lateAmount").textContent = money(lateCount * LATE_FEE);
    $("#lateFoot").textContent = lateCount ? `${lateCount} unpaid ${lateCount === 1 ? "villa" : "villas"} charged` : "₹100 after the 10th";
    $("#pdfArrearsAmount").textContent = money(pdfArrears);
    $("#pdfArrearsFoot").textContent = `${pdfArrearsMonths} unpaid months from the imported statement`;
    $("#listCount").textContent = `${state.villas.length} ${state.villas.length === 1 ? "villa" : "villas"} · ${monthTitle(selectedMonth)}`;
    $("#emptyState").hidden = visible.length > 0;
    $("#emptyTitle").textContent = state.villas.length ? "No villas match" : "No villa is linked to this account";
    $("#emptyCopy").textContent = state.villas.length
      ? "Try another search or status filter."
      : profile.is_admin ? "Add your first villa to begin managing society records." : "Contact your administrator to link your account to a villa.";
    $("#emptyAddButton").hidden = !profile.is_admin || state.villas.length > 0;
    rows.innerHTML = visible.map((villa) => {
      const status = statusFor(villa);
      const payment = paymentFor(villa);
      const fee = feeFor(villa);
      const due = Number(villa.charge) + fee;
      const statusText = status === "paid" ? "Paid" : status === "overdue" ? "Overdue" : status === "upcoming" ? "Not due" : "Pending";
      const amountNote = fee ? `Includes ${money(fee)} late fee` : status === "upcoming" ? "Due by the 10th" : "No late fee";
      const paidNote = payment ? `Received ${new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date(payment.paidAt))}` : amountNote;
      const ownerDetails = profile.is_admin && (villa.ownerName || villa.ownerPhone)
        ? `<div class="amount-note">${villa.ownerName ? `PDF owner: ${esc(villa.ownerName)}` : ""}${villa.ownerPhone ? ` · ${esc(villa.ownerPhone)}` : ""}${villa.unitType ? ` · ${esc(villa.unitType)}` : ""}</div>`
        : villa.unitType ? `<div class="amount-note">${esc(villa.unitType)} unit</div>` : "";
      const arrearsNote = villa.pdfArrearsMonths
        ? `${Number(villa.pdfArrearsMonths)} months · ${esc(villa.pdfArrearsSource || "imported statement")}`
        : "No prior balance";
      const actions = profile.is_admin
        ? `${payment
          ? `<button class="action-button quiet" type="button" data-action="undo" data-id="${esc(villa.id)}">Undo payment</button>`
          : `<button class="action-button" type="button" data-action="paid" data-id="${esc(villa.id)}">${status === "upcoming" ? "Record payment" : "Mark paid"}</button>`}
          <button class="action-button quiet" type="button" data-action="edit" data-id="${esc(villa.id)}">Edit</button>
          <button class="action-button quiet" type="button" data-action="delete" data-id="${esc(villa.id)}" aria-label="Delete villa ${esc(villa.number)}">Delete</button>`
        : "";
      return `<tr>
        <td data-label="Villa"><div class="villa-cell"><div class="villa-avatar">${esc(initials(villa.resident))}</div><div><div class="villa-name">Villa ${esc(villa.number)}</div><div class="resident-name">${esc(villa.resident)}</div>${ownerDetails}</div></div></td>
        <td data-label="Monthly charge"><span class="amount">${money(Number(villa.charge))}</span>${villa.unitType ? `<div class="amount-note">${esc(villa.unitType)} unit</div>` : ""}</td>
        <td data-label="Selected month due"><span class="amount">${payment ? money(Number(payment.amount || villa.charge)) : money(due)}</span><div class="amount-note">${esc(paidNote)}</div></td>
        <td data-label="PDF arrears"><span class="amount">${money(Number(villa.pdfArrearsAmount))}</span><div class="amount-note">${arrearsNote}</div></td>
        <td data-label="Status"><span class="status ${status}">${statusText}</span></td>
        <td data-label="Actions"><div class="row-actions">${actions}</div></td>
      </tr>`;
    }).join("");
    document.querySelectorAll(".filter-button").forEach((button) => {
      button.classList.toggle("active", button.dataset.filter === activeFilter);
      button.setAttribute("aria-pressed", String(button.dataset.filter === activeFilter));
    });
    renderClubBookings();
    renderPendingAccounts();
    $("#previousMonth").disabled = selectedKey <= "2000-01";
    $("#nextMonth").disabled = selectedKey >= "2100-12";
  }

  function openVillaDialog(villa) {
    if (!profile?.is_admin) return;
    editingVillaId = villa ? villa.id : null;
    $("#dialogTitle").textContent = villa ? "Edit villa" : "Add a villa";
    $("#dialogSubtitle").textContent = villa ? "Update villa and monthly contribution details." : "Enter the villa and monthly contribution details.";
    $("#saveVillaButton").textContent = villa ? "Save changes" : "Add villa";
    $("#villaNumberInput").value = villa ? villa.number : "";
    $("#chargeInput").value = villa ? villa.charge : "";
    $("#formError").textContent = "";
    dialog.showModal();
    $("#villaNumberInput").focus();
  }

  function changeMonth(offset) {
    selectedMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + offset, 1);
    render();
  }

  async function approveAccount(button) {
    const row = button.closest("[data-pending-user]");
    const selects = row.querySelectorAll("select");
    const villaId = selects[0].value;
    const assignedRole = selects[1].value;
    if (!villaId || !["owner", "renter"].includes(assignedRole)) {
      showToast("Choose a villa and account role before approving.");
      return;
    }
    button.disabled = true;
    const userId = button.dataset.approveUser;
    try {
      const { error } = await client.rpc("approve_society_resident", {
        target_user: userId,
        target_villa: villaId,
        assigned_role: assignedRole
      });
      if (error) throw error;
      await refreshData();
      showToast("Resident account approved and linked to the villa.");
    } catch (error) {
      button.disabled = false;
      showOperationError("Approving account", error);
    }
  }

  async function updateBooking(id, status) {
    if (!profile?.is_admin) return;
    try {
      const { error } = await client.from("club_bookings").update({ status }).eq("id", id);
      if (error) throw error;
      await refreshData();
      showToast(status === "confirmed" ? "Club House booking confirmed." : "Club House booking cancelled.");
    } catch (error) {
      showOperationError("Updating Club House booking", error);
    }
  }

  $("#showLoginButton").addEventListener("click", () => { signupMode = false; resetAuthScreen(); });
  $("#showSignupButton").addEventListener("click", () => { signupMode = true; resetAuthScreen(); });
  $("#pendingSignOut").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) showOperationError("Signing out", error);
  });
  $("#signOutButton").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) showOperationError("Signing out", error);
  });

  $("#authForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!configured) return;
    $("#authSubmit").disabled = true;
    showAuthError("");
    try {
      const email = $("#authEmail").value.trim();
      const password = $("#authPassword").value;
      if (!email) throw new Error("Enter your email address.");
      if (password.length < 8) throw new Error("Choose a password with at least 8 characters.");
      if (signupMode) {
        const phone = $("#authPhone").value.trim();
        if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
          throw new Error("Enter a valid mobile number with country code, such as +919876543210.");
        }
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: authRedirectUrl,
            data: {
              full_name: $("#authName").value.trim(),
              phone,
              requested_role: $("#authRole").value,
              villa_number: $("#authVilla").value.trim(),
              contact_email: email
            }
          }
        });
        if (error) throw error;
        if (!data.session) {
          showAuthError("Email confirmation is enabled in Supabase. Disable Confirm email under Authentication → Providers → Email to let users sign in immediately; administrator approval will still be required.");
          return;
        }
        await activateSession(data.session);
        showToast("Account created. It is awaiting administrator approval.");
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await activateSession(data.session);
      }
    } catch (error) {
      const message = error.message || "Authentication failed. Please try again.";
      showAuthError(message.includes("Database error saving new user")
        ? "Supabase could not save the signup profile. Run the latest supabase/schema.sql in the Supabase SQL Editor (it removes the obsolete unique-mobile constraint), then try creating the account again."
        : message);
    } finally {
      $("#authSubmit").disabled = !configured;
    }
  });
  $("#forgotPasswordButton").addEventListener("click", async () => {
    const email = $("#authEmail").value.trim();
    if (!email) {
      showAuthError("Enter your email address first.");
      $("#authEmail").focus();
      return;
    }
    $("#forgotPasswordButton").disabled = true;
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: authRedirectUrl
      });
      if (error) throw error;
      showAuthError("If an account exists for that email, a password-reset link will be sent.");
    } catch (error) {
      showAuthError(error.message || "Could not request a password-reset email.");
    } finally {
      $("#forgotPasswordButton").disabled = false;
    }
  });
  $("#passwordForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = $("#newPassword").value;
    if (password.length < 8) {
      $("#passwordError").textContent = "Password must be at least 8 characters.";
      return;
    }
    if (password !== $("#confirmPassword").value) {
      $("#passwordError").textContent = "The passwords do not match.";
      return;
    }
    const button = $("#passwordForm").querySelector('button[type="submit"]');
    button.disabled = true;
    $("#passwordError").textContent = "";
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      $("#passwordDialog").close();
      $("#passwordForm").reset();
      $("#passwordDialogTitle").textContent = "Change password";
      if (session) await activateSession(session);
      showToast("Password updated.");
    } catch (error) {
      $("#passwordError").textContent = error.message || "Could not update password.";
    } finally {
      button.disabled = false;
    }
  });
  $("#changePasswordButton").addEventListener("click", () => {
    $("#passwordForm").reset();
    $("#passwordError").textContent = "";
    $("#passwordDialogTitle").textContent = "Change password";
    $("#passwordDialog").showModal();
  });
  $("#closePasswordDialog").addEventListener("click", () => $("#passwordDialog").close());
  $("#cancelPasswordDialog").addEventListener("click", () => $("#passwordDialog").close());
  $("#addVillaButton").addEventListener("click", () => openVillaDialog(null));
  $("#emptyAddButton").addEventListener("click", () => openVillaDialog(null));
  $("#closeDialogButton").addEventListener("click", () => dialog.close());
  $("#cancelDialogButton").addEventListener("click", () => dialog.close());
  $("#openMaintenanceRegister").addEventListener("click", () => {
    if (!profile?.is_admin) return;
    renderMaintenanceRegister();
    $("#maintenanceRegisterDialog").showModal();
  });
  $("#closeMaintenanceRegister").addEventListener("click", () => $("#maintenanceRegisterDialog").close());
  $("#registerSearch").addEventListener("input", renderMaintenanceRegister);
  $("#maintenanceRegisterRows").addEventListener("click", async (event) => {
    const saveButton = event.target.closest("[data-save-register]");
    const deleteButton = event.target.closest("[data-delete-register]");
    if (saveButton && profile?.is_admin) await saveRegisterRow(saveButton);
    if (deleteButton && profile?.is_admin) await deleteRegisterRow(deleteButton);
  });
  $("#chooseMaintenancePdf").addEventListener("click", () => $("#maintenancePdfInput").click());
  $("#maintenancePdfInput").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = "";
    clearMaintenanceImport();
    $("#maintenanceRegisterStatus").textContent = "Reading PDF locally…";
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error("PDF must be smaller than 25 MB.");
      const parsed = await readMaintenancePdf(file);
      if (!parsed.length) throw new Error("No unit rows were found. Choose the society maintenance statement PDF.");
      showMaintenanceImportPreview(parsed, file.name);
    } catch (error) {
      $("#maintenanceRegisterStatus").textContent = `Could not read the PDF: ${error.message || "Please try another file."}`;
    }
  });
  $("#cancelMaintenanceImport").addEventListener("click", () => {
    clearMaintenanceImport();
    $("#maintenancePdfInput").value = "";
    $("#maintenanceRegisterStatus").textContent = "PDF preview discarded.";
  });
  $("#applyMaintenanceImport").addEventListener("click", applyMaintenancePdfImport);
  $("#previousMonth").addEventListener("click", () => changeMonth(-1));
  $("#nextMonth").addEventListener("click", () => changeMonth(1));
  $("#searchInput").addEventListener("input", render);
  document.querySelectorAll(".filter-button").forEach((button) => {
    button.addEventListener("click", () => { activeFilter = button.dataset.filter; render(); });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const number = $("#villaNumberInput").value.trim();
    const charge = Number($("#chargeInput").value);
    const duplicate = state.villas.some((villa) =>
      villa.number.toLocaleLowerCase() === number.toLocaleLowerCase() && villa.id !== editingVillaId
    );
    if (!number || !Number.isSafeInteger(charge) || charge < 1 || charge > 1000000) {
      $("#formError").textContent = "Enter a villa number and a whole-rupee charge from ₹1 to ₹10,00,000.";
      return;
    }
    if (duplicate) {
      $("#formError").textContent = "That villa number is already on the list.";
      return;
    }
    $("#saveVillaButton").disabled = true;
    try {
      const query = editingVillaId
        ? client.from("villas").update({ number, monthly_charge: charge }).eq("id", editingVillaId)
        : client.from("villas").insert({ number, monthly_charge: charge });
      const { error } = await query;
      if (error) throw error;
      dialog.close();
      await refreshData();
      showToast(editingVillaId ? "Villa details updated." : "Villa added.");
    } catch (error) {
      $("#formError").textContent = error.message || "Could not save this villa.";
    } finally {
      $("#saveVillaButton").disabled = false;
    }
  });

  rows.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || !profile?.is_admin) return;
    const villa = state.villas.find((item) => item.id === button.dataset.id);
    if (!villa) return;
    const action = button.dataset.action;
    if (action === "edit") { openVillaDialog(villa); return; }
    if (action === "delete") {
      if (!window.confirm(`Remove Villa ${villa.number} and its membership, payments, and bookings?`)) return;
      try {
        const { error } = await client.from("villas").delete().eq("id", villa.id);
        if (error) throw error;
        await refreshData();
        showToast(`Villa ${villa.number} removed.`);
      } catch (error) {
        showOperationError("Removing villa", error);
      }
      return;
    }
    const key = monthKey(selectedMonth);
    try {
      if (action === "paid") {
        const amount = Number(villa.charge) + feeFor(villa);
        const { error } = await client.from("payments").insert({
          villa_id: villa.id, billing_month: key, amount
        });
        if (error) throw error;
        await refreshData();
        showToast(`Payment of ${money(amount)} recorded for Villa ${villa.number}.`);
      } else if (action === "undo") {
        if (!window.confirm(`Undo the ${monthTitle(selectedMonth)} payment for Villa ${villa.number}?`)) return;
        const payment = paymentFor(villa);
        const { error } = await client.from("payments").delete().eq("id", payment.id);
        if (error) throw error;
        await refreshData();
        showToast("Payment record removed.");
      }
    } catch (error) {
      showOperationError("Updating maintenance payment", error);
    }
  });

  $("#pendingList").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-approve-user]");
    if (button) await approveAccount(button);
  });

  $("#inviteForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    $("#inviteError").textContent = "";
    const { data, error } = await client.functions.invoke("invite-resident", {
      body: {
        fullName: $("#inviteName").value.trim(),
        phone: $("#invitePhone").value.trim(),
        email: $("#inviteEmail").value.trim(),
        villaNumber: $("#inviteVilla").value.trim(),
        role: $("#inviteRole").value,
        password: $("#invitePassword").value
      }
    });
    if (error || data?.error) {
      $("#inviteError").textContent = error?.message || data.error;
      return;
    }
    $("#inviteForm").reset();
    $("#inviteError").textContent = "Resident account created. Share the temporary password privately; they can change it after signing in.";
    await refreshData();
  });

  $("#bookClubButton").addEventListener("click", () => {
    const select = $("#clubVillaInput");
    select.innerHTML = state.villas.map((villa) =>
      `<option value="${esc(villa.id)}">Villa ${esc(villa.number)}</option>`
    ).join("");
    select.disabled = role !== "admin";
    $("#clubDateInput").value = todayInputValue();
    $("#clubDateInput").min = todayInputValue();
    $("#clubFormError").textContent = "";
    clubDialog.showModal();
  });
  $("#closeClubDialog").addEventListener("click", () => clubDialog.close());
  $("#cancelClubDialog").addEventListener("click", () => clubDialog.close());
  clubForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const villaId = $("#clubVillaInput").value;
    const date = $("#clubDateInput").value;
    if (!villaId || !date || date < todayInputValue()) {
      $("#clubFormError").textContent = "Choose a villa and a date from today onward.";
      return;
    }
    const bookingVilla = state.villas.find((villa) => villa.id === villaId);
    const bookingButton = clubForm.querySelector('button[type="submit"]');
    bookingButton.disabled = true;
    try {
      const { error } = await client.from("club_bookings").insert({
        villa_id: villaId,
        requested_by: session.user.id,
        booking_date: date,
        charge: CLUB_CHARGE,
        status: role === "admin" ? "confirmed" : "requested"
      });
      if (error) throw error;
      clubDialog.close();
      await refreshData();
      showToast(role === "admin"
        ? `Club House booking confirmed for ${bookingDateLabel(date)}.`
        : `Booking request sent for ${bookingDateLabel(date)}. The charge is ${money(CLUB_CHARGE)}.`);
    } catch (error) {
      $("#clubFormError").textContent = error.message.includes("one_active_club_booking_per_day")
        ? "The Club House is already requested or booked for that date."
        : error.message || "Could not submit the booking.";
    } finally {
      bookingButton.disabled = false;
    }
  });
  $("#bookingList").addEventListener("click", async (event) => {
    const confirmButton = event.target.closest("[data-confirm-club]");
    const cancelButton = event.target.closest("[data-cancel-club]");
    if (confirmButton) await updateBooking(confirmButton.dataset.confirmClub, "confirmed");
    if (cancelButton) {
      const booking = state.clubBookings.find((item) => item.id === cancelButton.dataset.cancelClub);
      if (booking && window.confirm(`Cancel the Club House booking for ${bookingDateLabel(booking.date)}?`)) {
        await updateBooking(booking.id, "cancelled");
      }
    }
  });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
  });
  $("#installButton").addEventListener("click", async () => {
    if (!installPrompt) {
      const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      showToast(isAppleMobile
        ? "In Safari, tap Share, then choose Add to Home Screen."
        : "Open your browser menu and choose Install app or Add to Home screen.");
      return;
    }
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
  });
  window.addEventListener("appinstalled", () => {
    $("#installButton").hidden = true;
    showToast("Shubh Savera Society Raipura Kota installed.");
  });
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  }

  resetAuthScreen();
  if (!configured) {
    $("#authTitle").textContent = "Connect society accounts";
    $("#authDescription").textContent = "Configure Supabase to enable secure admin, owner, and renter accounts across devices.";
  } else {
    client.auth.onAuthStateChange((event, nextSession) => {
      if (event === "PASSWORD_RECOVERY") {
        session = nextSession;
        $("#passwordDialogTitle").textContent = "Reset password";
        $("#passwordDialog").showModal();
      }
      if (event === "SIGNED_OUT") {
        session = null;
        profile = null;
        role = null;
        resetAuthScreen();
      }
      if (event === "SIGNED_IN" && nextSession) {
        setTimeout(() => {
          activateSession(nextSession).catch((error) => showOperationError("Connecting your account", error));
        }, 0);
      }
      if (event === "TOKEN_REFRESHED" && nextSession && !profile) {
        setTimeout(() => {
          activateSession(nextSession).catch((error) => showOperationError("Restoring session", error));
        }, 0);
      }
    });
    const callbackUrl = new URL(location.href);
    const tokenHash = callbackUrl.searchParams.get("token_hash");
    const callbackType = callbackUrl.searchParams.get("type");
    const allowedCallbackTypes = new Set(["email", "signup", "recovery", "invite", "magiclink", "email_change"]);
    const authError = callbackUrl.searchParams.get("error_description") ||
      new URLSearchParams(callbackUrl.hash.slice(1)).get("error_description");
    if (authError) {
      showAuthError(`Email link could not be completed: ${authError}`);
    }
    (async () => {
      if (tokenHash) {
        if (!callbackType || !allowedCallbackTypes.has(callbackType)) {
          throw new Error("The email link has an unsupported verification type. Request a new link.");
        }
        const { data, error } = await client.auth.verifyOtp({
          token_hash: tokenHash,
          type: callbackType
        });
        if (error) throw error;
        if (!data.session) throw new Error("Email verification succeeded, but no sign-in session was returned. Sign in with your email and password.");
        history.replaceState({}, document.title, location.pathname);
        await activateSession(data.session);
        showToast(callbackType === "recovery"
          ? "Email verified. Choose your new password."
          : "Email confirmed. Your society account is connecting.");
      } else {
        const { data, error } = await client.auth.getSession();
        if (error) throw error;
        if (data.session) await activateSession(data.session);
      }
    })().catch((error) => {
      showAuthError(`Could not complete the email link: ${error.message}`);
    });
  }
})();
