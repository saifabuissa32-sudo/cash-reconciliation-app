const STORAGE_KEY = "dailyCashReconciliation.transactions.v1";
const CLOSINGS_KEY = "dailyCashReconciliation.closings.v1";

const typeLabels = {
  collection: "تحصيل من عميل",
  expense: "مصروف توصيل",
  delivered: "مبلغ مسلم للشركة",
  refund: "مرتجع للعميل",
};

const methodLabels = {
  cash: "نقدي",
  cliq: "CliQ",
  bank: "تحويل بنكي",
  card: "بطاقة",
};

const state = {
  transactions: loadJson(STORAGE_KEY, []),
  closings: loadJson(CLOSINGS_KEY, {}),
  editingReceipt: "",
};

const els = {
  dateFilter: document.querySelector("#dateFilter"),
  addBtn: document.querySelector("#addBtn"),
  demoBtn: document.querySelector("#demoBtn"),
  exportBtn: document.querySelector("#exportBtn"),
  printBtn: document.querySelector("#printBtn"),
  clearBtn: document.querySelector("#clearBtn"),
  closeDayBtn: document.querySelector("#closeDayBtn"),
  actualCash: document.querySelector("#actualCash"),
  closingNotes: document.querySelector("#closingNotes"),
  reportDate: document.querySelector("#reportDate"),
  closeStatus: document.querySelector("#closeStatus"),
  totalCollections: document.querySelector("#totalCollections"),
  totalExpenses: document.querySelector("#totalExpenses"),
  totalDelivered: document.querySelector("#totalDelivered"),
  totalRefunds: document.querySelector("#totalRefunds"),
  expectedBalance: document.querySelector("#expectedBalance"),
  differenceValue: document.querySelector("#differenceValue"),
  transactionCount: document.querySelector("#transactionCount"),
  emptyState: document.querySelector("#emptyState"),
  tbody: document.querySelector("#transactionsBody"),
  dialog: document.querySelector("#transactionDialog"),
  form: document.querySelector("#transactionForm"),
  dialogTitle: document.querySelector("#dialogTitle"),
  transactionId: document.querySelector("#transactionId"),
  transactionDateTime: document.querySelector("#transactionDateTime"),
  customerName: document.querySelector("#customerName"),
  invoiceNumber: document.querySelector("#invoiceNumber"),
  transactionType: document.querySelector("#transactionType"),
  amount: document.querySelector("#amount"),
  paymentMethod: document.querySelector("#paymentMethod"),
  notes: document.querySelector("#notes"),
  receiptImage: document.querySelector("#receiptImage"),
  receiptHint: document.querySelector("#receiptHint"),
  cancelDialogBtn: document.querySelector("#cancelDialogBtn"),
  cancelFormBtn: document.querySelector("#cancelFormBtn"),
};

init();

function init() {
  els.dateFilter.value = todayKey();
  bindEvents();
  render();
}

function bindEvents() {
  els.dateFilter.addEventListener("change", render);
  els.addBtn.addEventListener("click", () => openTransactionDialog());
  els.demoBtn.addEventListener("click", addDemoTransaction);
  els.exportBtn.addEventListener("click", exportCsv);
  els.printBtn.addEventListener("click", () => window.print());
  els.clearBtn.addEventListener("click", clearAllData);
  els.closeDayBtn.addEventListener("click", saveClosing);
  els.actualCash.addEventListener("input", renderSummaryOnly);
  els.form.addEventListener("submit", saveTransaction);
  els.cancelDialogBtn.addEventListener("click", closeDialog);
  els.cancelFormBtn.addEventListener("click", closeDialog);
  els.tbody.addEventListener("click", handleTableClick);
  els.receiptImage.addEventListener("change", handleReceiptChange);
}

function render() {
  const selectedDate = els.dateFilter.value || todayKey();
  const closing = state.closings[selectedDate];
  els.reportDate.textContent = formatDateOnly(selectedDate);
  els.actualCash.value = closing?.actualCash ?? "";
  els.closingNotes.value = closing?.notes ?? "";
  els.closeStatus.textContent = closing ? "مغلق" : "غير مغلق";

  renderTransactions();
  renderSummaryOnly();
}

function renderTransactions() {
  const rows = selectedTransactions();
  els.transactionCount.textContent = `${rows.length} حركة`;
  els.emptyState.style.display = rows.length ? "none" : "block";
  els.tbody.innerHTML = "";

  rows.forEach((transaction) => {
    const tr = document.createElement("tr");
    tr.dataset.id = transaction.id;

    const receiptCell = transaction.receipt
      ? `<a class="receipt-link" href="${transaction.receipt}" target="_blank" rel="noreferrer">عرض</a>`
      : "—";

    tr.innerHTML = `
      <td data-label="الوقت">${formatDateTime(transaction.dateTime)}</td>
      <td data-label="العميل">${escapeHtml(transaction.customerName || "—")}</td>
      <td data-label="الفاتورة">${escapeHtml(transaction.invoiceNumber || "—")}</td>
      <td data-label="النوع"><span class="type-badge">${typeLabels[transaction.type]}</span></td>
      <td data-label="المبلغ" class="amount-cell">${formatJod(transaction.amount)}</td>
      <td data-label="الدفع">${methodLabels[transaction.paymentMethod]}</td>
      <td data-label="ملاحظات">${escapeHtml(transaction.notes || "—")}</td>
      <td data-label="إيصال">${receiptCell}</td>
      <td data-label="إجراءات">
        <div class="row-actions">
          <button class="mini-btn edit" type="button" data-action="edit">تعديل</button>
          <button class="mini-btn delete" type="button" data-action="delete">حذف</button>
        </div>
      </td>
    `;
    els.tbody.appendChild(tr);
  });
}

function renderSummaryOnly() {
  const totals = calculateTotals(selectedTransactions());
  const actual = Number.parseFloat(els.actualCash.value || "0");
  const difference = actual - totals.expected;

  els.totalCollections.textContent = formatJod(totals.collection);
  els.totalExpenses.textContent = formatJod(totals.expense);
  els.totalDelivered.textContent = formatJod(totals.delivered);
  els.totalRefunds.textContent = formatJod(totals.refund);
  els.expectedBalance.textContent = formatJod(totals.expected);
  els.differenceValue.textContent = formatJod(difference);
  els.differenceValue.classList.toggle("negative", difference < 0);
  els.differenceValue.classList.toggle("positive", difference >= 0);
}

function selectedTransactions() {
  const selectedDate = els.dateFilter.value || todayKey();
  return state.transactions
    .filter((item) => item.dateTime.slice(0, 10) === selectedDate)
    .sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime));
}

function calculateTotals(rows) {
  const totals = { collection: 0, expense: 0, delivered: 0, refund: 0 };
  rows.forEach((item) => {
    totals[item.type] += Number(item.amount) || 0;
  });
  totals.expected = totals.collection - totals.expense - totals.delivered - totals.refund;
  return totals;
}

function openTransactionDialog(transaction = null) {
  els.form.reset();
  state.editingReceipt = transaction?.receipt || "";
  els.transactionId.value = transaction?.id || "";
  els.dialogTitle.textContent = transaction ? "تعديل حركة" : "إضافة حركة";
  els.transactionDateTime.value = transaction?.dateTime || nowLocalDateTime();
  els.customerName.value = transaction?.customerName || "";
  els.invoiceNumber.value = transaction?.invoiceNumber || "";
  els.transactionType.value = transaction?.type || "collection";
  els.amount.value = transaction?.amount ? Number(transaction.amount).toFixed(3) : "";
  els.paymentMethod.value = transaction?.paymentMethod || "cash";
  els.notes.value = transaction?.notes || "";
  els.receiptHint.textContent = state.editingReceipt
    ? "يوجد إيصال محفوظ. اختر صورة جديدة لاستبداله."
    : "سيتم ضغط الصورة وحفظها محليا داخل المتصفح.";
  els.dialog.showModal();
}

async function saveTransaction(event) {
  event.preventDefault();

  const amount = Number.parseFloat(els.amount.value);
  if (!Number.isFinite(amount) || amount <= 0) {
    alert("أدخل مبلغا صحيحا أكبر من صفر.");
    return;
  }

  const transaction = {
    id: els.transactionId.value || crypto.randomUUID(),
    dateTime: els.transactionDateTime.value,
    customerName: els.customerName.value.trim(),
    invoiceNumber: els.invoiceNumber.value.trim(),
    type: els.transactionType.value,
    amount: roundAmount(amount),
    paymentMethod: els.paymentMethod.value,
    notes: els.notes.value.trim(),
    receipt: state.editingReceipt,
    updatedAt: new Date().toISOString(),
  };

  const index = state.transactions.findIndex((item) => item.id === transaction.id);
  if (index >= 0) {
    state.transactions[index] = transaction;
  } else {
    state.transactions.push(transaction);
  }

  persistTransactions();
  closeDialog();
  if (transaction.dateTime.slice(0, 10) !== els.dateFilter.value) {
    els.dateFilter.value = transaction.dateTime.slice(0, 10);
  }
  render();
}

async function handleReceiptChange(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    els.receiptHint.textContent = "جار ضغط الصورة...";
    state.editingReceipt = await compressImage(file);
    els.receiptHint.textContent = "تم تجهيز الصورة للحفظ.";
  } catch (error) {
    console.error(error);
    els.receiptHint.textContent = "تعذر حفظ الصورة. جرب صورة أصغر.";
    alert("تعذر ضغط الصورة. جرب صورة أخرى أو أصغر حجما.");
  }
}

function handleTableClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = button.closest("tr").dataset.id;
  const transaction = state.transactions.find((item) => item.id === id);
  if (!transaction) return;

  if (button.dataset.action === "edit") {
    openTransactionDialog(transaction);
  }

  if (button.dataset.action === "delete") {
    const ok = confirm("هل أنت متأكد من حذف هذه الحركة؟ لا يمكن التراجع عن الحذف.");
    if (!ok) return;
    state.transactions = state.transactions.filter((item) => item.id !== id);
    persistTransactions();
    render();
  }
}

function saveClosing() {
  const selectedDate = els.dateFilter.value || todayKey();
  const actualCash = els.actualCash.value === "" ? "" : roundAmount(Number.parseFloat(els.actualCash.value));

  if (actualCash !== "" && (!Number.isFinite(actualCash) || actualCash < 0)) {
    alert("أدخل قيمة صحيحة للنقد الفعلي.");
    return;
  }

  state.closings[selectedDate] = {
    actualCash,
    notes: els.closingNotes.value.trim(),
    closedAt: new Date().toISOString(),
  };

  localStorage.setItem(CLOSINGS_KEY, JSON.stringify(state.closings));
  render();
  alert("تم حفظ إغلاق اليوم.");
}

function addDemoTransaction() {
  const selectedDate = els.dateFilter.value || todayKey();
  const nowTime = nowLocalDateTime().slice(11, 16);
  const demo = {
    id: crypto.randomUUID(),
    dateTime: `${selectedDate}T${nowTime}`,
    customerName: "عميل تجريبي",
    invoiceNumber: `DEMO-${Math.floor(Math.random() * 900 + 100)}`,
    type: "collection",
    amount: 12.75,
    paymentMethod: "cash",
    notes: "حركة تجريبية لاختبار التطبيق",
    receipt: "",
    updatedAt: new Date().toISOString(),
  };
  state.transactions.push(demo);
  persistTransactions();
  render();
}

function exportCsv() {
  const rows = selectedTransactions();
  const selectedDate = els.dateFilter.value || todayKey();
  const headers = ["التاريخ والوقت", "اسم العميل", "رقم الطلب/الفاتورة", "نوع الحركة", "المبلغ JOD", "طريقة الدفع", "ملاحظات", "يوجد إيصال"];
  const csvRows = [headers, ...rows.map((item) => [
    formatDateTime(item.dateTime),
    item.customerName,
    item.invoiceNumber,
    typeLabels[item.type],
    Number(item.amount).toFixed(3),
    methodLabels[item.paymentMethod],
    item.notes,
    item.receipt ? "نعم" : "لا",
  ])];

  const csv = "\ufeff" + csvRows.map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `daily-reconciliation-${selectedDate}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function clearAllData() {
  const ok = confirm("هل تريد مسح كل الحركات وإغلاقات الأيام؟ لا يمكن التراجع عن هذه العملية.");
  if (!ok) return;
  state.transactions = [];
  state.closings = {};
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(CLOSINGS_KEY);
  render();
}

function closeDialog() {
  els.dialog.close();
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const maxSize = 1000;
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.68));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function persistTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions));
}

function loadJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function todayKey() {
  return nowLocalDateTime().slice(0, 10);
}

function nowLocalDateTime() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function formatDateTime(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("ar-JO", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatDateOnly(value) {
  return new Intl.DateTimeFormat("ar-JO", {
    dateStyle: "full",
  }).format(new Date(`${value}T12:00:00`));
}

function formatJod(value) {
  return `${roundAmount(Number(value) || 0).toFixed(3)} د.أ`;
}

function roundAmount(value) {
  return Math.round((Number(value) || 0) * 1000) / 1000;
}

function csvCell(value) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
