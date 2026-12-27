# HelloGanss XS75T HID Protocol Specification

This document describes the USB Wired and 2.4G Wireless HID protocol used by the **HelloGanss XS75T** mechanical keyboard (`HFD80CP100` MCU, firmware `GK8350`), reverse-engineered directly from the official Windows driver (`DeviceDriver.exe` and `mui.dll`).

## USB Identifiers & Interfaces

- **Vendor ID (VID)**: `0x05AC`
- **Product ID (PID)**: `0x024F`
- **Vendor Usage Page**: `0xFF60`, **Usage**: `0x0061`

| Transport | Interface | Report Type | Payload Size (without Report ID `0x00`) |
| :--- | :--- | :--- | :--- |
| 2.4G Wireless | `MI_03` | Input / Output | 32 bytes (33 on wire with ID `0x00`) |
| USB Wired Control | vendor interface | Feature | 64 bytes (65 on wire with ID `0x00`) |
| USB Wired LCD | high-bandwidth interface | Output / Input | 4096 bytes (4097 on wire with ID `0x00`) |

> Note: Chromium WebHID `sendReport(0, payload)` and `sendFeatureReport(0, payload)` automatically prepend Report ID `0x00`. Do **not** include the leading `0x00` byte in `payload`.

---

## 2.4G Wireless Framing (`MI_03`)

- Packet length: 32 bytes (`tx[0..31]`).
- Checksum: `tx[31] = (sum(tx[0..30])) & 0xFF`.
- Reply matching: `rx[0] === tx[0] && rx[1] === tx[1] && rx[2] === tx[2]`.
- Inter-packet delay for bulk writes: `2 ms`.

| Command | Payload (`tx[0..n]`) | Notes |
| :--- | :--- | :--- |
| Ping | `[0x02]` | Live-verified: replies `02 00 00 40 30 ...` |
| Battery | `[0x20, 0x01]` | Live-verified: `rx[3]` is battery % (`0..100`) |
| Factory Reset | `[0x0F]` | Resets onboard settings |
| Single Keymap | `[0x03/0x0D, 0x04, keyIndex, 0x02, a0, a1, a2, a3, origCode, 0]` | `0x03`=Base, `0x0D`=Fn |
| Bulk Keymap | `[0x10/0x12, len, idx, ...28B]` | 21 packets (`i=0..20`), `len=0x1C` (`0x10` for `i=20`) |
| Lighting Mode | `[0x05, 0x10, 0x00, mode, R, G, B, 0,0,0,0, colorful, bri, spd, dir, 0,0, 0xAA, 0x55]` | Mode `0x80` selects User RGB |
| User Per-Key RGB | `[0x14, len, idx, ...28B]` | 21 packets (`i=0..20`), 576B table |
| Macro Write | `[0x09, len, idx, ...28B]` | `offset`-based chunks, trailer `0xAA 0x55` |
| LCD Start | `[0x7F, 0x03, 0x00, slot, pkts0, pkts1, pkts2]` | `slot=1`, 24-bit LE packet count |
| LCD Chunk | `[0x80 \| (i>>16), i&0xFF, (i>>8)&0xFF, ...28B]` | Raw RGB565 blob |
| Time Sync | `[0x0C, 0x10, 0x00, 0x00, slot, 0x5A, yy, mm, dd, hh, mi, ss, 0x00, dow, 0,0,0, 0xAA, 0x55]` | `yy = year % 2000`, `dow = 0..6` |
| System Settings | `[0x07, 0x10, 0x00, 0x00, 0x01, disAltTab, disAltF4, disWin, fnSwitch, sleep, 0, respondTime, 0,0,0,0,0, 0xAA, 0x55]` | `sleep`: 0/1/2/3, `respondTime`: 0..4 |
| Music Visualizer | `[0x0B, 0x1C, 0x00, foreMode, backMode, backBrightness(0..100), ...21 cols(0..6)]` | Live spectrum stream (~20 FPS) |

---

## USB Wired Framing (64B Feature Reports)

- Inter-packet delay (`cmd_delaytime`): `35 ms`.
- ACK check: read 64B (or 65B with ID) feature report; byte `3` (without ID) / `4` (with ID) equals `0x01`.
- Standard transaction:
  1. Begin: `[0x04, 0x18]` (ACK)
  2. Header: `[0x04, cmd, sub1, 0, 0, 0, 0, 0, blocksLo, blocksHi]` (ACK)
  3. Data: 64B or `N × 64B` chunks
  4. Commit: `[0x04, 0x02]` (ACK)
  5. End (where used): `[0x04, 0xF0]`

| Feature | Header `cmd` | `blocks` | Notes |
| :--- | :--- | :--- | :--- |
| Keymap Base / Fn | `0x11` / `0x27` | `9` (576B) | `buf[574..575] = 0xAA 0x55` |
| Lighting Mode | `0x13` | `1` (64B) | `buf[14..15] = 0xAA 0x55` |
| User Per-Key RGB | `0x23` | `9` (576B) | Preceded by Lighting Mode `0x80` |
| Macro Begin / Write | Begin `0x19`, Cmd `0x15` | variable | `max = 0xE00` (3584B) |
| Time Sync | `0x28` | `1` (64B) | `buf[62..63] = 0xAA 0x55` |
| System Settings | `0x17` (`sub1=0x01`) | `1` (64B) | `buf[62..63] = 0xAA 0x55` |
| LCD Upload | `0x72` (`sub1=slot`) | `ceil(len/4096)` | Data sent over 4096B Output Report interface |
| Realtime / Music RGB Stream | `0x20` | `8` (512B) | Fast feature stream (`5ms` / `2ms`), sequential `[lightIndex, R, G, B]` tuples |

---

## Key Action Encoding (4 Bytes)

- Default: `[0, 0, 0, 0]`
- Disable: `[0x05, 0x03, 0x00, 0x00]`
- Keyboard key/combo:
  - Pure modifier (`0xE0..0xE7`, `modifiers=0`): `[0x02, 1 << (hidCode - 0xE0), 0x00, 0x00]`
  - Normal / combo: `[0x02, modifiers, hidCode, 0x00]`
- Mouse: `[0x01, type, value, 0x00]`
- Consumer / Media: `[0x03, usageLo, usageHi, 0x00]`
- Macro: `[0x06, macroIndex, mode, loopCount]`
- Multi-key: `[0x07, code1, code2, code3]`

---

## Macro Binary Format (`max 3584B`)

- Pointer table: bytes `0x000..0x18F` (up to 100 macros × 4 bytes, `u16LE` offset; empty slot = `FF FF FF FF`).
- Data region: starts at `0x190`. Each macro block has:
  - `entryCount` (`u16LE` at `offset + 0`), reserved bytes at `offset + 2..7`.
  - Entries at `offset + 8 + i * 4`:
    - Key down: `[0, 0, hidCode, 0xB0]`
    - Key up: `[0, 0, hidCode, 0x30]`
    - Mouse down (L=1, R=2, M=4): `[0, 0, btn, 0x90]`
    - Mouse up: `[0, 0, btn, 0x10]`
    - Delay (`>= 10 ms`): `[dLo, dHi, 0, 0x50]`

---

## TFT LCD Format (`240 × 135` RGB565)

- Header length: `256` bytes (unused bytes filled with `0xFF`).
  - `buf[0]`: `frameCount` (`1..108`)
  - `buf[1 + f]`: `Math.max(1, (delayMs >> 1) & 0xFF)`
- Pixel data starts at byte `256`, `64800` bytes per frame (`240 × 135 × 2`), top-down row-major **little-endian RGB565**.
  - `value = ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3)`
  - `[value & 0xFF, (value >> 8) & 0xFF]`
