// Same bill formula as the backend (resguru/src/utils/bill-math.js). The
// backend recomputes subtotal/vat/total/remainPaid on every price change, so
// the web only uses this to show live numbers before saving; keep both files
// in step.
//
//   subtotal   = room + water + electric + communal + other
//   vat        = (water + electric + communal + other) * vatRate / 100
//                (room rent and carried-over debt carry NO VAT)
//   total      = subtotal + vat + carriedDebt
//   remainPaid = debtMovedToNextBill ? 0 : max(0, total - paid)
//
// allocatePayment() is the one rule for splitting a payment over a bill's lines
// (old debt, room, water, electric, communal, other, VAT, in that order); the
// approve-payment popup previews it and the backend records it.

export const PRICE_FIELDS = [
  "roomPrice",
  "waterPrice",
  "electricPrice",
  "communalPrice",
  "otherPrice",
];

// Charges that carry VAT: everything except room rent (and carried-over debt).
export const VAT_FIELDS = ["waterPrice", "electricPrice", "communalPrice", "otherPrice"];

// Payment order, the counter that records how much of a line is paid, and its label.
export const PAY_LINES = [
  { key: "carried", price: "carriedDebt", paid: "paidCarried", label: "ยอดค้างยกมา (หนี้เก่า)" },
  { key: "room", price: "roomPrice", paid: "paidRoom", label: "ค่าห้อง" },
  { key: "water", price: "waterPrice", paid: "paidWater", label: "ค่าน้ำ" },
  { key: "electric", price: "electricPrice", paid: "paidElectric", label: "ค่าไฟ" },
  { key: "communal", price: "communalPrice", paid: "paidCommunalPrice", label: "ค่าส่วนกลาง" },
  { key: "other", price: "otherPrice", paid: "paidOtherPrice", label: "ค่าอื่นๆ" },
  { key: "vat", price: "vat", paid: "paidVat", label: "ภาษีมูลค่าเพิ่ม (VAT)" },
];

export function toMoney(value) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

// No vat_rate set = no VAT (same as the backend).
export function getVatRate(buildingAttributes) {
  const rate = Number(buildingAttributes && buildingAttributes.vat_rate);
  return Number.isFinite(rate) && rate > 0 ? rate : 0;
}

export function computeBillTotals(bill, vatRate) {
  const subtotal = toMoney(
    PRICE_FIELDS.reduce((sum, field) => sum + toMoney(bill[field]), 0)
  );
  const vatBase = toMoney(
    VAT_FIELDS.reduce((sum, field) => sum + toMoney(bill[field]), 0)
  );
  const vat = toMoney((vatBase * (Number(vatRate) || 0)) / 100);
  const total = toMoney(subtotal + vat + toMoney(bill.carriedDebt));
  const remainPaid = bill.debtMovedToNextBill
    ? 0
    : toMoney(Math.max(0, total - toMoney(bill.paid)));
  return { subtotal, vat, total, remainPaid };
}

// What is still owed on a stored bill (0 when its debt moved to a newer bill).
export function billOwed(bill) {
  if (!bill || bill.debtMovedToNextBill) return 0;
  return toMoney(Math.max(0, toMoney(bill.total) - toMoney(bill.paid)));
}

// Still owed per line, in PAY_LINES order: price minus the paid counter, trimmed /
// topped up so the lines add up to what the bill really still owes (billOwed). Bills
// part-paid before the counters covered old debt and VAT can disagree; the excess is
// taken off the LAST lines (VAT, other, ...) and a shortfall is put on "other".
export function lineOwed(bill) {
  const remaining = billOwed(bill);
  const owed = {};
  let sum = 0;
  PAY_LINES.forEach((line) => {
    owed[line.key] = toMoney(
      Math.max(0, toMoney(bill[line.price]) - toMoney(bill[line.paid]))
    );
    sum = toMoney(sum + owed[line.key]);
  });
  let excess = toMoney(sum - remaining);
  for (let i = PAY_LINES.length - 1; i >= 0 && excess > 0; i -= 1) {
    const key = PAY_LINES[i].key;
    const cut = Math.min(owed[key], excess);
    owed[key] = toMoney(owed[key] - cut);
    excess = toMoney(excess - cut);
  }
  if (sum < remaining) owed.other = toMoney(owed.other + (remaining - sum));
  return owed;
}

// Splits `amount` over one bill: amount applied per line, the total applied, what
// is left over (more than the bill owed) and what was owed per line before.
export function allocatePayment(bill, amount) {
  const owed = lineOwed(bill);
  let rest = Math.max(0, toMoney(amount));
  const lines = {};
  let applied = 0;
  PAY_LINES.forEach((line) => {
    const part = Math.min(rest, owed[line.key]);
    lines[line.key] = toMoney(part);
    rest = toMoney(rest - part);
    applied = toMoney(applied + part);
  });
  return { lines, applied, leftover: rest, owed };
}
