const STORAGE_KEY = "work_notes_v1";

function nowISO() { return new Date().toISOString(); }
function uid() { return Math.random().toString(16).slice(2) + "-" + Date.now().toString(16); }

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return { models: ["Little Italy", "RA Success", "BRIDGE Scanner"], entries: [] };
  }
  try { return JSON.parse(raw); } catch { return { models: [], entries: [] }; }
}
function saveState(state) { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }

function formatDT(iso) {
  const d = new Date(iso);
  return d.toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" });
}
function escapeCSV(s) {
  const str = String(s ?? "");
  if (/[",\n]/.test(str)) return `"${str.replaceAll('"', '""')}"`;
  return str;
}
function normalize(s) { return String(s ?? "").trim(); }

const state = loadState();

// UI refs
const tabs = document.querySelectorAll(".tab");
const tabAdd = document.getElementById("tab-add");
const tabHistory = document.getElementById("tab-history");
const tabModels = document.getElementById("tab-models");

const modelSelect = document.getElementById("modelSelect");
const addModelBtn = document.getElementById("addModelBtn");
const addModelBtn2 = document.getElementById("addModelBtn2");

const colorInput = document.getElementById("colorInput");
const sizeInput = document.getElementById("sizeInput");
const qtyInput = document.getElementById("qtyInput");
const noteInput = document.getElementById("noteInput");

const saveBtn = document.getElementById("saveBtn");
const clearBtn = document.getElementById("clearBtn");
const toast = document.getElementById("toast");

const historyList = document.getElementById("historyList");
const modelsList = document.getElementById("modelsList");

const searchInput = document.getElementById("searchInput");
const filterModelSelect = document.getElementById("filterModelSelect");
const filterSizeInput = document.getElementById("filterSizeInput");
const summaryBox = document.getElementById("summaryBox");

const exportBtn = document.getElementById("exportBtn");
const wipeBtn = document.getElementById("wipeBtn");

function showToast(msg) {
  toast.textContent = msg;
  setTimeout(() => { if (toast.textContent === msg) toast.textContent = ""; }, 1800);
}

function switchTab(key) {
  tabs.forEach(t => t.classList.toggle("active", t.dataset.tab === key));
  tabAdd.classList.toggle("hidden", key !== "add");
  tabHistory.classList.toggle("hidden", key !== "history");
  tabModels.classList.toggle("hidden", key !== "models");
  if (key === "history") renderHistory();
  if (key === "models") renderModels();
}
tabs.forEach(t => t.addEventListener("click", () => switchTab(t.dataset.tab)));

function renderModelsSelects() {
  const models = [...state.models].sort((a,b) => a.localeCompare(b, "ru"));
  modelSelect.innerHTML = models.map(m => `<option value="${m}">${m}</option>`).join("");
  filterModelSelect.innerHTML = `<option value="">Все модели</option>` + models.map(m => `<option value="${m}">${m}</option>`).join("");
}

function addModelFlow() {
  const name = prompt("Введите название модели (например: Little Italy Jacket):");
  if (!name) return;
  const clean = normalize(name);
  if (!clean) return;
  const exists = state.models.some(m => m.toLowerCase() === clean.toLowerCase());
  if (exists) { alert("Такая модель уже есть 🙂"); return; }
  state.models.push(clean);
  saveState(state);
  renderModelsSelects();
  modelSelect.value = clean;
  showToast("Модель добавлена ✅");
}
addModelBtn.addEventListener("click", addModelFlow);
addModelBtn2.addEventListener("click", addModelFlow);

function clearForm() {
  colorInput.value = "";
  sizeInput.value = "";
  qtyInput.value = "";
  noteInput.value = "";
}
clearBtn.addEventListener("click", clearForm);

saveBtn.addEventListener("click", () => {
  const model = modelSelect.value;
  const color = normalize(colorInput.value);
  const size = normalize(sizeInput.value);
  const qty = Number(qtyInput.value);
  const note = normalize(noteInput.value);

  if (!model) return alert("Выбери модель");
  if (!color) return alert("Введите цвет");
  if (!size) return alert("Введите размер");
  if (!Number.isFinite(qty) || qty <= 0) return alert("Введите количество (больше 0)");

  const entry = { id: uid(), createdAt: nowISO(), model, color, size, qty, note };
  state.entries.unshift(entry);
  saveState(state);
  clearForm();
  showToast("Сохранено ✍️✅");
});

function matches(entry, q, modelFilter, sizeFilter) {
  if (modelFilter && entry.model !== modelFilter) return false;
  if (sizeFilter && entry.size.toLowerCase() !== sizeFilter.toLowerCase()) return false;
  if (!q) return true;
  const hay = [entry.model, entry.color, entry.size, entry.note, entry.qty].join(" ").toLowerCase();
  return hay.includes(q.toLowerCase());
}
function calcSummary(filtered) {
  const totalQty = filtered.reduce((s,e) => s + (Number(e.qty) || 0), 0);
  const uniqueModels = new Set(filtered.map(e => e.model)).size;
  const uniqueSizes = new Set(filtered.map(e => e.size)).size;
  return { totalQty, uniqueModels, uniqueSizes, count: filtered.length };
}

function renderHistory() {
  const q = normalize(searchInput.value);
  const modelFilter = filterModelSelect.value;
  const sizeFilter = normalize(filterSizeInput.value);

  const filtered = state.entries.filter(e => matches(e, q, modelFilter, sizeFilter));
  const s = calcSummary(filtered);

  summaryBox.textContent = `Записей: ${s.count} | Сумма: ${s.totalQty} шт | Моделей: ${s.uniqueModels} | Размеров: ${s.uniqueSizes}`;
  historyList.innerHTML = "";

  if (filtered.length === 0) {
    historyList.innerHTML = `<div class="item">Пока пусто. Добавь первую запись во вкладке “Добавить”.</div>`;
    return;
  }

  for (const e of filtered) {
    const el = document.createElement("div");
    el.className = "item";
    el.innerHTML = `
      <div class="meta">
        <div>${formatDT(e.createdAt)}</div>
        <button class="btn danger" data-del="${e.id}" type="button">Удалить</button>
      </div>
      <div class="main">
        <div class="row" style="flex-wrap:wrap">
          <span class="badge">📦 ${e.model}</span>
          <span class="badge">🎨 ${e.color}</span>
          <span class="badge">📏 ${e.size}</span>
          ${e.note ? `<span class="badge">💬 ${e.note}</span>` : ""}
        </div>
        <div class="qty">${e.qty} шт</div>
      </div>
    `;
    historyList.appendChild(el);
  }

  historyList.querySelectorAll("[data-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del");
      if (!confirm("Удалить эту запись?")) return;
      state.entries = state.entries.filter(x => x.id !== id);
      saveState(state);
      renderHistory();
    });
  });
}

searchInput.addEventListener("input", renderHistory);
filterModelSelect.addEventListener("change", renderHistory);
filterSizeInput.addEventListener("input", renderHistory);

function renderModels() {
  modelsList.innerHTML = "";
  const models = [...state.models].sort((a,b) => a.localeCompare(b, "ru"));
  if (models.length === 0) {
    modelsList.innerHTML = `<div class="item">Нет моделей. Нажми “Добавить модель”.</div>`;
    return;
  }
  for (const m of models) {
    const el = document.createElement("div");
    el.className = "item";
    el.innerHTML = `
      <div class="row between">
        <div class="badge">📦 ${m}</div>
        <button class="btn danger" data-del-model="${m}" type="button">Удалить</button>
      </div>
      <div class="hint">Удаление модели не удаляет старые записи, но модель исчезнет из выбора.</div>
    `;
    modelsList.appendChild(el);
  }

  modelsList.querySelectorAll("[data-del-model]").forEach(btn => {
    btn.addEventListener("click", () => {
      const name = btn.getAttribute("data-del-model");
      const used = state.entries.some(e => e.model === name);
      const msg = used ? "Эта модель встречается в истории. Удалить всё равно?" : "Удалить модель?";
      if (!confirm(msg)) return;
      state.models = state.models.filter(x => x !== name);
      saveState(state);
      renderModelsSelects();
      renderModels();
    });
  });
}

exportBtn.addEventListener("click", () => {
  const header = ["Дата", "Модель", "Цвет", "Размер", "Количество", "Комментарий"];
  const rows = state.entries.map(e => ([
    formatDT(e.createdAt),
    e.model,
    e.color,
    e.size,
    e.qty,
    e.note ?? ""
  ]));

  const csv = [header, ...rows].map(r => r.map(escapeCSV).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "work-notes.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

wipeBtn.addEventListener("click", () => {
  if (!confirm("Очистить всю историю? Это нельзя отменить.")) return;
  state.entries = [];
  saveState(state);
  renderHistory();
});

// init
renderModelsSelects();
switchTab("add");
