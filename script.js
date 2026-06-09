/* ═══════════════════════════════════════════════════════════════════
   SmartHomeThnarak — script.js
   Blynk Cloud HTTP REST API Integration
   Modular · Async/Await · Error-Resilient
   ═══════════════════════════════════════════════════════════════════ */

// ────────────────────────────────────────────────────────────────────
// 1. CONFIGURATION
// ────────────────────────────────────────────────────────────────────

const CONFIG = Object.freeze({
  BLYNK_TEMPLATE_ID: "TMPL6SUC2WN5x",
  BLYNK_TEMPLATE_NAME: "Smarthome",
  BLYNK_AUTH_TOKEN: "HhLrL-zda8z87_5xXuLIxnIchmUzq6ej",
  BLYNK_URL: "https://blynk.cloud/external/api",
});

/**
 * Datastream metadata — maps each virtual pin to its UI semantics.
 * type: "switch" | "led" | "sensor" | "slider" | "alarm"
 */
const DATASTREAMS = Object.freeze({
  V0: { pin: "V0", label: "Living Room Light", type: "switch" },
  V1: { pin: "V1", label: "Bedroom Light", type: "switch" },
  V2: { pin: "V2", label: "Garage Light", type: "switch" },
  V3: { pin: "V3", label: "Door Status LED", type: "led" },
  V4: { pin: "V4", label: "Temperature Sensor", type: "sensor" },
  V5: { pin: "V5", label: "Humidity Sensor", type: "sensor" },
  V6: { pin: "V6", label: "Air Conditioner Control", type: "slider" },
  V7: { pin: "V7", label: "Security Alarm System", type: "alarm" },
});

// Gauge circumference: 2·π·52 ≈ 326.73
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * 52;

// ────────────────────────────────────────────────────────────────────
// 2. DOM CACHE
// ────────────────────────────────────────────────────────────────────

const DOM = {
  // Toggles (V0, V1, V2, V7)
  toggleV0: document.getElementById("toggle-v0"),
  toggleV1: document.getElementById("toggle-v1"),
  toggleV2: document.getElementById("toggle-v2"),
  toggleV7: document.getElementById("toggle-v7"),

  // Status labels
  statusV0: document.getElementById("status-v0"),
  statusV1: document.getElementById("status-v1"),
  statusV2: document.getElementById("status-v2"),
  statusV3: document.getElementById("status-v3"),
  statusV7: document.getElementById("status-v7"),

  // LED (V3)
  ledV3: document.getElementById("led-v3"),

  // Sensors (V4, V5)
  valueV4: document.getElementById("value-v4"),
  valueV5: document.getElementById("value-v5"),
  gaugeTemp: document.getElementById("gauge-temp"),
  gaugeHumidity: document.getElementById("gauge-humidity"),
  simulateV4: document.getElementById("simulate-v4"),
  simulateV5: document.getElementById("simulate-v5"),

  // AC Slider (V6)
  sliderV6: document.getElementById("slider-v6"),
  valueV6: document.getElementById("value-v6"),

  // Cards
  cardV0: document.getElementById("card-v0"),
  cardV1: document.getElementById("card-v1"),
  cardV2: document.getElementById("card-v2"),
  cardV3: document.getElementById("card-v3"),
  cardV7: document.getElementById("card-v7"),

  // Loaders
  loaderV0: document.getElementById("loader-v0"),
  loaderV1: document.getElementById("loader-v1"),
  loaderV2: document.getElementById("loader-v2"),
  loaderV3: document.getElementById("loader-v3"),
  loaderV4: document.getElementById("loader-v4"),
  loaderV5: document.getElementById("loader-v5"),
  loaderV6: document.getElementById("loader-v6"),
  loaderV7: document.getElementById("loader-v7"),

  // Header
  connectionBadge: document.getElementById("connection-badge"),
  headerClock: document.getElementById("header-clock"),

  // Toast
  toastContainer: document.getElementById("toast-container"),
};

// ────────────────────────────────────────────────────────────────────
// 3. BLYNK API HELPERS
// ────────────────────────────────────────────────────────────────────

/**
 * Write a value to a Blynk virtual pin.
 * @param {string} pin  – Virtual pin name, e.g. "V0"
 * @param {number|string} value – Value to write
 * @returns {Promise<boolean>} – true on success
 */
async function blynkWrite(pin, value) {
  const url = `${CONFIG.BLYNK_URL}/update?token=${CONFIG.BLYNK_AUTH_TOKEN}&${pin}=${value}`;
  try {
    const res = await fetch(url, { method: "GET" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return true;
  } catch (err) {
    console.error(`[BlynkWrite] ${pin}=${value} failed:`, err);
    return false;
  }
}

/**
 * Read the current value of a Blynk virtual pin.
 * @param {string} pin – Virtual pin name, e.g. "V0"
 * @returns {Promise<string|null>} – The pin value or null on error
 */
async function blynkRead(pin) {
  const url = `${CONFIG.BLYNK_URL}/get?token=${CONFIG.BLYNK_AUTH_TOKEN}&${pin}`;
  try {
    const res = await fetch(url, { method: "GET" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    // Blynk returns an array like ["1"] or a bare value
    return Array.isArray(data) ? data[0] : String(data);
  } catch (err) {
    console.error(`[BlynkRead] ${pin} failed:`, err);
    return null;
  }
}

// ────────────────────────────────────────────────────────────────────
// 4. UI UPDATE FUNCTIONS
// ────────────────────────────────────────────────────────────────────

/**
 * Show or hide the tiny loading overlay on a card.
 */
function setLoader(pin, active) {
  const num = pin.replace("V", "");
  const loader = DOM[`loaderV${num}`];
  if (loader) {
    loader.classList.toggle("active", active);
  }
}

/**
 * Update toggle switch UI (V0, V1, V2).
 */
function updateSwitch(pin, isOn) {
  const num = pin.replace("V", "");
  const toggle = DOM[`toggleV${num}`];
  const status = DOM[`statusV${num}`];
  const card = DOM[`cardV${num}`];

  if (toggle) toggle.checked = isOn;
  if (status) {
    status.textContent = isOn ? "ON" : "OFF";
    status.classList.toggle("on", isOn);
  }
  if (card) {
    card.classList.toggle("active-blue", isOn);
  }
}

/**
 * Update door LED indicator (V3).
 */
function updateDoorLED(isOn) {
  if (DOM.ledV3) {
    DOM.ledV3.classList.toggle("on", isOn);
    DOM.ledV3.classList.toggle("off", !isOn);
  }
  if (DOM.statusV3) {
    DOM.statusV3.textContent = isOn ? "OPEN" : "CLOSED";
    DOM.statusV3.classList.toggle("on", isOn);
  }
  if (DOM.cardV3) {
    DOM.cardV3.classList.toggle("active-green", isOn);
  }
}

/**
 * Update a sensor gauge (V4 or V5).
 * @param {"V4"|"V5"} pin
 * @param {number} value
 * @param {number} min
 * @param {number} max
 */
function updateSensorGauge(pin, value, min, max) {
  const isTemp = pin === "V4";
  const valueEl = isTemp ? DOM.valueV4 : DOM.valueV5;
  const gaugeEl = isTemp ? DOM.gaugeTemp : DOM.gaugeHumidity;

  if (valueEl) {
    valueEl.textContent = typeof value === "number" ? value.toFixed(1) : "--";
  }
  if (gaugeEl && typeof value === "number") {
    const pct = Math.max(0, Math.min(1, (value - min) / (max - min)));
    const offset = GAUGE_CIRCUMFERENCE * (1 - pct);
    gaugeEl.style.strokeDashoffset = offset;
  }
}

/**
 * Update AC slider display (V6).
 */
function updateACSlider(value) {
  const v = Math.round(Number(value));
  if (DOM.valueV6) DOM.valueV6.textContent = v;
  if (DOM.sliderV6) DOM.sliderV6.value = v;
}

/**
 * Update security alarm UI (V7).
 */
function updateAlarm(isOn) {
  if (DOM.toggleV7) DOM.toggleV7.checked = isOn;
  if (DOM.statusV7) {
    DOM.statusV7.textContent = isOn ? "ARMED" : "DISARMED";
    DOM.statusV7.classList.toggle("on", isOn);
  }
  if (DOM.cardV7) {
    DOM.cardV7.classList.toggle("active-red", isOn);
  }
}

/**
 * Update the connection badge in the header.
 */
function setConnectionStatus(isOnline) {
  const badge = DOM.connectionBadge;
  if (!badge) return;
  badge.classList.toggle("online", isOnline);
  badge.classList.toggle("offline", !isOnline);
  const icon = badge.querySelector(".badge-icon");
  const label = badge.querySelector(".badge-label");
  if (icon) icon.textContent = isOnline ? "cloud_done" : "cloud_off";
  if (label) label.textContent = isOnline ? "Online" : "Offline";
}

// ────────────────────────────────────────────────────────────────────
// 5. TOAST NOTIFICATION SYSTEM
// ────────────────────────────────────────────────────────────────────

/**
 * Show a floating toast notification.
 * @param {string} message
 * @param {"success"|"error"|"info"} type
 * @param {number} duration – ms before auto-dismiss
 */
function showToast(message, type = "info", duration = 3000) {
  const icons = { success: "check_circle", error: "error", info: "info" };
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="material-symbols-outlined">${icons[type] || "info"}</span>
    <span>${message}</span>
  `;
  DOM.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = `toast-out 0.25s var(--ease-standard) forwards`;
    toast.addEventListener("animationend", () => toast.remove());
  }, duration);
}

// ────────────────────────────────────────────────────────────────────
// 6. EVENT HANDLERS
// ────────────────────────────────────────────────────────────────────

/**
 * Generic handler for toggle switches (V0, V1, V2).
 */
async function handleSwitchToggle(pin, toggleEl) {
  const newValue = toggleEl.checked ? 1 : 0;

  // Optimistic UI update
  updateSwitch(pin, !!newValue);
  setLoader(pin, true);

  const ok = await blynkWrite(pin, newValue);
  setLoader(pin, false);

  if (ok) {
    showToast(`${DATASTREAMS[pin].label} turned ${newValue ? "ON" : "OFF"}`, "success");
  } else {
    // Revert on failure
    updateSwitch(pin, !newValue);
    toggleEl.checked = !newValue;
    showToast(`Failed to update ${DATASTREAMS[pin].label}`, "error");
  }
}

/**
 * Handler for the Security Alarm toggle (V7).
 */
async function handleAlarmToggle() {
  const newValue = DOM.toggleV7.checked ? 1 : 0;

  updateAlarm(!!newValue);
  setLoader("V7", true);

  const ok = await blynkWrite("V7", newValue);
  setLoader("V7", false);

  if (ok) {
    showToast(
      `Security alarm ${newValue ? "ARMED 🛡️" : "DISARMED"}`,
      newValue ? "error" : "info"
    );
  } else {
    updateAlarm(!newValue);
    DOM.toggleV7.checked = !newValue;
    showToast("Failed to update Security Alarm", "error");
  }
}

/**
 * Handler for the AC slider (V6) – uses debounce for smooth dragging.
 */
let acDebounceTimer = null;

function handleACSliderInput() {
  const value = DOM.sliderV6.value;
  DOM.valueV6.textContent = value;

  // Debounce the API call so we don't flood the server during drag
  clearTimeout(acDebounceTimer);
  acDebounceTimer = setTimeout(async () => {
    setLoader("V6", true);
    const ok = await blynkWrite("V6", value);
    setLoader("V6", false);

    if (ok) {
      showToast(`AC set to ${value}°C`, "success");
    } else {
      showToast("Failed to update AC", "error");
    }
  }, 400);
}

/**
 * Sensor simulation — generate a realistic random value and push to Blynk.
 * @param {"V4"|"V5"} pin
 */
async function simulateSensor(pin) {
  let value, min, max;

  if (pin === "V4") {
    // Temperature: 22.5 – 30.0 °C
    min = 0;
    max = 100;
    value = parseFloat((Math.random() * (30.0 - 22.5) + 22.5).toFixed(1));
  } else {
    // Humidity: 40.0 – 65.0 %
    min = 0;
    max = 100;
    value = parseFloat((Math.random() * (65.0 - 40.0) + 40.0).toFixed(1));
  }

  // Optimistic update
  updateSensorGauge(pin, value, min, max);
  setLoader(pin, true);

  const ok = await blynkWrite(pin, value);
  setLoader(pin, false);

  if (ok) {
    showToast(
      `${DATASTREAMS[pin].label}: ${value}${pin === "V4" ? "°C" : "%"}`,
      "success"
    );
  } else {
    updateSensorGauge(pin, null, min, max);
    showToast(`Failed to simulate ${DATASTREAMS[pin].label}`, "error");
  }
}

// ────────────────────────────────────────────────────────────────────
// 7. INITIAL STATE SYNC (Read API)
// ────────────────────────────────────────────────────────────────────

/**
 * Fetch all pin states from Blynk Cloud and sync the UI.
 * Called once on page load.
 */
/**
 * Fetch all pin states from Blynk Cloud and sync the UI.
 * Called once on page load (แก้ไข: ดึงทีละ Pin พร้อมหน่วงเวลา ป้องกันการโดนบล็อก)
 */
async function syncAllStates() {
  console.log("[SmartHomeThnarak] Syncing initial states from Blynk Cloud…");

  // Show loaders on all cards
  Object.keys(DATASTREAMS).forEach((pin) => setLoader(pin, true));

  const values = {};
  let anySuccess = false;

  // รายชื่อ Pin ทั้งหมดที่ต้องการดึงค่า
  const pins = ["V0", "V1", "V2", "V3", "V4", "V5", "V6", "V7"];

  // ใช้ for...of เพื่อดึงข้อมูลทีละตัวแบบรอ (Sequential)
  for (const pin of pins) {
    values[pin] = await blynkRead(pin);
    if (values[pin] !== null) anySuccess = true;

    // หน่วงเวลา 200 มิลลิวินาที (0.2 วินาที) ก่อนดึงตัวถัดไป ป้องกันการโดน Blynk บล็อก!
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  // ─── Switches (V0–V2) ─────────────────────────────────────────
  if (values.V0 !== null) updateSwitch("V0", Number(values.V0) === 1);
  if (values.V1 !== null) updateSwitch("V1", Number(values.V1) === 1);
  if (values.V2 !== null) updateSwitch("V2", Number(values.V2) === 1);

  // ─── Door LED (V3) ────────────────────────────────────────────
  if (values.V3 !== null) updateDoorLED(Number(values.V3) === 1);

  // ─── Sensors (V4, V5) ─────────────────────────────────────────
  if (values.V4 !== null) {
    const temp = parseFloat(values.V4);
    if (!isNaN(temp)) updateSensorGauge("V4", temp, 0, 100);
  }
  if (values.V5 !== null) {
    const hum = parseFloat(values.V5);
    if (!isNaN(hum)) updateSensorGauge("V5", hum, 0, 100);
  }

  // ─── AC Slider (V6) ───────────────────────────────────────────
  if (values.V6 !== null) {
    const ac = parseInt(values.V6, 10);
    if (!isNaN(ac)) updateACSlider(ac);
  }

  // ─── Security Alarm (V7) ──────────────────────────────────────
  if (values.V7 !== null) updateAlarm(Number(values.V7) === 1);

  // ─── Connection badge ─────────────────────────────────────────
  setConnectionStatus(anySuccess);

  // Hide all loaders
  Object.keys(DATASTREAMS).forEach((pin) => setLoader(pin, false));

  if (anySuccess) {
    showToast("Dashboard synced with Blynk Cloud", "success");
  } else {
    showToast("Unable to reach Blynk Cloud — check connection", "error", 5000);
  }

  console.log("[SmartHomeThnarak] Sync complete.", values);
}

// ────────────────────────────────────────────────────────────────────
// 8. HEADER CLOCK
// ────────────────────────────────────────────────────────────────────

function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  if (DOM.headerClock) {
    DOM.headerClock.textContent = `${hh}:${mm}:${ss}`;
  }
}

// ────────────────────────────────────────────────────────────────────
// 9. BIND EVENTS & INITIALISE
// ────────────────────────────────────────────────────────────────────

function bindEvents() {
  // Room switches
  DOM.toggleV0?.addEventListener("change", () => handleSwitchToggle("V0", DOM.toggleV0));
  DOM.toggleV1?.addEventListener("change", () => handleSwitchToggle("V1", DOM.toggleV1));
  DOM.toggleV2?.addEventListener("change", () => handleSwitchToggle("V2", DOM.toggleV2));

  // Security alarm
  DOM.toggleV7?.addEventListener("change", handleAlarmToggle);

  // AC slider
  DOM.sliderV6?.addEventListener("input", handleACSliderInput);

  // Sensor simulation buttons
  DOM.simulateV4?.addEventListener("click", () => simulateSensor("V4"));
  DOM.simulateV5?.addEventListener("click", () => simulateSensor("V5"));
}

/**
 * Application entry point.
 */
function init() {
  console.log(
    `%c[SmartHomeThnarak]%c Initialising…\n` +
    `Template: ${CONFIG.BLYNK_TEMPLATE_NAME} (${CONFIG.BLYNK_TEMPLATE_ID})`,
    "color: #8ab4f8; font-weight: bold;",
    "color: inherit;"
  );

  // Bind event handlers
  bindEvents();

  // Start header clock
  updateClock();
  setInterval(updateClock, 1000);

  // Sync UI with Blynk Cloud
  syncAllStates();

  // Periodic re-sync every 30 seconds to keep data fresh
  setInterval(syncAllStates, 30000);
}

// Launch when DOM is ready
document.addEventListener("DOMContentLoaded", init);
