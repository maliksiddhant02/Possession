// Possession bindings for ESP32forth (picked up through ESP32forth's userwords.h hook).
// These are the only words the Possession prelude needs from C. Each pin that dims, beeps or
// steers a servo gets its own LEDC channel on its own timer (even channels 0, 2, 4, 6), so a
// servo at 50 Hz never retunes an LED's 5 kHz.

#include "esp32-hal-rgb-led.h"

// ── One console on both USB ports ─────────────────────────────────────────────
// ESP32-S3 boards have a native USB port and often a USB-UART ("COM") port. With USB CDC on boot,
// Serial is the native port and Serial0 the UART. ESP32forth's four console words are pointed here
// (a 4-line change in ESP32forth.ino), so the REPL answers on whichever port is plugged in. Output
// goes to the UART always, and to native USB only while a host is listening, so it never stalls.
#if ARDUINO_USB_CDC_ON_BOOT
#  define POSS_TWO_PORTS 1
#endif

static void poss_serial_begin(long baud) {
  Serial.begin(baud);
#ifdef POSS_TWO_PORTS
  Serial.setTxTimeoutMs(0);
  Serial0.begin(baud);
#endif
}

static int poss_serial_available() {
  int n = Serial.available();
#ifdef POSS_TWO_PORTS
  if (n <= 0) n = Serial0.available();
#endif
  return n;
}

static size_t poss_serial_read(uint8_t *buf, size_t len) {
#ifdef POSS_TWO_PORTS
  if (Serial.available() <= 0 && Serial0.available() > 0) return Serial0.readBytes(buf, len);
#endif
  return Serial.readBytes(buf, len);
}

static size_t poss_serial_write(const uint8_t *buf, size_t len) {
#ifdef POSS_TWO_PORTS
  Serial0.write(buf, len);
  if (Serial) Serial.write(buf, len);
  return len;
#else
  return Serial.write(buf, len);
#endif
}

static int8_t poss_chan[64];
static uint8_t poss_mode[64];  // 0 digital/none, 1 pwm, 2 tone, 3 servo
static int poss_next = 0;
static bool poss_ready = false;

static void poss_init() {
  if (poss_ready) return;
  for (int i = 0; i < 64; ++i) { poss_chan[i] = -1; poss_mode[i] = 0; }
  poss_ready = true;
}

// Attach pin to a channel configured for `mode`; returns the channel or -1 when out of timers.
static int poss_attach(int pin, int mode, double freq, int bits) {
  poss_init();
  if (pin < 0 || pin > 63) return -1;
  int ch = poss_chan[pin];
  if (ch < 0) {
    if (poss_next > 6) return -1;
    ch = poss_next;
    poss_next += 2;
    poss_chan[pin] = ch;
  }
  if (poss_mode[pin] != mode) {
    ledcSetup(ch, freq, bits);
    ledcAttachPin(pin, ch);
    poss_mode[pin] = mode;
  }
  return ch;
}

static void poss_digital(int pin, int level) {
  poss_init();
  if (pin < 0 || pin > 63) return;
  if (poss_mode[pin]) { ledcDetachPin(pin); poss_mode[pin] = 0; }
  pinMode(pin, OUTPUT);
  digitalWrite(pin, level ? HIGH : LOW);
}

static void poss_pwm(int pin, int duty) {
  int ch = poss_attach(pin, 1, 5000, 8);
  if (ch >= 0) ledcWrite(ch, duty < 0 ? 0 : duty > 255 ? 255 : duty);
}

static void poss_tone(int pin, int freq) {
  if (freq <= 0) {
    poss_init();
    if (pin >= 0 && pin < 64 && poss_chan[pin] >= 0 && poss_mode[pin]) ledcWrite(poss_chan[pin], 0);
    return;
  }
  int ch = poss_attach(pin, 2, freq, 10);
  if (ch >= 0) ledcWriteTone(ch, freq);
}

static void poss_servo(int pin, int angle) {
  int ch = poss_attach(pin, 3, 50, 16);
  if (ch < 0) return;
  angle = angle < 0 ? 0 : angle > 180 ? 180 : angle;
  // 0.5 ms … 2.5 ms in a 20 ms frame, 16-bit duty.
  ledcWrite(ch, (uint32_t) ((500 + angle * 2000 / 180) * 65535UL / 20000UL));
}

static cell_t poss_pressed(int pin) {
  pinMode(pin, INPUT_PULLUP);
  return digitalRead(pin) == LOW ? -1 : 0;
}

#define USER_WORDS \
  Y(possWrite, poss_digital(n0, n1); DROPn(2)) \
  Y(possPwm, poss_pwm(n0, n1); DROPn(2)) \
  Y(possTone, poss_tone(n0, n1); DROPn(2)) \
  Y(possServo, poss_servo(n0, n1); DROPn(2)) \
  Y(possRgb, neopixelWrite(n0, n3, n2, n1); DROPn(4)) \
  Y(possPressed, n0 = poss_pressed(n0)) \
  Y(touchRead, n0 = touchRead(n0))
