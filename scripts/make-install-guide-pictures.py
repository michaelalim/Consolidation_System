"""Draws the Windows install guide pictures (public/install-guide). Run from the project folder:
    python3 scripts/make-install-guide-pictures.py public/install-guide desktop/icons/icon.png
"""
import base64, io, sys
from pathlib import Path
from PIL import Image
OUT = Path(sys.argv[1]); ICON = Path(sys.argv[2])
im = Image.open(ICON).convert("RGBA").resize((128, 128), Image.LANCZOS)
buf = io.BytesIO(); im.save(buf, "PNG"); ICON64 = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()

W, H = 720, 420
FONT = "Segoe UI, Arial, Helvetica, sans-serif"
RED = "#e11d48"
APP = "DepEd Region VI Financial Statements"

def svg(body, w=W, h=H, bg="#eef2f7"):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="{FONT}">'
            f'<rect width="{w}" height="{h}" rx="18" fill="{bg}"/>{body}</svg>')

def t(x, y, s, size=16, weight=400, fill="#1f2937", anchor="start"):
    s = s.replace("&", "&amp;").replace("<", "&lt;")
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}">{s}</text>'

def ring(x, y, w, h, r=10):
    # red highlight around the thing to click
    return (f'<rect x="{x-7}" y="{y-7}" width="{w+14}" height="{h+14}" rx="{r+6}" fill="none" stroke="{RED}" stroke-width="4"/>')

def cursor(x, y, scale=1.6):
    return (f'<g transform="translate({x},{y}) scale({scale})"><path d="M0 0 L0 22 L6 17 L10 26 L14 24 L10 15 L18 15 Z" '
            f'fill="#ffffff" stroke="#111827" stroke-width="1.6" stroke-linejoin="round"/></g>')

def window(x, y, w, h, title, body, title_bg="#ffffff", title_fg="#111827", icon=True):
    ic = f'<image href="{ICON64}" x="{x+12}" y="{y+8}" width="20" height="20"/>' if icon else ""
    tx = x + (40 if icon else 14)
    return (f'<g><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>'
            f'<path d="M{x} {y+36} V{y+10} a10 10 0 0 1 10 -10 H{x+w-10} a10 10 0 0 1 10 10 V{y+36} Z" fill="{title_bg}"/>'
            f'<line x1="{x}" y1="{y+36}" x2="{x+w}" y2="{y+36}" stroke="#e2e8f0"/>{ic}'
            f'{t(tx, y+24, title, 13, 600, title_fg)}'
            f'{t(x+w-70, y+24, "—", 14, 400, title_fg)}{t(x+w-44, y+24, "☐", 13, 400, title_fg)}{t(x+w-20, y+24, "✕", 13, 400, title_fg)}'
            f'{body}</g>')

def button(x, y, w, h, label, primary=False):
    fill = "#2563eb" if primary else "#f1f5f9"; fg = "#ffffff" if primary else "#111827"
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{"#1d4ed8" if primary else "#94a3b8"}"/>'
            f'{t(x+w/2, y+h/2+5, label, 14, 600, fg, "middle")}')

def browser(body, url="", url_hl=False):
    addr = (f'<rect x="150" y="78" width="420" height="30" rx="15" fill="#f1f5f9" stroke="#cbd5e1"/>'
            f'{t(170, 98, "🔒 " + url, 14, 400, "#111827")}')
    hl = ring(150, 78, 420, 30, 15) if url_hl else ""
    return (f'<rect x="40" y="30" width="640" height="360" rx="12" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5"/>'
            f'<path d="M40 70 V42 a12 12 0 0 1 12 -12 H668 a12 12 0 0 1 12 12 V70 Z" fill="#e2e8f0"/>'
            f'<rect x="58" y="38" width="190" height="32" rx="8" fill="#ffffff"/>'
            f'{t(72, 59, "New Tab", 13, 500)}{t(640, 56, "✕", 13)}'
            f'<rect x="40" y="70" width="640" height="46" fill="#ffffff"/>'
            f'{t(62, 99, "←", 18, 400, "#64748b")}{t(92, 99, "→", 18, 400, "#94a3b8")}{t(122, 99, "⟳", 17, 400, "#64748b")}'
            f'{addr}{hl}<line x1="40" y1="116" x2="680" y2="116" stroke="#e2e8f0"/>{body}')

pics = {}

# 1. Open Chrome or Edge from the taskbar
taskbar = (f'<rect x="0" y="0" width="{W}" height="{H}" rx="18" fill="url(#wall)"/>'
  '<defs><linearGradient id="wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e3a8a"/><stop offset="1" stop-color="#60a5fa"/></linearGradient></defs>'
  f'<rect x="0" y="352" width="{W}" height="68" fill="#f8fafc" fill-opacity="0.92"/>'
  # start button
  '<g transform="translate(212,370)"><rect width="13" height="13" fill="#0ea5e9"/><rect x="15" width="13" height="13" fill="#0ea5e9"/><rect y="15" width="13" height="13" fill="#0ea5e9"/><rect x="15" y="15" width="13" height="13" fill="#0ea5e9"/></g>'
  '<rect x="256" y="368" width="150" height="34" rx="17" fill="#ffffff" stroke="#cbd5e1"/>' + t(276, 391, "🔍 Search", 14, 400, "#475569") +
  # Edge
  '<g transform="translate(440,368)"><circle cx="17" cy="17" r="16" fill="#0ea5e9"/><path d="M6 20 C8 8 26 6 29 18 C24 14 14 15 13 22 C12 28 20 30 26 27 C20 34 8 31 6 20 Z" fill="#22c55e"/></g>'
  # Chrome
  '<g transform="translate(496,368)"><circle cx="17" cy="17" r="16" fill="#ef4444"/><path d="M17 17 L3 25 A16 16 0 0 0 26 31 Z" fill="#22c55e"/><path d="M17 17 L26 31 A16 16 0 0 0 33 13 Z" fill="#facc15"/><circle cx="17" cy="17" r="7" fill="#ffffff"/><circle cx="17" cy="17" r="5" fill="#3b82f6"/></g>'
  + ring(440, 368, 90, 34, 17) + cursor(520, 374, 1.4) +
  t(485, 340, "Edge or Chrome", 18, 700, "#ffffff", "middle"))
pics["step1-open-browser"] = svg(taskbar, bg="#1e3a8a")

# 2. Type the address
pics["step2-type-address"] = svg(browser(
  t(360, 220, "Click the long bar at the top,", 20, 600, "#334155", "middle") +
  t(360, 250, "type the address, then press Enter.", 20, 600, "#334155", "middle") +
  f'<rect x="270" y="290" width="180" height="44" rx="8" fill="#f1f5f9" stroke="#94a3b8"/>' + t(360, 318, "Enter ↵", 18, 700, "#111827", "middle"),
  url="github.com/michaelalim/Revamped-version/releases", url_hl=True) + cursor(560, 108))

# 3. Click the Windows file
rows = ""
files = [("DepEd-RO6-Financial-Statements-Mac-1.0.0.dmg", False),
         ("DepEd-RO6-Financial-Statements-Windows-Portable-1.0.0.exe", False),
         ("DepEd-RO6-Financial-Statements-Windows-Setup-1.0.0.exe", True),
         ("Source code (zip)", False)]
for i, (f, hl) in enumerate(files):
    y = 218 + i * 38
    rows += (f'<rect x="70" y="{y}" width="580" height="32" rx="6" fill="{"#eff6ff" if hl else "#ffffff"}" stroke="#e2e8f0"/>'
             f'{t(84, y+21, "📦  " + f, 14, 600 if hl else 400, "#1d4ed8" if hl else "#334155")}')
    if hl: rows += ring(70, y, 580, 32, 6) + cursor(596, y + 16)
pics["step3-click-windows-file"] = svg(browser(
  t(70, 152, "DepEd RO6 Financial Statements", 20, 700, "#111827") +
  t(70, 196, "▾ Assets", 16, 700, "#111827") + rows,
  url="github.com/michaelalim/Revamped-version/releases"))

# 4. Open the downloaded file
pics["step4-open-file"] = svg(browser(
  f'<rect x="340" y="124" width="320" height="150" rx="10" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5"/>'
  + t(358, 152, "Downloads", 16, 700, "#111827")
  + f'<rect x="358" y="166" width="38" height="38" rx="6" fill="#e0e7ff"/>' + t(377, 192, "⬇", 18, 700, "#3730a3", "middle")
  + t(408, 182, "…Windows-Setup-1.0.0.exe", 13, 600, "#111827") + t(408, 200, "Done", 12, 400, "#16a34a")
  + t(408, 252, "Open file", 15, 700, "#1d4ed8") + ring(400, 234, 96, 26, 6) + cursor(492, 256)
  + t(210, 330, "Wait for the download to finish first.", 16, 600, "#475569", "middle"),
  url="github.com/michaelalim/Revamped-version/releases")
  + f'<g transform="translate(600,84)"><rect width="26" height="22" rx="4" fill="#e2e8f0"/>{t(13,16,"⬇",14,700,"#1d4ed8","middle")}</g>')

# 5. Blue warning: More info, then Run anyway
blue = "#1e3a8a"
def smartscreen(x, more):
    body = (f'<rect x="{x}" y="40" width="320" height="330" fill="{blue}"/>'
            + t(x+20, 84, "Windows protected your PC", 19, 600, "#ffffff")
            + t(x+20, 118, "Microsoft Defender SmartScreen", 13, 400, "#dbeafe")
            + t(x+20, 136, "stopped an unrecognized app", 13, 400, "#dbeafe")
            + t(x+20, 154, "from starting.", 13, 400, "#dbeafe"))
    if more:
        body += t(x+20, 196, "More info", 15, 700, "#ffffff") + f'<line x1="{x+20}" y1="200" x2="{x+92}" y2="200" stroke="#fff"/>' + ring(x+16, 180, 82, 24, 6) + cursor(x+96, 202)
        body += f'<rect x="{x+210}" y="320" width="92" height="34" fill="#ffffff" fill-opacity="0.15" stroke="#ffffff"/>' + t(x+256, 342, "Don't run", 13, 600, "#ffffff", "middle")
    else:
        body += t(x+20, 196, "App: …Windows-Setup-1.0.0.exe", 12, 400, "#dbeafe") + t(x+20, 214, "Publisher: Unknown publisher", 12, 400, "#dbeafe")
        body += f'<rect x="{x+110}" y="320" width="92" height="34" fill="#ffffff" fill-opacity="0.15" stroke="#ffffff"/>' + t(x+156, 342, "Run anyway", 13, 600, "#ffffff", "middle")
        body += ring(x+110, 320, 92, 34, 4) + cursor(x+196, 350)
        body += f'<rect x="{x+210}" y="320" width="92" height="34" fill="#ffffff" fill-opacity="0.15" stroke="#ffffff"/>' + t(x+256, 342, "Don't run", 13, 600, "#ffffff", "middle")
    return body
pics["step5-run-anyway"] = svg(
  smartscreen(20, True) + f'<circle cx="360" cy="205" r="18" fill="#ffffff"/>' + t(360, 212, "→", 20, 700, "#1e3a8a", "middle") + smartscreen(380, False)
  + f'<circle cx="44" cy="30" r="16" fill="{RED}"/>' + t(44, 36, "1", 16, 700, "#fff", "middle")
  + f'<circle cx="404" cy="30" r="16" fill="{RED}"/>' + t(404, 36, "2", 16, 700, "#fff", "middle"), bg="#e2e8f0")

# 6. User Account Control: Yes
uac = (f'<rect x="130" y="40" width="460" height="340" rx="10" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5"/>'
  f'<rect x="130" y="40" width="460" height="44" rx="10" fill="#1e40af"/><rect x="130" y="70" width="460" height="14" fill="#1e40af"/>'
  + t(150, 68, "User Account Control", 14, 600, "#ffffff")
  + t(150, 118, "Do you want to allow this app to", 18, 600, "#111827")
  + t(150, 142, "make changes to your device?", 18, 600, "#111827")
  + f'<image href="{ICON64}" x="150" y="166" width="48" height="48"/>'
  + t(210, 186, APP, 14, 700, "#111827") + t(210, 206, "Publisher: Unknown", 12, 400, "#475569")
  + button(150, 316, 200, 40, "Yes", True) + button(370, 316, 200, 40, "No")
  + ring(150, 316, 200, 40, 6) + cursor(330, 350))
pics["step6-click-yes"] = svg(uac)

# 7. Setup: Install
setup = window(110, 40, 500, 340, f"{APP} Setup",
  t(130, 104, "Choose Install Location", 18, 700, "#111827")
  + t(130, 132, "The app will be installed in this folder.", 14, 400, "#475569")
  + t(130, 150, "You don't need to change it.", 14, 400, "#475569")
  + f'<rect x="130" y="182" width="360" height="32" rx="4" fill="#f8fafc" stroke="#94a3b8"/>'
  + t(140, 203, "C:\\Program Files\\DepEd Region VI Fin…", 13, 400, "#334155")
  + button(500, 182, 90, 32, "Browse…")
  + f'<line x1="110" y1="300" x2="610" y2="300" stroke="#e2e8f0"/>'
  + button(300, 318, 90, 36, "< Back") + button(400, 318, 90, 36, "Install", True) + button(500, 318, 90, 36, "Cancel")
  + ring(400, 318, 90, 36, 6) + cursor(484, 350))
pics["step7-click-install"] = svg(setup)

# 8. Setup: Finish
finish = window(110, 40, 500, 340, f"{APP} Setup",
  f'<rect x="111" y="77" width="150" height="222" fill="#0f2744"/><image href="{ICON64}" x="146" y="148" width="80" height="80"/>'
  + t(280, 110, "Completing the Setup", 18, 700, "#111827")
  + t(280, 140, "The app has been installed", 14, 400, "#475569") + t(280, 158, "on your computer.", 14, 400, "#475569")
  + f'<rect x="280" y="190" width="18" height="18" rx="3" fill="#2563eb"/>' + t(289, 204, "✓", 13, 700, "#fff", "middle")
  + t(306, 204, "Run the app now", 14, 400, "#111827")
  + f'<line x1="110" y1="300" x2="610" y2="300" stroke="#e2e8f0"/>'
  + button(400, 318, 90, 36, "Finish", True) + button(500, 318, 90, 36, "Cancel")
  + ring(400, 318, 90, 36, 6) + cursor(484, 350))
pics["step8-click-finish"] = svg(finish)

# 9. Desktop icon
desk = ('<defs><linearGradient id="wall2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e3a8a"/><stop offset="1" stop-color="#60a5fa"/></linearGradient></defs>'
  f'<rect width="{W}" height="{H}" rx="18" fill="url(#wall2)"/>'
  + f'<g opacity="0.85"><rect x="40" y="40" width="60" height="48" rx="6" fill="#facc15"/>{t(70,112,"Documents",12,500,"#fff","middle")}</g>'
  + f'<g opacity="0.85"><rect x="44" y="140" width="52" height="52" rx="6" fill="#e2e8f0"/>{t(70,214,"Recycle Bin",12,500,"#fff","middle")}</g>'
  + f'<rect x="300" y="120" width="120" height="150" rx="10" fill="#ffffff" fill-opacity="0.18"/>'
  + f'<image href="{ICON64}" x="320" y="134" width="80" height="80"/>'
  + t(360, 236, "DepEd Region VI", 13, 600, "#ffffff", "middle") + t(360, 254, "Financial Statements", 13, 600, "#ffffff", "middle")
  + ring(300, 120, 120, 150, 10) + cursor(404, 200)
  + t(360, 330, "Double-click to open", 22, 700, "#ffffff", "middle"))
pics["step9-open-app"] = svg(desk, bg="#1e3a8a")

for name, content in pics.items():
    (OUT / f"{name}.svg").write_text(content, encoding="utf-8")
print(len(pics), "pictures written")
