// 1. Dark Mode & Navigasi
const body = document.body;
const themeToggle = document.getElementById("theme-toggle");
const themeIcon = themeToggle.querySelector("i");
const hamburger = document.getElementById("hamburger");
const navLinks = document.querySelector(".nav-links");

themeToggle.addEventListener("click", () => {
  body.classList.toggle("light-mode");
  themeIcon.classList.replace(body.classList.contains("light-mode") ? "bx-moon" : "bx-sun", body.classList.contains("light-mode") ? "bx-sun" : "bx-moon");
});

hamburger.addEventListener("click", () => {
  navLinks.classList.toggle("active");
});

// 1b. Active Nav Indicator — Scroll Spy
(function setupScrollSpy() {
  const sections = ["hero", "cara-kerja", "dashboard", "ekonomi", "dampak", "edukasi"];
  const navAnchors = document.querySelectorAll(".nav-links a");

  function updateActiveNav() {
    let currentId = "";
    sections.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      if (top <= 120) currentId = id;
    });
    navAnchors.forEach((a) => {
      const href = a.getAttribute("href").replace("#", "");
      a.classList.toggle("active-link", href === currentId);
    });
  }

  window.addEventListener("scroll", updateActiveNav, { passive: true });
  updateActiveNav();
})();

// 2. Typewriter Effect
const words = ["Internet of Things", "Ketahanan Pangan", "Petani Modern"];
let i = 0,
  timer;
function typingEffect() {
  let word = words[i].split("");
  var loopTyping = function () {
    if (word.length > 0) {
      document.getElementById("typewriter-text").innerHTML += word.shift();
    } else {
      setTimeout(deletingEffect, 2000);
      return false;
    }
    timer = setTimeout(loopTyping, 100);
  };
  loopTyping();
}
function deletingEffect() {
  let word = words[i].split("");
  var loopDeleting = function () {
    if (word.length > 0) {
      word.pop();
      document.getElementById("typewriter-text").innerHTML = word.join("");
    } else {
      i = words.length > i + 1 ? i + 1 : 0;
      typingEffect();
      return false;
    }
    timer = setTimeout(loopDeleting, 50);
  };
  loopDeleting();
}
typingEffect();

// 3. Sensor Lahan, Pompa, Grafik, Log
const slider = document.getElementById("moisture-slider");
const moistureValue = document.getElementById("moisture-value");
const soilStatus = document.getElementById("soil-status");
const pumpStatus = document.getElementById("pump-status");
const pumpIndicator = document.getElementById("pump-indicator");
const btnSim = document.getElementById("btn-sim");
const chartLine = document.getElementById("chart-line");
const logList = document.getElementById("log-list");
const modeAuto = document.getElementById("mode-auto");
const modeManual = document.getElementById("mode-manual");
const manualRow = document.getElementById("manual-row");
const togglePompa = document.getElementById("toggle-pompa");
const pumpHint = document.getElementById("pump-hint");

const BATAS_ON = 40; // pompa menyala di bawah ini
const BATAS_OFF = 50; // pompa mati setelah mencapai ini (histeresis)
const MAX_POINTS = 30;
let moisture = 65;
let pumpOn = false;
let pumpMode = "auto";
let history = [moisture];
let simTimer = null;
let lastZone = "";

function clock() {
  return new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).replace(/\./g, ":");
}

function addLog(text, type = "info") {
  const li = document.createElement("li");
  li.className = "log-" + type;
  const t = document.createElement("time");
  t.textContent = clock();
  li.append(t, " " + text);
  logList.prepend(li);
  while (logList.children.length > 40) logList.lastChild.remove();
}

function drawChart() {
  const step = 400 / (MAX_POINTS - 1);
  chartLine.setAttribute("points", history.map((v, k) => (k * step).toFixed(1) + "," + (140 - v * 1.4).toFixed(1)).join(" "));
}

function renderPump() {
  if (pumpOn) {
    pumpStatus.innerText = pumpMode === "auto" ? "MENYALA OTOMATIS" : "MENYALA MANUAL";
    pumpStatus.style.color = "#10b981";
    pumpIndicator.style.textShadow = "0 0 15px rgba(16, 185, 129, 0.5)";
  } else {
    pumpStatus.innerText = "MATI";
    pumpStatus.style.color = "#a1a1aa";
    pumpIndicator.style.textShadow = "none";
  }
  togglePompa.checked = pumpOn;
}

function setPump(on, reason, type) {
  if (on === pumpOn) return;
  pumpOn = on;
  renderPump();
  addLog(reason, type);
}

function renderSoil() {
  moistureValue.innerText = Math.round(moisture) + "%";
  slider.value = moisture;
  let zone, text, color;
  if (moisture < BATAS_ON) { zone = "kering"; text = "Kering (Bahaya)"; color = "#ef4444"; }
  else if (moisture <= 75) { zone = "cukup"; text = "Air Cukup"; color = "#34d399"; }
  else { zone = "basah"; text = "Terlalu Basah"; color = "#3b82f6"; }
  soilStatus.innerText = text;
  soilStatus.style.color = color;
  if (zone !== lastZone && lastZone !== "") addLog("Kelembapan " + Math.round(moisture) + "%: tanah " + text.toLowerCase() + ".", zone === "cukup" ? "info" : "warn");
  lastZone = zone;
}

// Keputusan sistem. Hanya berlaku di mode otomatis.
function decide() {
  const m = Math.round(moisture);
  if (pumpMode === "auto") {
    if (!pumpOn && m < BATAS_ON) setPump(true, "Pompa menyala otomatis karena kelembapan " + m + "%.", "ok");
    else if (pumpOn && m >= BATAS_OFF) setPump(false, "Pompa mati otomatis, kelembapan sudah " + m + "%.", "ok");
  } else if (pumpOn && m > 75) {
    addLog("Peringatan: pompa manual masih menyala padahal tanah sudah basah (" + m + "%).", "warn");
  }
}

function setMoisture(v) {
  moisture = Math.max(0, Math.min(100, v));
  history.push(moisture);
  if (history.length > MAX_POINTS) history.shift();
  renderSoil();
  decide();
  drawChart();
}

slider.addEventListener("input", (e) => {
  if (simTimer) stopSim("Simulasi dihentikan: slider digeser manual.");
  setMoisture(parseInt(e.target.value));
});

// Simulasi otomatis: tanah mengering pelan, naik saat pompa menyala
function tickSim() {
  const noise = (Math.random() - 0.5) * 1.5;
  setMoisture(moisture + (pumpOn ? 3 : -1.8) + noise);
}
function startSim() {
  simTimer = setInterval(tickSim, 1200);
  btnSim.classList.add("running");
  btnSim.innerHTML = '<i class="bx bx-pause"></i> <span>Hentikan Simulasi</span>';
  addLog("Simulasi otomatis dimulai.");
}
function stopSim(msg) {
  clearInterval(simTimer);
  simTimer = null;
  btnSim.classList.remove("running");
  btnSim.innerHTML = '<i class="bx bx-play"></i> <span>Simulasi Otomatis</span>';
  addLog(msg || "Simulasi otomatis dihentikan.");
}
btnSim.addEventListener("click", () => (simTimer ? stopSim() : startSim()));

// Mode pompa
function setMode(mode) {
  if (mode === pumpMode) return;
  pumpMode = mode;
  modeAuto.classList.toggle("active", mode === "auto");
  modeManual.classList.toggle("active", mode === "manual");
  manualRow.hidden = mode === "auto";
  pumpHint.innerText = mode === "auto" ? "Otomatis: menyala saat tanah < 40%, mati setelah ≥ 50%." : "Manual: sistem tidak akan menyalakan atau mematikan pompa. Anda yang mengendalikan.";
  addLog("Mode pompa diubah ke " + (mode === "auto" ? "Otomatis" : "Manual") + ".");
  renderPump();
  decide();
}
modeAuto.addEventListener("click", () => setMode("auto"));
modeManual.addEventListener("click", () => setMode("manual"));
togglePompa.addEventListener("change", function () {
  if (pumpMode !== "manual") return;
  const on = this.checked;
  this.checked = pumpOn;
  setPump(on, "Pompa " + (on ? "dinyalakan" : "dimatikan") + " manual (kelembapan " + Math.round(moisture) + "%).", "manual");
});
document.getElementById("btn-clear-log").addEventListener("click", () => (logList.innerHTML = ""));

renderSoil();
drawChart();
addLog("Sistem siap. Kelembapan awal " + moisture + "%.");

// 4. Kontrol Manual
function bindToggle(id, statusId, label, onText) {
  const el = document.getElementById(id);
  const st = document.getElementById(statusId);
  el.addEventListener("change", function () {
    st.innerText = this.checked ? onText : "Status: Mati";
    st.style.color = this.checked ? "#10b981" : "var(--text-sec)";
    addLog(label + (this.checked ? " dinyalakan." : " dimatikan."), "manual");
  });
}
bindToggle("toggle-uv", "status-uv", "Lampu UV", "Status: Menyala Aktif");
bindToggle("toggle-pupuk", "status-pupuk", "Penyemprot pupuk", "Status: Sedang Menyemprot...");

// 5. Kalkulator Laba Panen
const DEFAULT_TANAMAN = {
  kopi: { hasil: 1000, harga: 45000, biaya: 20000000 },
  lada: { hasil: 1000, harga: 60000, biaya: 25000000 },
};
const selectTanaman = document.getElementById("jenis-tanaman");
const inputLuas = document.getElementById("luas-lahan");
const inputHasil = document.getElementById("hasil-ha");
const inputHarga = document.getElementById("harga-kg");
const inputBiaya = document.getElementById("biaya-ha");
const hasilKalkulator = document.getElementById("hasil-kalkulator");
const rp = (n) => (n < 0 ? "-Rp " : "Rp ") + Math.abs(Math.round(n)).toLocaleString("id-ID");

function isiDefault() {
  const d = DEFAULT_TANAMAN[selectTanaman.value];
  inputHasil.value = d.hasil;
  inputHarga.value = d.harga;
  inputBiaya.value = d.biaya;
}
selectTanaman.addEventListener("change", isiDefault);
isiDefault();

document.getElementById("btn-hitung").addEventListener("click", () => {
  const luas = parseFloat(inputLuas.value);
  const hasil = parseFloat(inputHasil.value);
  const harga = parseFloat(inputHarga.value);
  const biaya = parseFloat(inputBiaya.value);
  if (!luas || luas <= 0 || !(hasil >= 0) || !(harga >= 0) || !(biaya >= 0)) {
    hasilKalkulator.innerText = "Lengkapi semua kolom dengan angka yang benar";
    hasilKalkulator.style.color = "#ef4444";
    hasilKalkulator.style.webkitTextFillColor = "#ef4444";
    return;
  }
  const pendapatan = luas * hasil * harga;
  const totalBiaya = luas * biaya;
  const laba = pendapatan - totalBiaya;
  document.getElementById("out-pendapatan").innerText = rp(pendapatan);
  document.getElementById("out-biaya").innerText = rp(totalBiaya);
  hasilKalkulator.innerText = rp(laba);
  hasilKalkulator.style.webkitTextFillColor = "";
  hasilKalkulator.style.color = "";
  hasilKalkulator.classList.toggle("rugi", laba < 0);
});

// 6. Accordion
const accordions = document.querySelectorAll(".accordion-header");
accordions.forEach((acc) => {
  acc.addEventListener("click", function () {
    this.parentElement.classList.toggle("active");
    let content = this.nextElementSibling;
    if (content.style.maxHeight) {
      content.style.maxHeight = null;
    } else {
      content.style.maxHeight = content.scrollHeight + "px";
    }
  });
});

// 7. Animasi Scroll (reveal sections)
function reveal() {
  var reveals = document.querySelectorAll(".reveal");
  for (var i = 0; i < reveals.length; i++) {
    var windowHeight = window.innerHeight;
    var elementTop = reveals[i].getBoundingClientRect().top;
    if (elementTop < windowHeight - 50) {
      reveals[i].classList.add("active");
    }
  }
}
window.addEventListener("scroll", reveal);
reveal();

// 8. Statistik Dampak — Counter Animasi + Stagger Cards + Progress Bar
function animateCounter(el) {
  const target = parseInt(el.dataset.target, 10);
  const suffix = el.dataset.suffix || "";
  const duration = 1800;
  const start = performance.now();

  function easeOutExpo(t) {
    return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  function step(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const value = Math.floor(easeOutExpo(progress) * target);
    el.textContent = value + suffix;
    if (progress < 1) requestAnimationFrame(step);
    else el.textContent = target + suffix;
  }
  requestAnimationFrame(step);
}

function animateBars(section) {
  section.querySelectorAll(".stat-bar-fill").forEach((bar) => {
    const targetWidth = bar.style.width;
    bar.style.width = "0%";
    setTimeout(() => { bar.style.width = targetWidth; }, 100);
  });
}

const statObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      // Reveal tiap card satu per satu (stagger)
      const cards = entry.target.querySelectorAll(".reveal-stat");
      cards.forEach((card) => card.classList.add("active"));

      // Jalankan counter & progress bar
      entry.target.querySelectorAll(".counter").forEach(animateCounter);
      animateBars(entry.target);

      statObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.15 });

const dampakSection = document.getElementById("dampak");
if (dampakSection) statObserver.observe(dampakSection);

// 9. Scroll Progress Bar
const scrollBar = document.getElementById("scroll-progress");
function updateScrollProgress() {
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
  if (scrollBar) scrollBar.style.width = pct + "%";
}
window.addEventListener("scroll", updateScrollProgress, { passive: true });
updateScrollProgress();

// 10. Back to Top Button
const backToTopBtn = document.getElementById("back-to-top");
function handleBackToTop() {
  if (!backToTopBtn) return;
  if (window.scrollY > 300) {
    backToTopBtn.classList.add("visible");
  } else {
    backToTopBtn.classList.remove("visible");
  }
}
if (backToTopBtn) {
  backToTopBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}
window.addEventListener("scroll", handleBackToTop, { passive: true });
handleBackToTop();

