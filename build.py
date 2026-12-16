"""Builds index.html from the WORKS list below.

Add a work: copy an entry, save its picture as images/cards/<id>.jpg, then run
    python3 build.py
Works without a picture get a plain typographic plate until one is added.
Uses macOS `sips` to make the lighter plate images in images/plates/.
"""
import base64, os, re, struct, subprocess, tempfile
from html import escape

GH = "https://github.com/vishinoo/"
SUB = "https://vishinary.substack.com/p/"
ME = {"GitHub": "https://github.com/vishinoo",
      "LinkedIn": "https://www.linkedin.com/in/vishnukrishnamurthy",
      "Substack": "https://vishinary.substack.com/"}

FILTERS = [("all", "All"), ("finance", "Finance"), ("comp-sci", "Comp-sci"),
           ("creative", "Creative"), ("essays", "Essays")]

# (id, title, kind, section, text, links[, image path])
WORKS = [
    ("grove", "Grove", "Wearable agent", "comp-sci",
     "A voice in your glasses that remembers your life. Press a ring, talk into Bluetooth glasses, and it handles Gmail, Calendar and Docs and drives your Mac. Built in React Native and Swift.",
     [("Visit site", "https://noctusai.org/grove"), ("GitHub", GH + "GROVE"), ("Read the essay", SUB + "building-grove")]),
    ("tickr", "Tickr", "iPhone app", "finance",
     "A trading journal that scores your market calls against real prices. 6,500+ downloads and 3M+ views. Built with React Native and Supabase.",
     [("Visit site", "https://vishinoo.github.io/Tickr-Trade-Tracker/"), ("GitHub", GH + "Tickr-Trade-Tracker")]),
    ("racer", "Racer", "Painting, 2023", "creative", "", [], "images/painting1.webp"),
    ("modelcraft", "ModelCraft", "Game", "finance",
     "Speedrun 3-statement, DCF, LBO and comps models in the browser, graded live by a spreadsheet formula engine I wrote from scratch. In story mode, you race seven masters of finance for the Modeling World Cup.",
     [("Play it", "https://vishinoo.github.io/modelcraft/"), ("GitHub", GH + "modelcraft")]),
    ("the-palantir-question", "The Palantir Question", "Essay", "creative",
     "What happens when software stops being a tool and becomes the thing an organization runs on?",
     [("Read the essay", SUB + "the-palantir-question")]),
    ("noctus", "Noctus", "Company", "comp-sci",
     "The company I'm building around AI that does real work for people. Two versions have shipped, and the third is in the works.",
     [("Visit site", "https://noctusai.org")]),
    ("noctus-v1", "Noctus V1", "Product", "comp-sci",
     "AI agents for small businesses. Hire one from a marketplace of 74, or describe one in a sentence. Connect Twilio, Gmail or Shopify, and it runs on its own whenever a call is missed or an order lands. React, Express and Supabase.",
     [("GitHub", GH + "noctus-v1")]),
    ("noctus-v2", "Noctus V2", "Product", "comp-sci",
     "Tell it what you're trying to accomplish and it builds you an AI app for that goal, with its own data, agents, commands and dashboard. It keeps working after you close the tab, and replans as you log progress.",
     [("GitHub", GH + "noctus-v2")]),
    ("valuation-mda-space", "Valuation: MDA Space", "Essay", "finance",
     "Part one of the valuation series. A full teardown of MDA Space and what its price already assumes.",
     [("Read the essay", SUB + "whats-priced-in-a-full-teardown-of")]),
    ("miseo", "Miseo", "Product", "comp-sci",
     "Restaurants film a shot list on their phone. Miseo edits it into vertical video, writes the hooks with Claude, schedules the posts and tracks the sales.",
     [("GitHub", GH + "miseo")]),
    ("the-tyranny-of-the-self", "The Tyranny of the Self", "Essay", "creative",
     "Is the pursuit of self-interest humanity's greatest virtue or its most sophisticated vice?",
     [("Read the essay", SUB + "the-tyranny-of-the-self")]),
    ("quantai", "QuantAI", "Tool", "finance",
     "A factor-based equity decision engine: four-factor scoring, Monte Carlo VaR, portfolio impact and an AI analyst on top. FastAPI and yfinance.",
     [("GitHub", GH + "QuantAI")]),
    ("joblin", "Joblin", "Agent", "comp-sci",
     "Finds jobs, tailors your resume and cover letter, fills in the application and emails the hiring team. Runs locally, and free with Ollama.",
     [("Visit site", "https://vishinoo.github.io/joblin/"), ("GitHub", GH + "joblin")]),
    ("belly", "Belly", "Painting, 2022", "creative", "", [], "images/painting2.webp"),
    ("the-m-a-supercycle", "The M&A Supercycle", "Essay", "finance",
     "Why the next trillion dollars of deals is really an argument about scale.",
     [("Read the essay", SUB + "the-m-and-a-supercycle")]),
    ("panoptes-ems", "Panoptes EMS", "Hackathon build", "comp-sci",
     "Evidence-backed incident intelligence for 911 dispatch: an agent that investigates across maps, the web and Slack, and sources every claim it makes.",
     [("GitHub", GH + "panoptes_ems")]),
    ("open-lbo-dcf-studio", "Open LBO / DCF Studio", "Tool", "finance",
     "Drop in a 10-K and get an LBO and a DCF back: IRR and MOIC, WACC sensitivities, and an AI analyst that reviews the assumptions. Runs entirely in the browser.",
     [("Open it", "https://vishinoo.github.io/Open-LBO-DCF-Studio/"), ("GitHub", GH + "Open-LBO-DCF-Studio")]),
    ("valuation-burford-capital", "Valuation: Burford Capital", "Essay", "finance",
     "Part two of the valuation series. Valuing a litigation finance company with leverage math.",
     [("Read the essay", SUB + "valuing-burford-capital-with-leverage")]),
    ("nook", "Nook", "iPhone app", "creative",
     "A cosy pixel-art pet house with home-screen widgets: pets with personalities, minigames, and a life that carries on while you're away.",
     [("GitHub", GH + "nook")]),
    ("the-contrarian-s-dilemma", "The Contrarian's Dilemma", "Essay", "creative",
     "When is being wrong actually the right strategy?",
     [("Read the essay", SUB + "the-contrarians-dilemma")]),
    ("rally", "Rally", "iPhone app, in development", "comp-sci",
     "Study with your friends and actually get work done. Rooms share one focus timer, everyone's goal is visible, phones go away, and finishing earns points. I built it because our study sessions kept turning into hangouts.",
     [("Visit site", "https://vishinoo.github.io/rally/"), ("GitHub", GH + "rally")]),
    ("bloom", "Bloom", "Desktop app", "finance",
     "A market terminal with live quotes, news scored for price impact, an ML ranking model and a lab for testing strategies. Python and FastAPI.",
     [("GitHub", GH + "bloom")]),
    ("ipos-are-losing-importance", "IPOs Are Losing Importance", "Essay", "finance",
     "What happens when the best companies don't need public markets.",
     [("Read the essay", SUB + "the-death-of-the-ipo")]),
    ("oddity", "Oddity", "Platform", "comp-sci",
     "An open-source sports betting quant platform. Search any NBA game for model probabilities, de-vigged market prices, team form and head-to-head. Paper trading only.",
     [("GitHub", GH + "oddity")]),
    ("valuation-palantir", "Valuation: Palantir", "Essay", "finance",
     "Part three of the valuation series. Palantir and the price of perfection.",
     [("Read the essay", SUB + "whats-priced-in-palantir-and-the")]),
    ("waystar", "Waystar", "Publication", "creative",
     "My Substack: companies, capital, technology, and the ideas shaping the next generation of exceptional businesses.",
     [("Subscribe", ME["Substack"])]),
    ("everything-i-ve-built-in-2026", "Everything I've Built in 2026", "Essay", "comp-sci",
     "A roundup of what I built this year and what I'm building now.",
     [("Read the essay", SUB + "my-building-this-summer")]),
    ("10-underrated-companies", "10 Underrated Companies", "Essay", "finance",
     "The businesses everything depends on that nobody has heard of.",
     [("Read the essay", SUB + "companies-that-shouldnt-exist")]),
    ("poker-bot", "Poker Bot", "Game", "comp-sci",
     "A terminal poker trainer that teaches EV, combinatorics and Monte Carlo equity level by level, against a bot that coaches you. Pure Python.",
     [("GitHub", GH + "poker-bot")]),
    ("the-search-for-the-next-great-company", "The Search for the Next Great Company", "Essay", "finance",
     "A framework for finding zero-to-one businesses before the market does.",
     [("Read the essay", SUB + "the-search-for-the-next-great-company")]),
]


def sips(*args):
    return subprocess.run(["sips", *map(str, args)], check=True, capture_output=True, text=True).stdout


def pixels(path, w, h):
    """Rows of (r, g, b) for an image resized to w x h, read through a BMP."""
    with tempfile.TemporaryDirectory() as d:
        out = os.path.join(d, "x.bmp")
        sips("-s", "format", "bmp", "-z", h, w, path, "--out", out)
        b = open(out, "rb").read()
    off = struct.unpack_from("<I", b, 10)[0]
    bw, bh, _, bpp = struct.unpack_from("<iiHH", b, 18)
    n, stride = bpp // 8, (bw * bpp // 8 + 3) // 4 * 4
    rows = [[(b[p + 2], b[p + 1], b[p]) for p in range(off + y * stride, off + y * stride + bw * n, n)]
            for y in range(abs(bh))]
    return rows[::-1] if bh > 0 else rows


def plate(id, src):
    """Make the light plate image; return (path, w, h, pale tint of its average colour)."""
    if not os.path.exists(src):
        return None
    out = f"images/plates/{id}.jpg"
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(src):
        sips("-s", "format", "jpeg", "-s", "formatOptions", 78, "-Z", 1000, src, "--out", out)
    info = sips("-g", "pixelWidth", "-g", "pixelHeight", out)
    w, h = (int(re.search(k + r": (\d+)", info)[1]) for k in ("pixelWidth", "pixelHeight"))
    px = [p for row in pixels(out, 12, 12) for p in row]
    avg = [sum(p[i] for p in px) / len(px) for i in range(3)]
    mean = sum(avg) / 3
    tint = [max(0, min(255, round(241 + (c - mean) * .5))) for c in avg]
    return out, w, h, "rgb(%d %d %d)" % tuple(tint)


def work(w):
    id, title, kind, section, text, links = w[:6]
    p = plate(id, w[6] if len(w) > 6 else f"images/cards/{id}.jpg")
    tags = section + (" essays" if kind == "Essay" else "")
    if p:
        src, pw, ph, tint = p
        face = f'<img src="{src}" width="{pw}" height="{ph}" alt="" draggable="false">'
    else:
        pw, ph, tint = 1000, 640, "rgb(241 241 241)"
        face = f'<span class="type">{escape(title)}</span>'
    a = "".join(f'<a href="{escape(u)}" target="_blank" rel="noopener">{escape(l)}</a>' for l, u in links)
    body = f"<p>{escape(text)}</p>" if text else ""
    return f"""      <li class="work" id="work-{id}" data-id="{id}" data-tags="{tags}" data-ratio="{pw / ph:.4f}" data-tint="{tint}">
        <a class="plate" href="#{id}" aria-label="{escape(title)}, {escape(kind)}" draggable="false">{face}</a>
        <div class="label" aria-hidden="true"><b>{escape(title)}</b><span>{escape(kind)}</span></div>
        <div class="info"><h2>{escape(title)}</h2><p class="kind">{escape(kind)}</p>{body}<div class="links">{a}</div></div>
      </li>
"""


def mosaic(src, cols):
    info = sips("-g", "pixelWidth", "-g", "pixelHeight", src)
    w, h = (int(re.search(k + r": (\d+)", info)[1]) for k in ("pixelWidth", "pixelHeight"))
    rows = round(cols * h / w)
    raw = bytes(c for row in pixels(src, cols, rows) for p in row for c in p)
    with open("mosaic.js", "w") as f:
        f.write("// Generated by build.py: the painting sampled down to one colour per character.\n"
                f'window.MOSAIC={{cols:{cols},rows:{rows},data:"{base64.b64encode(raw).decode()}"}};\n')


if __name__ == "__main__":
    os.makedirs("images/plates", exist_ok=True)
    count = lambda k: sum(k == "all" or k == w[3] or (k == "essays" and w[2] == "Essay") for w in WORKS)
    html = open("template.html").read()
    html = html.replace("{{works}}", "".join(map(work, WORKS)))
    html = html.replace("{{filters}}", "".join(
        f'<a href="#{k}" data-filter="{k}">{n}<sup>{count(k)}</sup></a>' for k, n in FILTERS))
    for k, u in ME.items():
        html = html.replace("{{%s}}" % k, u)
    open("index.html", "w").write(html)
    mosaic("images/plates/racer.jpg", 96)
    # Old section addresses keep working
    for old, new in [("finance", "finance"), ("comp-sci", "comp-sci"), ("creative", "creative"), ("misc", "about")]:
        open(f"{old}.html", "w").write(
            f'<!DOCTYPE html><meta charset="utf-8"><title>Vishnu Krishnamurthy</title>'
            f'<meta http-equiv="refresh" content="0; url=index.html#{new}"><a href="index.html#{new}">Continue</a>\n')
    print(f"built index.html with {len(WORKS)} works")
    for w in WORKS:
        if len(w) < 7 and not os.path.exists(f"images/cards/{w[0]}.jpg"):
            print(f"  no picture yet: images/cards/{w[0]}.jpg")
