"""A tiny stand-in for the OpenRGB SDK server, used to test Lights Out without RGB hardware.

It speaks protocol version 3 and serves a few made-up devices whose state changes as
Lights Out sends commands, so tests can check what was switched off and restored.
Usage: python fake_openrgb_server.py [port]
"""
import socket
import struct
import sys
import threading

PER_LED, SPEED, DIRECTION, MODE_COLOR = 1 << 5, 1 << 0, 1 << 1, 1 << 6  # ModeFlags bits used here
CM_NONE, CM_PER_LED, CM_MODE = 0, 1, 2
PROTOCOL = 3

# Commands
COUNT, DATA, PROTO, NAME, PROFILES, LOAD_PROFILE, UPDATE_LEDS, CUSTOM, UPDATE_MODE = 0, 1, 40, 50, 150, 152, 1050, 1100, 1101


def mode(name, flags=0, colors=(), speed=0, direction=0, color_mode=CM_NONE):
    return {"name": name, "flags": flags, "colors": list(colors), "speed": speed,
            "direction": direction, "color_mode": color_mode}


DEVICES = [
    {"name": "Fake Motherboard", "type": 0, "serial": "MB1", "location": "I2C: /dev/i2c-1",
     "modes": [mode("Direct", PER_LED, color_mode=CM_PER_LED),
               mode("Static", MODE_COLOR, [(255, 255, 255)], color_mode=CM_MODE),
               mode("Breathing", SPEED | MODE_COLOR, [(255, 0, 0)], speed=3, color_mode=CM_MODE),
               mode("Off")],
     "active": 2, "leds": [(10, 20, 30)] * 4},
    {"name": "Fake Keyboard", "type": 5, "serial": "KB1", "location": "HID: /dev/hidraw0",
     "modes": [mode("Direct", PER_LED, color_mode=CM_PER_LED),
               mode("Rainbow Wave", SPEED | DIRECTION, speed=2, direction=1)],
     "active": 1, "leds": [(i * 40, 255 - i * 40, 100) for i in range(6)]},
    {"name": "Fake RAM", "type": 1, "serial": "", "location": "I2C: /dev/i2c-2, address 0x70",
     "modes": [mode("Static", MODE_COLOR, [(0, 0, 255)], color_mode=CM_MODE)],
     "active": 0, "leds": [(0, 0, 255)] * 2},
    {"name": "Fake LED Strip", "type": 4, "serial": "LS1", "location": "USB: 1-2",
     "modes": [mode("Direct", PER_LED, color_mode=CM_PER_LED), mode("Off")],
     "active": 0, "leds": [(255, 128, 0), (0, 255, 128), (128, 0, 255)]},
]
LOCK = threading.Lock()


def s(text):
    raw = text.encode("ascii") + b"\0"
    return struct.pack("<H", len(raw)) + raw


def colors(cs):
    return struct.pack("<H", len(cs)) + b"".join(struct.pack("<BBBx", *c) for c in cs)


def device_bytes(d):
    out = struct.pack("<i", d["type"]) + s(d["name"]) + s("Fake Vendor") + s("Test device") + s("1.0")
    out += s(d["serial"]) + s(d["location"]) + struct.pack("<Hi", len(d["modes"]), d["active"])
    for i, m in enumerate(d["modes"]):
        n = len(m["colors"])
        out += s(m["name"]) + struct.pack("<iIIIIIIIIIII", i, m["flags"], 0, 5, 0, 100, n, n,
                                          m["speed"], 100, m["direction"], m["color_mode"])
        out += colors(m["colors"])
    out += struct.pack("<H", 1) + s("All") + struct.pack("<IIIIH", 1, len(d["leds"]), len(d["leds"]), len(d["leds"]), 0)
    out += struct.pack("<H", len(d["leds"])) + b"".join(s(f"LED {i}") + struct.pack("<I", i) for i in range(len(d["leds"])))
    out += colors(d["leds"])
    return struct.pack("<I", len(out) + 4) + out


def read_colors(buf, off):
    (n,) = struct.unpack_from("<H", buf, off)
    off += 2
    cs = [tuple(buf[off + i * 4: off + i * 4 + 3]) for i in range(n)]
    return cs, off + n * 4


def handle(conn):
    def recv(n):
        data = b""
        while len(data) < n:
            chunk = conn.recv(n - len(data))
            if not chunk:
                raise ConnectionError
            data += chunk
        return data

    def reply(dev, cmd, payload):
        conn.sendall(b"ORGB" + struct.pack("<III", dev, cmd, len(payload)) + payload)

    try:
        while True:
            magic, dev, cmd, size = struct.unpack("<4sIII", recv(16))
            body = recv(size) if size else b""
            with LOCK:
                if cmd == PROTO:
                    reply(0, PROTO, struct.pack("<I", PROTOCOL))
                elif cmd == COUNT:
                    reply(0, COUNT, struct.pack("<I", len(DEVICES)))
                elif cmd == DATA:
                    reply(dev, DATA, device_bytes(DEVICES[dev]))
                elif cmd == PROFILES:
                    names = [s("Evening")]
                    payload = struct.pack("<H", len(names)) + b"".join(names)
                    reply(0, PROFILES, struct.pack("<I", len(payload) + 4) + payload)
                elif cmd == LOAD_PROFILE:
                    for d in DEVICES:
                        d["active"] = 0
                        d["leds"] = [(1, 2, 3)] * len(d["leds"])
                elif cmd == UPDATE_LEDS:
                    cs, _ = read_colors(body, 4)
                    assert len(cs) == len(DEVICES[dev]["leds"]), "wrong LED count"
                    DEVICES[dev]["leds"] = cs
                elif cmd == CUSTOM:
                    d = DEVICES[dev]
                    d["active"] = next(i for i, m in enumerate(d["modes"]) if m["flags"] & PER_LED)
                elif cmd == UPDATE_MODE:
                    _, mode_id = struct.unpack_from("<Ii", body, 0)
                    off = 8
                    (name_len,) = struct.unpack_from("<H", body, off)
                    off += 2 + name_len
                    (_, _, _, _, _, _, _, _, speed, _, direction, _) = struct.unpack_from("<iIIIIIIIIIII", body, off)
                    off += 48
                    cs, _ = read_colors(body, off)
                    d = DEVICES[dev]
                    m = d["modes"][mode_id]
                    d["active"] = mode_id
                    m["speed"], m["direction"], m["colors"] = speed, direction, cs
                # NAME and anything else: no reply needed.
    except (ConnectionError, OSError):
        pass
    finally:
        conn.close()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 6742
    server = socket.socket()
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind(("127.0.0.1", port))
    server.listen()
    print(f"fake OpenRGB listening on {port}", flush=True)
    while True:
        conn, _ = server.accept()
        threading.Thread(target=handle, args=(conn,), daemon=True).start()


if __name__ == "__main__":
    main()
