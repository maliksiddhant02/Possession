# Possessing a real board

Everything works on the ghost board with no hardware. To possess a real ESP32 or ESP32-S3:

## 1. Flash ESP32forth

1. Install the Arduino IDE with **Arduino-ESP32 core 2.0.x** (2.0.3 or later supports the S3). The prelude uses the core-2.x LEDC API (`ledcSetup`, `ledcAttachPin`). Core 3.x and 4.x renamed those calls.
2. Download ESP32forth from <https://esp32forth.appspot.com/ESP32forth.html> and open `ESP32forth.ino`.
3. **Add two one-line bindings.** Stock ESP32forth has no `touchRead` or `neopixelWrite`. Find the list of Arduino bindings (the X-macro list, e.g. the entries for `digitalWrite`/`pinMode`) and add, in the same style as its neighbours:
   ```c
   Y(touchRead, n0 = touchRead(n0))
   Y(neopixelWrite, neopixelWrite(n3, n2, n1, n0); DROPn(4))
   ```
   The exact macro shape differs between ESP32forth versions, so copy an existing entry that takes the same number of arguments.
   Skip this step and everything works except `touch@` (pad) and `rgb!` (the S3's onboard RGB LED). The Studio will show which prelude line the chip refused.
4. Select your board (ESP32S3 Dev Module, or ESP32 Dev Module), flash it, and open the serial monitor at 115200. You should see the ESP32forth banner and an `ok` prompt.

## 2. Wire the bench

| Part | ESP32-S3-DevKitC-1 | ESP32 DevKit V1 |
|---|---|---|
| LED + 220 Ω to GND | GPIO5 | GPIO25 |
| Touch pad (any copper: foil, a coin on a wire) | GPIO4 | GPIO4 |
| Passive buzzer to GND | GPIO6 | GPIO18 |
| SG90 servo signal (5 V + GND from the board) | GPIO7 | GPIO13 |
| Button | BOOT (GPIO0, on the board) | BOOT (GPIO0, on the board) |
| Onboard light | RGB on GPIO48 (GPIO38 on v1.1) | blue LED on GPIO2 |

If your S3 is a v1.1 board, change `rgbPin` and the `onboard` pin to 38 in `packages/core/src/boards/boards.ts`.

## 3. Possess

1. Open the Studio in **desktop Chrome or Edge** (WebSerial).
2. Conjure or write a spell. It must pass the Ward.
3. Press **Possess** and choose the board's port.
4. The first cast sends the prelude, about 30 lines that teach the chip the Possession vocabulary. Later casts send only the spell.
5. The *Chip* tab shows every line sent (→) and every reply (←).

## Day-1 hardware check (T1, gate G0)

- [ ] `2 3 + .` prints `5 ok` in the Arduino serial monitor.
- [ ] In the Studio, *Possess* with the starter *Breathe* spell. The LED on GPIO5 breathes.
- [ ] Every prelude line comes back `ok` (watch the Chip tab). If one fails, note which line.
- [ ] `pad touch@ .` prints a number that rises when you touch the pad (S3) or falls (classic).
- [ ] Conjure "a heartbeat, but scared", then cast it. The heartbeat changes **without a reboot** (live redefinition).
- [ ] `banish` stops it.

## Through Kiro (MCP)

`.kiro/settings/mcp.json` registers `possession-mcp`. With the board plugged in, ask Kiro to `serial_list`, `serial_open`, then `cast` a spell. Every cast goes through the Ward. There is no tool that writes unchecked text to the port.
