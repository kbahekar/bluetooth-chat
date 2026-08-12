/**
 * BlueLink — Web Bluetooth UART chat
 * Nordic UART Service (NUS) UUIDs, common on ESP32 / nRF boards.
 */
const NUS_SERVICE = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
const NUS_RX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e"; // write: app → device
const NUS_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e"; // notify: device → app

const els = {
  hero: document.getElementById("hero"),
  chatPanel: document.getElementById("chatPanel"),
  connectBtn: document.getElementById("connectBtn"),
  disconnectBtn: document.getElementById("disconnectBtn"),
  disconnectBtnChat: document.getElementById("disconnectBtnChat"),
  statusPill: document.getElementById("statusPill"),
  statusText: document.getElementById("statusText"),
  compatHint: document.getElementById("compatHint"),
  deviceName: document.getElementById("deviceName"),
  messages: document.getElementById("messages"),
  composer: document.getElementById("composer"),
  messageInput: document.getElementById("messageInput"),
  sendBtn: document.getElementById("sendBtn"),
};

/** @type {BluetoothDevice | null} */
let device = null;
/** @type {BluetoothRemoteGATTCharacteristic | null} */
let rxCharacteristic = null;
let receiveBuffer = "";

function setStatus(state, text) {
  els.statusPill.dataset.state = state;
  els.statusText.textContent = text;
}

function addMessage(text, who) {
  const div = document.createElement("div");
  div.className = `msg ${who}`;
  div.textContent = text;
  els.messages.appendChild(div);
  els.messages.scrollTop = els.messages.scrollHeight;
}

function setConnectedUi(connected, name = "") {
  els.hero.hidden = connected;
  els.chatPanel.hidden = !connected;
  els.disconnectBtn.hidden = !connected;
  els.messageInput.disabled = !connected;
  els.sendBtn.disabled = !connected;
  if (connected) {
    els.deviceName.textContent = name || "Bluetooth device";
    els.messageInput.focus();
  }
}

function checkSupport() {
  if (!navigator.bluetooth) {
    els.compatHint.classList.add("warn");
    els.compatHint.textContent =
      "Web Bluetooth is not available. Use Chrome or Edge on desktop, or Chrome on Android, over localhost/HTTPS.";
    els.connectBtn.disabled = true;
    return false;
  }
  els.compatHint.textContent =
    "Your device must expose the Nordic UART Service (BLE). Pairing starts when you connect.";
  return true;
}

async function connect() {
  if (!navigator.bluetooth) return;

  setStatus("connecting", "Select a device…");
  try {
    device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [NUS_SERVICE] }],
      optionalServices: [NUS_SERVICE],
    });

    device.addEventListener("gattserverdisconnected", onDisconnected);
    setStatus("connecting", `Connecting to ${device.name || "device"}…`);

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(NUS_SERVICE);
    rxCharacteristic = await service.getCharacteristic(NUS_RX);
    const txCharacteristic = await service.getCharacteristic(NUS_TX);

    await txCharacteristic.startNotifications();
    txCharacteristic.addEventListener(
      "characteristicvaluechanged",
      onNotification
    );

    setConnectedUi(true, device.name || "Unnamed device");
    setStatus("connected", "Connected");
    addMessage(`Linked with ${device.name || "device"}`, "system");
  } catch (err) {
    const message =
      err?.name === "NotFoundError"
        ? "No device selected"
        : err?.message || "Connection failed";
    setStatus("error", message);
    cleanup(false);
    if (err?.name !== "NotFoundError") {
      addMessage(message, "system");
    }
  }
}

function onNotification(event) {
  const chunk = new TextDecoder().decode(event.target.value);
  receiveBuffer += chunk;

  // Split on newlines so streaming UART feels like chat lines
  const parts = receiveBuffer.split(/\r?\n/);
  receiveBuffer = parts.pop() ?? "";

  for (const line of parts) {
    if (line.length) addMessage(line, "them");
  }

  // Flush incomplete line after short idle (devices that don't send \n)
  clearTimeout(onNotification._flush);
  if (receiveBuffer) {
    onNotification._flush = setTimeout(() => {
      if (receiveBuffer) {
        addMessage(receiveBuffer, "them");
        receiveBuffer = "";
      }
    }, 120);
  }
}

function onDisconnected() {
  setStatus("idle", "Disconnected");
  cleanup(true);
  addMessage("Device disconnected", "system");
}

function cleanup(keepMessages) {
  rxCharacteristic = null;
  device = null;
  receiveBuffer = "";
  setConnectedUi(false);
  if (!keepMessages) {
    els.messages.replaceChildren();
  }
}

async function disconnect() {
  try {
    if (device?.gatt?.connected) {
      device.gatt.disconnect();
    }
  } catch {
    /* ignore */
  }
  setStatus("idle", "Disconnected");
  cleanup(true);
}

async function sendMessage(text) {
  if (!rxCharacteristic || !text) return;

  const payload = new TextEncoder().encode(text + "\n");
  // Prefer write without response when supported (faster UART)
  if (rxCharacteristic.properties.writeWithoutResponse) {
    await rxCharacteristic.writeValueWithoutResponse(payload);
  } else {
    await rxCharacteristic.writeValue(payload);
  }
  addMessage(text, "me");
}

els.connectBtn.addEventListener("click", connect);
els.disconnectBtn.addEventListener("click", disconnect);
els.disconnectBtnChat.addEventListener("click", disconnect);

els.composer.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = els.messageInput.value.trim();
  if (!text) return;
  els.messageInput.value = "";
  try {
    await sendMessage(text);
  } catch (err) {
    setStatus("error", err?.message || "Send failed");
    addMessage("Failed to send message", "system");
  }
});

checkSupport();
