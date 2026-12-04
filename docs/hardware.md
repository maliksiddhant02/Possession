# Running Possession on a real board

Verified on 3 Dec 2026 with an **ESP32-S3-DevKitC-1 N16R8** on its native USB port, in Chrome on macOS. The whole path was tested end to end:
- installing the firmware from the browser;
- uploading from the Studio;
- live updates as settings change;
- recovery after a reset;
- the MCP server;
- `scripts/hw-test.ts`.

## 1. Install the firmware (once per board) from the browser

1. Open the Studio in **Chrome or Edge** on a computer. WebSerial isn't available in Safari or Firefox, or on phones.
2. Plug the board in with a **data** USB cable.
3. Click **Set up board**, then **Install firmware**, and pick your board. The chooser only lists microcontroller USB chips.
4. It detects the chip and picks the right image, then writes it in about 30 s and restarts the board:
   - An ESP32-S3 gets `possession-esp32s3.bin`. It answers on **both** of the board's USB-C ports, the native "USB" port and the "COM" port (USB-UART chip, e.g. CP2102 or CH343), so it doesn't matter which one the cable is in. Tested on both.
   - A classic ESP32 gets `possession-esp32.bin` (built, not yet tested on a real board).

**First time only:** if the board's current program doesn't support automatic reset (many factory demos don't), the dialog asks you to put the board in flashing mode yourself:
1. Hold **BOOT**.
2. Tap **RST**, or replug the cable while still holding BOOT.
3. Let go, then click Install again.

After that, installs and uploads are automatic.

## 2. Upload

Click **Upload to board**. The first upload sends the prelude, about 36 short lines that teach the chip Possession's words, in under a second; after that, only your program is sent (typically 15–50 ms). While the board is connected, every change you make (behaviour, speed, colour, Run/Stop) goes straight to it. Stop really stops: the habit ends, and the board's LEDs, tones and servos are switched off and silenced.

## 3. Keep it on the board (runs with no computer)

While the board is connected, **Keep on board** saves the prelude and your current program to the board's flash as `/spiffs/autoexec.fs`. From then on, the board runs it whenever it has power: a phone charger or a power bank is enough. On the test S3, saving took 1.7 s. After a power cycle, the prelude loaded itself and the habit started with no computer attached.

The file is written to `possession.tmp` first and renamed only once it's complete and its size checks out, so a half-written program can never run at boot.

**A board that won't answer** (for example, one running a saved program from somewhere else): use **Set up board → Rescue a stuck board**. It resets the board, sends Enter during ESP32forth's 100 ms "skip start-up file" window, and deletes the saved program. Tested on the S3.

## What's on the board

The firmware is **ESP32forth 7.0.7.21** (Apache-2.0, in `firmware/ESP32forth/`; four console lines point at Possession's dual-port I/O) plus Possession's `firmware/ESP32forth/userwords.h`. That file adds seven words in C:

| Word | What it does |
|---|---|
| `possWrite ( level pin -- )` | Digital output. It releases any PWM on that pin first. |
| `possPwm ( duty pin -- )` | Dimming, 0–255 at 5 kHz. |
| `possTone ( freq pin -- )` | Square-wave tone. Frequency 0 means silence. |
| `possServo ( angle pin -- )` | Hobby-servo pulse, 0–180°, 50 Hz. |
| `possRgb ( r g b pin -- )` | Addressable RGB LED, e.g. the S3's onboard WS2812. |
| `possPressed ( pin -- flag )` | Button to ground, using the internal pull-up. |
| `touchRead ( pin -- n )` | Capacitive touch reading. |

Each pin that dims, beeps or drives a servo gets its own LEDC channel on its own timer, so a 50 Hz servo never retunes a 5 kHz LED.

To rebuild the images, install arduino-cli (with `esp32:esp32@2.0.17`) and esptool (`pip install esptool`), then run `firmware/build.sh`.

## Things we learned the hard way (and handled)

| Problem | Fix |
|---|---|
| On the S3's built-in USB, **RTS is wired to reset**. Opening the port with RTS high holds the chip in reset, and it stays silent. | `SerialLink` and the Node link set RTS and DTR low when they open the port. |
| An RTS "hard reset" after flashing can drop the S3 **straight back into download mode**. | The browser flasher uses an RTC watchdog reset, as esptool does. |
| ESP32forth prints ` ok` **even after an error** (`ERROR: x NOT FOUND!` … ` ok`). | Replies are checked for errors first (`parseReply`, tested against captured replies). |
| A board that resets (cable wiggle, port reopened) **forgets the prelude**. | When a cast fails with "NOT FOUND", `Possession` re-binds and retries once. Measured at 0.64 s on the S3. |
| ESP32forth's own `ledc*` words take **frequency in millihertz**. | Possession uses its own C words instead. |
| A factory demo using TinyUSB **can't be auto-reset into the bootloader**. | One-time BOOT+RST instructions in the dialog. |
| S3 boards have **two USB-C ports**, and a USB-only console was silent on the "COM" port (the browser showed "no answer within 2500 ms"). | The console reads whichever port has data and writes to both, only writing to native USB while a host is listening. |

## Testing a board from the terminal

```sh
node scripts/hw-test.ts               # finds the board; or pass the port and board id
node scripts/hw-test.ts /dev/cu.usbmodem1101 esp32-s3
```

It runs these checks:
- the REPL answers;
- the prelude binds, and binding again is a no-op;
- the onboard RGB shows red, green and blue;
- habits: rainbow, breathe, then a scared heartbeat, swapped live;
- reading touch, the BOOT button and the PWM state back;
- an unknown word is reported as an error, and the REPL keeps working afterwards;
- round-trip latency;
- a board reset, followed by automatic re-binding;
- banish and calm.

The 3 Dec run on the S3:
- all checks passed;
- 16 ms median round trip;
- 16–49 ms per cast.

## Wiring extra parts (optional)

| Part | ESP32-S3-DevKitC-1 | ESP32 DevKit V1 |
|---|---|---|
| LED + 220 Ω to GND | GPIO5 | GPIO25 |
| Touch pad (any copper: foil, a coin on a wire) | GPIO4 | GPIO4 |
| Passive buzzer to GND | GPIO6 | GPIO18 |
| SG90 servo signal (5 V + GND from the board) | GPIO7 | GPIO13 |
| Button | BOOT (GPIO0, on the board) | BOOT (GPIO0, on the board) |
| Onboard light | RGB on GPIO48 (GPIO38 on v1.1) | blue LED on GPIO2 |

With no extra parts at all, the S3's onboard RGB LED is enough for every light behaviour. Choose **Onboard light** in the Studio's settings, or use Rainbow or Colour.

## Through Kiro (MCP)

`.kiro/settings/mcp.json` registers `possession-mcp`, which was tested on the real S3: `serial_open`, `cast` (the Ward refused a busy loop before it reached the chip), `read pad touch@` (17128) and `banish`.
