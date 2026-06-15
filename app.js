let pdfjsLib = null;

async function getPdfjs() {
  if (pdfjsLib) return pdfjsLib;
  pdfjsLib = await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";
  return pdfjsLib;
}

const MAX_FILES = 5;
const MAX_FILE_SIZE = 15 * 1024 * 1024;
const MAX_PDF_PAGES = 5;

const state = {
  files: [],
  rows: [],
  processing: false,
};

const el = {
  dropZone: document.querySelector("#dropZone"),
  fileInput: document.querySelector("#fileInput"),
  fileList: document.querySelector("#fileList"),
  convertBtn: document.querySelector("#convertBtn"),
  clearBtn: document.querySelector("#clearBtn"),
  loadSampleBtn: document.querySelector("#loadSampleBtn"),
  statusPanel: document.querySelector("#statusPanel"),
  statusText: document.querySelector("#statusText"),
  statusPercent: document.querySelector("#statusPercent"),
  statusDetail: document.querySelector("#statusDetail"),
  progressBar: document.querySelector("#progressBar"),
  resultSection: document.querySelector("#resultSection"),
  previewTable: document.querySelector("#previewTable"),
  addRowBtn: document.querySelector("#addRowBtn"),
  addColumnBtn: document.querySelector("#addColumnBtn"),
  downloadXlsxBtn: document.querySelector("#downloadXlsxBtn"),
  downloadCsvBtn: document.querySelector("#downloadCsvBtn"),
};

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

function fileExt(name) {
  return name.split(".").pop()?.toUpperCase() || "FILE";
}

function isAllowedFile(file) {
  return ["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(file.type);
}

function addFiles(fileList) {
  const incoming = [...fileList];
  const accepted = [];
  const errors = [];

  for (const file of incoming) {
    if (state.files.length + accepted.length >= MAX_FILES) {
      errors.push(`파일은 최대 ${MAX_FILES}개까지 선택할 수 있습니다.`);
      break;
    }
    if (!isAllowedFile(file)) {
      errors.push(`${file.name}: 지원하지 않는 형식입니다.`);
      continue;
    }
    if (file.size > MAX_FILE_SIZE) {
      errors.push(`${file.name}: 15MB를 초과합니다.`);
      continue;
    }
    const duplicate = state.files.some((item) => item.name === file.name && item.size === file.size);
    if (!duplicate) accepted.push(file);
  }

  state.files.push(...accepted);
  renderFiles();

  if (errors.length) window.alert(errors.join("\n"));
}

function renderFiles() {
  el.fileList.innerHTML = "";
  state.files.forEach((file, index) => {
    const item = document.createElement("div");
    item.className = "file-item";
    item.innerHTML = `
      <div class="file-meta">
        <span class="file-type">${fileExt(file.name)}</span>
        <div>
          <div class="file-name"></div>
          <div class="file-size">${formatBytes(file.size)}</div>
        </div>
      </div>
      <button class="remove-file" type="button" aria-label="파일 삭제">×</button>
    `;
    item.querySelector(".file-name").textContent = file.name;
    item.querySelector(".remove-file").addEventListener("click", () => {
      state.files.splice(index, 1);
      renderFiles();
    });
    el.fileList.appendChild(item);
  });

  const hasFiles = state.files.length > 0;
  el.convertBtn.disabled = !hasFiles || state.processing;
  el.clearBtn.disabled = !hasFiles || state.processing;
}

function setProgress(percent, title, detail = "") {
  const safe = Math.max(0, Math.min(100, Math.round(percent)));
  el.statusPanel.hidden = false;
  el.progressBar.style.width = `${safe}%`;
  el.statusPercent.textContent = `${safe}%`;
  if (title) el.statusText.textContent = title;
  if (detail) el.statusDetail.textContent = detail;
}

async function imageFileToCanvas(file) {
  const bitmap = await createImageBitmap(file);
  return bitmapToPreparedCanvas(bitmap);
}

function bitmapToPreparedCanvas(bitmap) {
  const maxWidth = 2400;
  const scale = Math.min(1.8, maxWidth / bitmap.width);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  enhanceCanvas(ctx, width, height);
  bitmap.close?.();
  return canvas;
}

function enhanceCanvas(ctx, width, height) {
  const imageData = ctx.getImageData(0, 0, width, height);
  const d = imageData.data;
  const contrast = 1.18;
  for (let i = 0; i < d.length; i += 4) {
    const gray = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    const v = Math.max(0, Math.min(255, (gray - 128) * contrast + 128));
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }
  ctx.putImageData(imageData, 0, 0);
}

async function pdfFileToCanvases(file) {
  const pdfApi = await getPdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfApi.getDocument({ data }).promise;
  const count = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const canvases = [];

  for (let pageNumber = 1; pageNumber <= count; pageNumber += 1) {
    setProgress(5 + (pageNumber / count) * 10, `PDF ${pageNumber}/${count}쪽 준비 중`, file.name);
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    enhanceCanvas(ctx, canvas.width, canvas.height);
    canvases.push(canvas);
  }
  return canvases;
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function parseWordsToTable(data) {
  const words = (data.words || [])
    .filter((w) => (w.text || "").trim() && (w.confidence ?? 100) >= 20)
    .map((w) => ({
      text: w.text.trim(),
      x0: w.bbox?.x0 ?? 0,
      y0: w.bbox?.y0 ?? 0,
      x1: w.bbox?.x1 ?? 0,
      y1: w.bbox?.y1 ?? 0,
      cy: ((w.bbox?.y0 ?? 0) + (w.bbox?.y1 ?? 0)) / 2,
      height: (w.bbox?.y1 ?? 0) - (w.bbox?.y0 ?? 0),
    }));

  if (!words.length) return parseTextFallback(data.text || "");

  const lineTolerance = Math.max(9, median(words.map((w) => w.height)) * 0.7);
  const lines = [];

  words.sort((a, b) => a.cy - b.cy || a.x0 - b.x0).forEach((word) => {
    let line = lines.find((candidate) => Math.abs(candidate.cy - word.cy) <= lineTolerance);
    if (!line) {
      line = { cy: word.cy, words: [] };
      lines.push(line);
    }
    line.words.push(word);
    line.cy = line.words.reduce((sum, item) => sum + item.cy, 0) / line.words.length;
  });

  lines.sort((a, b) => a.cy - b.cy);
  const rowsWithCells = lines.map((line) => {
    const sorted = line.words.sort((a, b) => a.x0 - b.x0);
    const heights = sorted.map((w) => w.height);
    const gapThreshold = Math.max(26, median(heights) * 1.75);
    const cells = [];

    sorted.forEach((word) => {
      const prev = cells[cells.length - 1];
      if (!prev || word.x0 - prev.x1 > gapThreshold) {
        cells.push({ text: word.text, x0: word.x0, x1: word.x1 });
      } else {
        prev.text += ` ${word.text}`;
        prev.x1 = Math.max(prev.x1, word.x1);
      }
    });
    return cells;
  }).filter((cells) => cells.length);

  if (!rowsWithCells.length) return parseTextFallback(data.text || "");

  const positions = rowsWithCells.flatMap((row) => row.map((cell) => cell.x0)).sort((a, b) => a - b);
  const posGap = Math.max(45, median(words.map((w) => w.height)) * 3.2);
  const anchors = [];
  positions.forEach((x) => {
    const nearest = anchors.find((a) => Math.abs(a.value - x) <= posGap);
    if (nearest) {
      nearest.items.push(x);
      nearest.value = nearest.items.reduce((sum, n) => sum + n, 0) / nearest.items.length;
    } else {
      anchors.push({ value: x, items: [x] });
    }
  });
  anchors.sort((a, b) => a.value - b.value);

  const maxObserved = Math.max(...rowsWithCells.map((row) => row.length));
  let columnAnchors = anchors.map((a) => a.value);
  if (columnAnchors.length > Math.max(12, maxObserved * 2)) {
    columnAnchors = [...Array(maxObserved)].map((_, i) => i);
    return normalizeRows(rowsWithCells.map((row) => row.map((cell) => cell.text)), maxObserved);
  }

  const rows = rowsWithCells.map((row) => {
    const output = Array(columnAnchors.length).fill("");
    row.forEach((cell) => {
      let index = 0;
      let distance = Infinity;
      columnAnchors.forEach((anchor, i) => {
        const d = Math.abs(anchor - cell.x0);
        if (d < distance) {
          distance = d;
          index = i;
        }
      });
      output[index] = output[index] ? `${output[index]} ${cell.text}` : cell.text;
    });
    return output;
  });

  return trimEmptyColumns(rows);
}

function parseTextFallback(text) {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(/\t|\s{2,}/).map((cell) => cell.trim()).filter(Boolean));
  const width = Math.max(1, ...rows.map((row) => row.length));
  return normalizeRows(rows, width);
}

function normalizeRows(rows, width) {
  return rows.map((row) => [...row, ...Array(Math.max(0, width - row.length)).fill("")]);
}

function trimEmptyColumns(rows) {
  if (!rows.length) return [[""]];
  const width = Math.max(...rows.map((row) => row.length));
  const normalized = normalizeRows(rows, width);
  const keep = [...Array(width)].map((_, col) => normalized.some((row) => (row[col] || "").trim()));
  const result = normalized.map((row) => row.filter((_, col) => keep[col]));
  return result.length ? result : [[""]];
}

function mergeTables(tables) {
  const nonEmpty = tables.filter((table) => table?.length);
  if (!nonEmpty.length) return [[""]];
  const maxCols = Math.max(...nonEmpty.flatMap((table) => table.map((row) => row.length)));
  const merged = [];
  nonEmpty.forEach((table, index) => {
    if (index > 0) merged.push(Array(maxCols).fill(""));
    table.forEach((row) => merged.push([...row, ...Array(maxCols - row.length).fill("")]));
  });
  return trimEmptyColumns(merged);
}

async function processFiles() {
  if (!state.files.length || state.processing) return;
  state.processing = true;
  renderFiles();
  el.resultSection.hidden = true;

  let worker;
  try {
    setProgress(1, "문자 인식 엔진을 준비하고 있습니다", "첫 실행은 한국어 학습 데이터를 내려받아 조금 더 걸릴 수 있습니다.");
    if (!window.Tesseract) throw new Error("문자 인식 라이브러리를 불러오지 못했습니다.");
    worker = await Tesseract.createWorker("kor+eng", 1, {
      logger: (m) => {
        if (typeof m.progress === "number") {
          const base = 15;
          const dynamic = Math.min(70, m.progress * 70);
          setProgress(base + dynamic, "표 안의 문자를 읽고 있습니다", m.status || "문서를 분석하고 있습니다.");
        }
      },
    });

    const allTables = [];
    let totalUnits = 0;
    const preparedFiles = [];

    for (const file of state.files) {
      if (file.type === "application/pdf") {
        const canvases = await pdfFileToCanvases(file);
        totalUnits += canvases.length;
        preparedFiles.push({ file, canvases });
      } else {
        const canvas = await imageFileToCanvas(file);
        totalUnits += 1;
        preparedFiles.push({ file, canvases: [canvas] });
      }
    }

    let doneUnits = 0;
    for (const prepared of preparedFiles) {
      for (let i = 0; i < prepared.canvases.length; i += 1) {
        const canvas = prepared.canvases[i];
        const unitLabel = prepared.canvases.length > 1 ? `${prepared.file.name} ${i + 1}쪽` : prepared.file.name;
        setProgress(15 + (doneUnits / totalUnits) * 70, "표 안의 문자를 읽고 있습니다", unitLabel);
        const result = await worker.recognize(canvas);
        allTables.push(parseWordsToTable(result.data));
        doneUnits += 1;
      }
    }

    setProgress(92, "행과 열을 정리하고 있습니다", "인식한 글자의 위치를 기준으로 표 구조를 만들고 있습니다.");
    state.rows = mergeTables(allTables);
    renderTable();
    setProgress(100, "변환이 완료되었습니다", "표를 확인한 뒤 필요한 셀을 수정하고 내려받으세요.");
    el.resultSection.hidden = false;
    el.resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    console.error(error);
    setProgress(0, "변환하지 못했습니다", "파일 상태나 인터넷 연결을 확인한 뒤 다시 시도해 주세요.");
    window.alert(`변환 중 오류가 발생했습니다.\n${error?.message || error}`);
  } finally {
    await worker?.terminate?.();
    state.processing = false;
    renderFiles();
  }
}

function renderTable() {
  el.previewTable.innerHTML = "";
  const rows = state.rows.length ? state.rows : [[""]];
  rows.forEach((row, rowIndex) => {
    const tr = document.createElement("tr");
    row.forEach((value, colIndex) => {
      const td = document.createElement("td");
      td.contentEditable = "true";
      td.spellcheck = false;
      td.textContent = value;
      td.addEventListener("input", () => {
        state.rows[rowIndex][colIndex] = td.textContent.trim();
      });
      tr.appendChild(td);
    });
    el.previewTable.appendChild(tr);
  });
}

function syncTableFromDom() {
  state.rows = [...el.previewTable.rows].map((tr) => [...tr.cells].map((td) => td.textContent.trim()));
}

function addRow() {
  syncTableFromDom();
  const width = Math.max(1, state.rows[0]?.length || 1);
  state.rows.push(Array(width).fill(""));
  renderTable();
}

function addColumn() {
  syncTableFromDom();
  if (!state.rows.length) state.rows = [[""]];
  state.rows = state.rows.map((row) => [...row, ""]);
  renderTable();
}

function downloadXlsx() {
  if (!window.XLSX) {
    window.alert("엑셀 생성 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.");
    return;
  }
  syncTableFromDom();
  const worksheet = XLSX.utils.aoa_to_sheet(state.rows);
  worksheet["!cols"] = [...Array(Math.max(...state.rows.map((r) => r.length)))].map((_, col) => ({
    wch: Math.min(45, Math.max(10, ...state.rows.map((row) => String(row[col] || "").length + 2))),
  }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "변환 결과");
  XLSX.writeFileXLSX(workbook, `바로엑셀_${new Date().toISOString().slice(0, 10)}.xlsx`, { compression: true });
}

function downloadCsv() {
  syncTableFromDom();
  const csv = state.rows.map((row) => row.map((value) => {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  }).join(",")).join("\r\n");
  const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `바로엑셀_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function loadSample() {
  state.rows = [
    ["품목", "수량", "단가", "금액"],
    ["A4 복사용지", "10", "5,200", "52,000"],
    ["중성펜", "24", "1,200", "28,800"],
    ["파일 홀더", "15", "2,100", "31,500"],
    ["합계", "", "", "112,300"],
  ];
  renderTable();
  el.resultSection.hidden = false;
  el.resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function clearAll() {
  state.files = [];
  state.rows = [];
  el.fileInput.value = "";
  el.fileList.innerHTML = "";
  el.statusPanel.hidden = true;
  el.resultSection.hidden = true;
  renderFiles();
}

el.dropZone.addEventListener("click", () => el.fileInput.click());
el.dropZone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    el.fileInput.click();
  }
});
el.fileInput.addEventListener("change", (event) => addFiles(event.target.files));

["dragenter", "dragover"].forEach((type) => {
  el.dropZone.addEventListener(type, (event) => {
    event.preventDefault();
    el.dropZone.classList.add("is-dragover");
  });
});
["dragleave", "drop"].forEach((type) => {
  el.dropZone.addEventListener(type, (event) => {
    event.preventDefault();
    el.dropZone.classList.remove("is-dragover");
  });
});
el.dropZone.addEventListener("drop", (event) => addFiles(event.dataTransfer.files));

el.convertBtn.addEventListener("click", processFiles);
el.clearBtn.addEventListener("click", clearAll);
el.loadSampleBtn.addEventListener("click", loadSample);
el.addRowBtn.addEventListener("click", addRow);
el.addColumnBtn.addEventListener("click", addColumn);
el.downloadXlsxBtn.addEventListener("click", downloadXlsx);
el.downloadCsvBtn.addEventListener("click", downloadCsv);
