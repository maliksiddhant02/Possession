#!/bin/bash
# Build Possession's ESP32forth images and the merged files the Studio's browser flasher serves.
# Needs: arduino-cli with esp32:esp32@2.0.17, and esptool (pip install esptool).
set -e
cd "$(dirname "$0")"
B=$(ls ~/Library/Arduino15/packages/esp32/hardware/esp32/2.0.17/tools/partitions/boot_app0.bin 2>/dev/null || ls ~/.arduino15/packages/esp32/hardware/esp32/2.0.17/tools/partitions/boot_app0.bin)
O=../apps/seance-studio/public/firmware
mkdir -p "$O"
arduino-cli compile -b "esp32:esp32:esp32s3:USBMode=hwcdc,CDCOnBoot=cdc" --output-dir build/esp32s3-usb ESP32forth   # S3, native USB port
arduino-cli compile -b "esp32:esp32:esp32s3" --output-dir build/esp32s3-uart ESP32forth                             # S3, USB-UART ("COM") port
arduino-cli compile -b "esp32:esp32:esp32" --output-dir build/esp32 ESP32forth                                      # classic ESP32
for v in usb uart; do
  python3 -m esptool --chip esp32s3 merge-bin -o "$O/possession-esp32s3-$v.bin" --flash-mode dio \
    0x0 build/esp32s3-$v/ESP32forth.ino.bootloader.bin 0x8000 build/esp32s3-$v/ESP32forth.ino.partitions.bin 0xe000 "$B" 0x10000 build/esp32s3-$v/ESP32forth.ino.bin
done
python3 -m esptool --chip esp32 merge-bin -o "$O/possession-esp32.bin" --flash-mode dio \
  0x1000 build/esp32/ESP32forth.ino.bootloader.bin 0x8000 build/esp32/ESP32forth.ino.partitions.bin 0xe000 "$B" 0x10000 build/esp32/ESP32forth.ino.bin
echo "Images in $O"
