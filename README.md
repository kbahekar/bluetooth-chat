# BlueLink — Bluetooth Chat

A browser chat app that talks to nearby **BLE UART** devices using the
[Web Bluetooth API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API)
and the **Nordic UART Service (NUS)**.

## Run locally

Serve the folder over HTTP (required for Web Bluetooth):

```bash
# Python
python3 -m http.server 5173

# or Node
npx --yes serve -l 5173
```

Open [http://localhost:5173](http://localhost:5173) in **Chrome** or **Edge**.

## How to use

1. Click **Connect device** and pick a BLE peripheral that exposes Nordic UART.
2. Type messages and press **Send** — text is written to the RX characteristic.
3. Data notified on TX appears as incoming chat lines.

## Device requirements

Your hardware/firmware should expose:

| Role | UUID |
|------|------|
| Service | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` |
| RX (write) | `6e400002-b5a3-f393-e0a9-e50e24dcca9e` |
| TX (notify) | `6e400003-b5a3-f393-e0a9-e50e24dcca9e` |

Common on ESP32 / nRF52 “BLE UART” sketches.

## Notes

- Safari and Firefox do not support Web Bluetooth.
- Desktop Chrome on macOS/Windows/Linux and Chrome on Android work best.
- Classic Bluetooth modules (HC-05 SPP) are not supported by Web Bluetooth.
