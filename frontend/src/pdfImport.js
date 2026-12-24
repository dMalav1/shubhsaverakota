function fiscalYearLabel(text) {
  const match = String(text || "").match(/FY\s*(?:(20\d{2})\s*[-–/]?\s*(20\d{2}|\d{2})|(\d{2})\s*[-–/]?\s*(\d{2}))/i);
  if (!match) return "";
  return `FY${(match[1] || match[3]).slice(-2)}-${(match[2] || match[4]).slice(-2)}`;
}

export function parseFiscalPages(pages) {
  const records = [];
  let fiscalTemplate = [];
  for (const items of pages) {
    const positions = new Map();
    items.filter((item) => item.y > 500).forEach((item) => {
      const label = fiscalYearLabel(item.text);
      if (label) positions.set(label, [...(positions.get(label) || []), item.x]);
    });
    const found = [...positions.entries()].map(([year, xs]) => ({
      year, first: Math.min(...xs),
      countHeader: xs.length > 1 ? [...xs].sort((a, b) => a - b)[1] : Math.min(...xs) + 60,
    })).sort((a, b) => a.first - b.first);
    if (found.length) fiscalTemplate = found;
    const left = items.filter((item) => item.x < 65 && String(item.text || "").trim()).sort((a, b) => b.y - a.y);
    const groups = [];
    left.forEach((item) => {
      let group = groups.find((candidate) => Math.abs(candidate.y - item.y) < 1.5);
      if (!group) { group = { y: item.y, items: [] }; groups.push(group); }
      group.items.push(item);
    });
    const units = groups.map((group) => ({
      y: group.y, number: group.items.sort((a, b) => a.x - b.x).map((item) => String(item.text).trim()).join("").replace(/\s/g, ""),
    })).filter((item) => /^[A-Za-z0-9][A-Za-z0-9./-]{0,23}$/.test(item.number) && !/^unitno\.?$/i.test(item.number)).sort((a, b) => b.y - a.y);
    units.forEach((unit, index) => {
      const gapBefore = index ? Math.abs(unit.y - units[index - 1].y) : Infinity;
      const gapAfter = index + 1 < units.length ? Math.abs(unit.y - units[index + 1].y) : Infinity;
      const rowLimit = Math.min(20, Math.max(7, Math.min(gapBefore, gapAfter) / 2));
      const rowItems = items.filter((item) => Math.abs(item.y - unit.y) <= rowLimit);
      const cell = (start, end) => rowItems.filter((item) => item.x >= start && item.x < end)
        .sort((a, b) => a.x - b.x).map((item) => String(item.text || "").trim()).filter(Boolean).join(" ");
      const numeric = (start, end) => {
        const values = rowItems.filter((item) => item.x >= start && item.x < end)
          .map((item) => String(item.text || "").trim())
          .filter((text) => /^[₹,+\-\u2013\u2014\s\d.]+$/.test(text) && /\d/.test(text))
          .map((text) => text.replace(/[₹,\s]/g, ""));
        if (values.length === 1 && /^\d+(?:\.0+)?$/.test(values[0])) return Number(values[0]);
        const emptyOrDash = rowItems.filter((item) => item.x >= start && item.x < end)
          .map((item) => String(item.text || "").trim()).filter(Boolean).join("").replace(/[₹,\s]/g, "");
        return values.length === 0 && (!emptyOrDash || /^[-\u2013\u2014]+$/.test(emptyOrDash)) ? 0 : NaN;
      };
      const digits = cell(120, 177).replace(/\D/g, "");
      const phone = digits.length === 10 ? `+91${digits}` : digits.length === 12 && digits.startsWith("91") ? `+${digits}` : cell(120, 177);
      const dues = Object.fromEntries(fiscalTemplate.map((column, i) => {
        const amount = numeric(column.countHeader + 10, fiscalTemplate[i + 1]?.first || 600);
        return [column.year, Number.isNaN(amount) ? 0 : amount];
      }));
      const monthLabels = Object.fromEntries(fiscalTemplate.map((column, i) => {
        const start = i ? fiscalTemplate[i - 1].countHeader + 10 : 190;
        return [column.year, rowItems.filter((item) => item.x >= start && item.x < column.countHeader &&
          /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b/i.test(item.text || ""))
          .sort((a, b) => a.x - b.x).map((item) => String(item.text || "").trim()).join(" ")];
      }));
      const arrearsMonths = numeric(580, 630);
      const record = {
        number: unit.number,
        ownerName: cell(65, 120).replace(/\s+/g, " ").trim(),
        ownerPhone: phone,
        unitType: cell(180, 200).replace(/[^VP]/gi, "").toUpperCase(),
        arrearsMonths,
        monthlyCharge: numeric(630, 678),
        arrearsAmount: numeric(678, 745),
        fiscalYearDues: dues,
        fiscalYearMonths: monthLabels,
      };
      if (Number.isNaN(record.arrearsAmount) && arrearsMonths === 0) record.arrearsAmount = 0;
      const errors = [];
      if (!record.ownerName) errors.push("owner name missing");
      if (!/^(?:\+?91[\s-]?)?[6-9]\d{9}$/.test(record.ownerPhone.replace(/[()\s-]/g, ""))) errors.push("mobile invalid");
      if (!["V", "P"].includes(record.unitType)) errors.push("type must be V or P");
      if (!Number.isSafeInteger(record.monthlyCharge) || record.monthlyCharge <= 0) errors.push("monthly charge invalid");
      if (!Number.isSafeInteger(record.arrearsMonths) || record.arrearsMonths < 0) errors.push("arrears entry invalid");
      if (!Number.isSafeInteger(record.arrearsAmount) || record.arrearsAmount < 0) errors.push("arrears invalid");
      records.push({ ...record, errors });
    });
  }
  const seen = new Set();
  records.forEach((record) => {
    const key = record.number.toLowerCase();
    if (seen.has(key)) record.errors.push("duplicate unit number");
    seen.add(key);
  });
  return records;
}
