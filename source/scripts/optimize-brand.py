#!/usr/bin/env python3
"""Create delivery-size brand assets from the unchanged original PNG.

Run with Python 3 and cwebp/dwebp from libwebp on PATH. The image is resized,
never redrawn or cropped; lossless WebP encoding retains the resized pixels
and alpha channel. PNG icons are decoded from those lossless derivatives.
Original brand-logo.png and brand-logo.webp are deliberately left untouched.
"""

from pathlib import Path
import json
import shutil
import struct
import subprocess
import tempfile

PUBLIC = Path(__file__).resolve().parents[1] / "public"
SOURCE = PUBLIC / "brand-logo.png"


def command(*args):
    subprocess.run(args, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)


def encode(size, target):
    command("cwebp", "-quiet", "-lossless", "-exact", "-m", "6", "-resize",
            str(size), str(size), str(SOURCE), "-o", str(target))


def png_dimensions(path):
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"Not a PNG: {path.name}")
    return struct.unpack(">II", data[16:24])


def main():
    for executable in ("cwebp", "dwebp"):
        if not shutil.which(executable):
            raise SystemExit(f"Install libwebp and put {executable} on PATH")
    if png_dimensions(SOURCE) != (1254, 1254):
        raise SystemExit("The expected source is the original 1254 × 1254 logo")

    generated = {}
    with tempfile.TemporaryDirectory(prefix="zsk-brand-") as temporary:
        temporary = Path(temporary)
        for size in (96, 144, 480, 768):
            name = f"brand-logo-{size}.webp"
            destination = PUBLIC / name
            encode(size, destination)
            decoded = temporary / f"check-{size}.png"
            command("dwebp", "-quiet", str(destination), "-o", str(decoded))
            assert png_dimensions(decoded) == (size, size)
            generated[name] = {"width": size, "height": size, "bytes": destination.stat().st_size}

        for size, name in ((96, "favicon-96.png"), (180, "apple-touch-icon.png")):
            encoded = temporary / f"icon-{size}.webp"
            encode(size, encoded)
            destination = PUBLIC / name
            command("dwebp", "-quiet", str(encoded), "-o", str(destination))
            assert png_dimensions(destination) == (size, size)
            generated[name] = {"width": size, "height": size, "bytes": destination.stat().st_size}

    print(json.dumps({"source": SOURCE.name, "sourceBytes": SOURCE.stat().st_size,
                      "generated": generated}, indent=2))


if __name__ == "__main__":
    main()
