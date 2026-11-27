import json
import struct
import zlib
import lzma
import re
from pathlib import Path
from collections import Counter

SWF_PATH = Path(r"d:\Gemini\game\armor-hero-remake\replica\analysis\236.swf")
OUT_PATH = Path(r"d:\Gemini\game\armor-hero-remake\replica\analysis\swf_report.json")


class BitReader:
    def __init__(self, data: bytes, pos: int = 0):
        self.data = data
        self.pos = pos
        self.bitbuf = 0
        self.bitcnt = 0

    def read_ub(self, n: int) -> int:
        val = 0
        while n > 0:
            if self.bitcnt == 0:
                self.bitbuf = self.data[self.pos]
                self.pos += 1
                self.bitcnt = 8
            take = min(n, self.bitcnt)
            shift = self.bitcnt - take
            val = (val << take) | ((self.bitbuf >> shift) & ((1 << take) - 1))
            self.bitcnt -= take
            n -= take
        return val

    def read_sb(self, n: int) -> int:
        v = self.read_ub(n)
        if n > 0 and (v & (1 << (n - 1))):
            v -= (1 << n)
        return v

    def align(self):
        self.bitcnt = 0


def parse_swf(path: Path):
    raw = path.read_bytes()
    sig = raw[:3].decode("ascii", errors="replace")
    version = raw[3]
    file_len = struct.unpack_from("<I", raw, 4)[0]

    if sig == "CWS":
        body = zlib.decompress(raw[8:])
    elif sig == "FWS":
        body = raw[8:]
    elif sig == "ZWS":
        body = lzma.decompress(raw[12:])
    else:
        raise ValueError(f"Unknown SWF signature: {sig}")

    br = BitReader(body, 0)
    nbits = br.read_ub(5)
    xmin = br.read_sb(nbits)
    xmax = br.read_sb(nbits)
    ymin = br.read_sb(nbits)
    ymax = br.read_sb(nbits)
    br.align()
    pos = br.pos
    frame_rate_raw, frame_count = struct.unpack_from("<HH", body, pos)
    frame_rate = frame_rate_raw / 256.0
    pos += 4

    tag_counts = Counter()
    frame_labels = []
    exports = []
    symbols = []
    as2_strings = Counter()
    text_snippets = []

    while pos + 2 <= len(body):
        tag_code_and_len = struct.unpack_from("<H", body, pos)[0]
        pos += 2
        tag_type = tag_code_and_len >> 6
        tag_len = tag_code_and_len & 0x3F
        if tag_len == 0x3F:
            tag_len = struct.unpack_from("<I", body, pos)[0]
            pos += 4
        tag_data = body[pos:pos + tag_len]
        pos += tag_len
        tag_counts[tag_type] += 1

        if tag_type == 0:
            break
        elif tag_type == 43:  # FrameLabel
            nul = tag_data.find(b"\x00")
            lbl = tag_data[:nul if nul != -1 else len(tag_data)].decode("utf-8", errors="ignore")
            if lbl:
                frame_labels.append(lbl)
        elif tag_type == 56:  # ExportAssets
            if len(tag_data) >= 2:
                cnt = struct.unpack_from("<H", tag_data, 0)[0]
                p = 2
                for _ in range(cnt):
                    if p + 2 > len(tag_data):
                        break
                    cid = struct.unpack_from("<H", tag_data, p)[0]
                    p += 2
                    nul = tag_data.find(b"\x00", p)
                    if nul == -1:
                        break
                    name = tag_data[p:nul].decode("utf-8", errors="ignore")
                    exports.append({"id": cid, "name": name})
                    p = nul + 1
        elif tag_type == 76:  # SymbolClass
            if len(tag_data) >= 2:
                cnt = struct.unpack_from("<H", tag_data, 0)[0]
                p = 2
                for _ in range(cnt):
                    if p + 2 > len(tag_data):
                        break
                    cid = struct.unpack_from("<H", tag_data, p)[0]
                    p += 2
                    nul = tag_data.find(b"\x00", p)
                    if nul == -1:
                        break
                    name = tag_data[p:nul].decode("utf-8", errors="ignore")
                    symbols.append({"id": cid, "name": name})
                    p = nul + 1
        elif tag_type in (12, 59, 39):  # DoAction, DoInitAction, DefineSprite (may contain nested DoAction/FrameLabel)
            # Extract constant pool strings from ActionConstantPool (0x88) and nested FrameLabels
            if tag_type == 39 and len(tag_data) >= 4:
                sp = 4
                while sp + 2 <= len(tag_data):
                    tc = struct.unpack_from("<H", tag_data, sp)[0]
                    sp += 2
                    st = tc >> 6
                    sl = tc & 0x3F
                    if sl == 0x3F:
                        if sp + 4 > len(tag_data):
                            break
                        sl = struct.unpack_from("<I", tag_data, sp)[0]
                        sp += 4
                    sd = tag_data[sp:sp + sl]
                    sp += sl
                    if st == 0:
                        break
                    elif st == 43:
                        nul = sd.find(b"\x00")
                        lbl = sd[:nul if nul != -1 else len(sd)].decode("utf-8", errors="ignore")
                        if lbl:
                            frame_labels.append(f"sprite:{lbl}")
                    elif st == 12:
                        extract_as2_pool(sd, as2_strings)
            else:
                extract_as2_pool(tag_data, as2_strings)
        elif tag_type == 37:  # DefineEditText
            # Extract readable UTF-8 / GBK Chinese strings if any
            for m in re.findall(rb"[\x20-\x7e\xe4-\xe9][\x20-\x7e\x80-\xbf]{2,80}", tag_data):
                try:
                    s = m.decode("utf-8")
                    if any("\u4e00" <= c <= "\u9fff" for c in s):
                        text_snippets.append(s)
                except Exception:
                    pass

    # Filter interesting identifiers
    keywords = [
        "hp", "mp", "sp", "ene", "pow", "atk", "def", "dam", "hit", "boss", "guai", "enemy",
        "hero", "p1", "p2", "pk", "vs", "stage", "level", "guan", "map", "skill", "dz", "bi",
        "yan", "long", "feng", "ying", "di", "hu", "hei", "xi", "xue", "ao", "huang", "key",
        "jump", "walk", "run", "dash", "guard", "block", "fall", "down", "fly", "combo", "score",
        "sound", "bgm", "music", "round", "win", "lose", "over", "start", "select", "mode"
    ]
    interesting_as2 = [
        {"str": k, "count": v}
        for k, v in as2_strings.most_common(400)
        if any(w in k.lower() for w in keywords) or any("\u4e00" <= c <= "\u9fff" for c in k)
    ]

    report = {
        "signature": sig,
        "swf_version": version,
        "uncompressed_size": len(body) + 8,
        "width_px": (xmax - xmin) / 20.0,
        "height_px": (ymax - ymin) / 20.0,
        "fps": frame_rate,
        "main_frame_count": frame_count,
        "tag_summary": {str(k): v for k, v in tag_counts.most_common(25)},
        "frame_labels": list(dict.fromkeys(frame_labels))[:120],
        "exports": exports[:120],
        "symbols": symbols[:120],
        "interesting_as2_strings": interesting_as2[:180],
        "edit_text_cn": list(dict.fromkeys(text_snippets))[:80],
    }
    OUT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"SWF {sig} v{version} | {report['width_px']}x{report['height_px']} @ {frame_rate}fps | frames={frame_count}")
    print(f"Labels={len(report['frame_labels'])} Exports={len(exports)} Symbols={len(symbols)} AS2Strings={len(as2_strings)}")
    print("Top labels:", report["frame_labels"][:35])
    print("Exports:", [e["name"] for e in exports[:40]])
    print("CN texts:", report["edit_text_cn"][:30])


def extract_as2_pool(code: bytes, counter: Counter):
    p = 0
    n = len(code)
    while p < n:
        op = code[p]
        p += 1
        if op == 0:
            break
        if op >= 0x80:
            if p + 2 > n:
                break
            ln = struct.unpack_from("<H", code, p)[0]
            p += 2
            payload = code[p:p + ln]
            p += ln
            if op == 0x88 and len(payload) >= 2:  # ActionConstantPool
                cnt = struct.unpack_from("<H", payload, 0)[0]
                q = 2
                for _ in range(cnt):
                    nul = payload.find(b"\x00", q)
                    if nul == -1:
                        break
                    s = payload[q:nul].decode("utf-8", errors="ignore")
                    if 1 <= len(s) <= 80:
                        counter[s] += 1
                    q = nul + 1


if __name__ == "__main__":
    parse_swf(SWF_PATH)
