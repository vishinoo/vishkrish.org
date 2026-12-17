"""Builds index.html from the WORKS list below.

Add a work: copy an entry, save its picture as images/cards/<id>.jpg, then run
    python3 build.py
Uses macOS `sips` to crop the square plate images in images/plates/.

Projects with a folder in images/covers/ use that designed cover instead. Those are drawn in
tools/covers/covers.html and rendered with: node tools/covers/render.js
"""
import base64, json, os, re, struct, subprocess, tempfile
from html import escape

GH = "https://github.com/vishinoo/"
SUB = "https://vishinary.substack.com/p/"
ME = {"GitHub": "https://github.com/vishinoo",
      "LinkedIn": "https://www.linkedin.com/in/vishnukrishnamurthy",
      "Substack": "https://vishinary.substack.com/",
      "Email": "vishnu.krishnamurthy19@gmail.com"}

FILTERS = [("all", "All"), ("finance", "Finance"), ("comp-sci", "Comp-sci"),
           ("creative", "Creative"), ("essays", "Essays")]

IN_THE_WORKS = {"grove", "kippo", "noctus", "bloom", "rally"}

# How a layered cover moves: "object" drifts and turns, "rooted" stays on the bottom edge, others only drift
MOTION = {"grove": "object", "noctus": "object", "joblin": "object", "kippo": "object", "nook": "object", "poker-bot": "object", "bloom": "rooted"}

# Essays whose Substack picture is a GIF play it, from videos/<id>.mp4. True: also in the tray, where it matches the cover.
CLIPS = {"the-tyranny-of-the-self": True, "everything-i-ve-built-in-2026": True, "the-price-of-morality": False,
         "the-devil-s-party": True, "you-are-what-you-watch": True, "the-contrarian-s-dilemma": False, "ipos-are-losing-importance": False,
         "the-palantir-question": False, "who-finances-the-ai-revolution": False}
# Where a clip is framed when its picture differs from the cover's
CLIP_AT = {"the-contrarian-s-dilemma": .4, "ipos-are-losing-importance": .5, "the-palantir-question": .5, "who-finances-the-ai-revolution": .3}

# Where the square starts when a wide picture is cropped, from 0 (left or top) to 1. Default: the middle.
CROP = {"valuation-anduril": .7, "the-price-of-morality": .8, "valuation-burford-capital": .85, "the-m-a-supercycle": .72, "ipos-are-losing-importance": .63,
        "the-search-for-the-next-great-company": .08, "everything-i-ve-built-in-2026": .76, "the-tyranny-of-the-self": 0,
        "the-contrarian-s-dilemma": .63, "the-palantir-question": 1, "racer": .2, "belly": .5,
        "the-devil-s-party": .85, "you-are-what-you-watch": .3, "who-finances-the-ai-revolution": .6, "the-startup-of-2030": .15}

# (id, title, kind, section or sections, text, links[, image path])
WORKS = [
    ("grove", "Grove", "Wearable agent", "comp-sci",
     "A voice in your glasses that remembers your life. Press a ring, talk into Bluetooth glasses, and it handles Gmail, Calendar and Docs and drives your Mac. Built in React Native and Swift.",
     [("Visit site", "https://noctusai.org/grove"), ("GitHub", GH + "GROVE"), ("Read the essay", SUB + "building-grove")]),
    ("tickr", "Tickr", "iPhone app", "finance comp-sci",
     "A trading journal that scores your market calls against real prices. 6,500+ downloads and 3M+ views. Built with React Native and Supabase.",
     [("Visit site", "https://vishinoo.github.io/Tickr-Trade-Tracker/"), ("GitHub", GH + "Tickr-Trade-Tracker")]),
    ("racer", "Racer", "Painting, 2023", "creative", "", [], "images/painting1.webp"),
    ("the-price-of-morality", "The Price of Morality", "Essay", "creative",
     "If one life can be traded for five, what is the exchange rate? From the trolley problem to Ozymandias and Light Yagami, on counting lives and where the math breaks.",
     [("Read the essay", SUB + "the-price-of-morality")]),
    ("modelcraft", "ModelCraft", "Game", "finance comp-sci",
     "A pixel-art game about building financial models. Nine finance rivals want your firm's clients, and the first correct spreadsheet wins. Every sheet runs on a formula engine I wrote from scratch.",
     [("Play it", "https://vishinoo.github.io/modelcraft/"), ("GitHub", GH + "modelcraft")]),
    ("the-palantir-question", "The Palantir Question", "Essay", "creative",
     "What happens when software stops being a tool and becomes the thing an organization runs on?",
     [("Read the essay", SUB + "the-palantir-question")]),
    ("kippo", "Kippo", "Company", "comp-sci",
     "I'm building an AI-native operating system for elementary schools. It will bring classroom management, assignments, assessments, student progress and parent communication into one place, so teachers spend less time on admin and more time teaching. The AI supports the teacher, and students still do their own thinking.",
     [("GitHub", GH + "kippo")]),
    ("noctus", "Noctus", "Company", "comp-sci",
     "The AI hub for your whole company. Every team hands work to AI agents in one place. Otto picks the right agent and model for each step, and anything risky waits for a person to sign off.",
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
    ("valuation-anduril", "Valuation: Anduril", "Essay", "finance",
     "Part four of the valuation series. What a $90 billion tender assumes about a private defence company, and why the cash flows only get me about halfway there.",
     [("Read the essay", SUB + "whats-priced-in-anduril-and-the-price")]),
    ("miseo", "Miseo", "Product", "comp-sci",
     "Restaurants film a shot list on their phone. Miseo edits it into vertical video, writes the hooks with Claude, schedules the posts and tracks the sales.",
     [("GitHub", GH + "miseo")]),
    ("the-tyranny-of-the-self", "The Tyranny of the Self", "Essay", "creative",
     "Is the pursuit of self-interest humanity's greatest virtue or its most sophisticated vice?",
     [("Read the essay", SUB + "the-tyranny-of-the-self")]),
    ("the-devil-s-party", "The Devil's Party", "Essay", "creative",
     "If you're free to become anything, what stops you from becoming something terrible? On Satanism, hedonism, love and what evil means.",
     [("Read the essay", SUB + "the-devils-party")]),
    ("quantai", "QuantAI", "Tool", "finance comp-sci",
     "A factor-based equity decision engine: four-factor scoring, Monte Carlo VaR, portfolio impact and an AI analyst on top. FastAPI and yfinance.",
     [("GitHub", GH + "QuantAI")]),
    ("joblin", "Joblin", "Agent", "comp-sci",
     "Finds jobs, tailors your resume and cover letter, fills in the application and emails the hiring team. Runs locally, and free with Ollama.",
     [("Visit site", "https://vishinoo.github.io/joblin/"), ("GitHub", GH + "joblin")]),
    ("belly", "Belly", "Painting, 2022", "creative", "", [], "images/painting2.webp"),
    ("the-m-a-supercycle", "The M&A Supercycle", "Essay", "finance",
     "Why the next trillion dollars of deals is really an argument about scale.",
     [("Read the essay", SUB + "the-m-and-a-supercycle")]),
    ("who-finances-the-ai-revolution", "Who Finances the AI Revolution?", "Essay", "finance",
     "The AI story stopped being a software story. The interesting part is now the balance sheet underneath it.",
     [("Read the essay", SUB + "who-finances-the-ai-revolution")]),
    ("panoptes-ems", "Panoptes EMS", "Hackathon build", "comp-sci",
     "Evidence-backed incident intelligence for 911 dispatch: an agent that investigates across maps, the web and Slack, and sources every claim it makes.",
     [("GitHub", GH + "panoptes_ems")]),
    ("open-lbo-dcf-studio", "Open LBO / DCF Studio", "Tool", "finance",
     "Drop in a 10-K and get an LBO and a DCF back: IRR and MOIC, WACC sensitivities, and an AI analyst that reviews the assumptions. Runs entirely in the browser.",
     [("Open it", "https://vishinoo.github.io/Open-LBO-DCF-Studio/"), ("GitHub", GH + "Open-LBO-DCF-Studio")]),
    ("valuation-burford-capital", "Valuation: Burford Capital", "Essay", "finance",
     "Part two of the valuation series. Valuing a litigation finance company with leverage math.",
     [("Read the essay", SUB + "valuing-burford-capital-with-leverage")]),
    ("the-great-repricing-of-capital", "The Great Repricing of Capital", "Essay", "finance",
     "Why the most dangerous cell in any model is the one nobody argues about.",
     [("Read the essay", SUB + "the-great-repricing-of-capital")]),
    ("nook", "Nook", "iPhone app", "creative",
     "A cosy pixel-art pet house with home-screen widgets: pets with personalities, minigames, and a life that carries on while you're away.",
     [("GitHub", GH + "nook")]),
    ("the-contrarian-s-dilemma", "The Contrarian's Dilemma", "Essay", "creative",
     "When is being wrong actually the right strategy?",
     [("Read the essay", SUB + "the-contrarians-dilemma")]),
    ("you-are-what-you-watch", "You Are What You Watch", "Essay", "creative",
     "Most of what we call a personality is borrowed, from Gone Girl to Don Quixote.",
     [("Read the essay", SUB + "you-are-what-you-watch")]),
    ("rally", "Rally", "iPhone app", "comp-sci",
     "Study with your friends and actually get work done. Rooms share one focus timer, everyone's goal is visible, phones go away, and finishing earns points. I built it because our study sessions kept turning into hangouts.",
     [("Visit site", "https://vishinoo.github.io/rally/"), ("GitHub", GH + "rally")]),
    ("bloom", "Bloom", "Desktop app", "finance",
     "A market terminal with live quotes, news scored for price impact, an ML ranking model and a lab for testing strategies. Python and FastAPI.",
     [("GitHub", GH + "bloom")]),
    ("ipos-are-losing-importance", "IPOs Are Losing Importance", "Essay", "finance",
     "What happens when the best companies don't need public markets.",
     [("Read the essay", SUB + "the-death-of-the-ipo")]),
    ("the-death-of-the-leveraged-buyout", "The Death of the Leveraged Buyout", "Essay", "finance",
     "Private equity has more capital than ever and fewer deals worth doing. How higher-for-longer rates are rewriting the industry.",
     [("Read the essay", SUB + "the-death-of-the-leveraged-buyout")]),
    ("oddity", "Oddity", "Platform", "finance comp-sci",
     "An open-source sports betting quant platform. Search any NBA or NHL game for model probabilities, de-vigged market prices, team form and head-to-head. Paper trading only.",
     [("Open it", "https://vishinoo.github.io/oddity/"), ("GitHub", GH + "oddity")]),
    ("valuation-palantir", "Valuation: Palantir", "Essay", "finance",
     "Part three of the valuation series. Palantir and the price of perfection.",
     [("Read the essay", SUB + "whats-priced-in-palantir-and-the")]),
    ("the-startup-of-2030", "The Startup of 2030", "Essay", "finance",
     "When everyone can build the product, the product stops being the company.",
     [("Read the essay", SUB + "the-startup-of-2030")]),
    ("waystar", "Waystar", "Publication", "creative",
     "My Substack: companies, capital, technology, and the ideas shaping the next generation of exceptional businesses.",
     [("Subscribe", ME["Substack"])]),
    ("everything-i-ve-built-in-2026", "Everything I've Built in 2026", "Essay", "comp-sci",
     "A roundup of what I built this year and what I'm building now.",
     [("Read the essay", SUB + "my-building-this-summer")]),
    ("10-underrated-companies", "10 Underrated Companies", "Essay", "finance",
     "The businesses everything depends on that nobody has heard of.",
     [("Read the essay", SUB + "companies-that-shouldnt-exist")]),
    ("the-capital-stack-of-a-data-center", "The Capital Stack of a Data Center", "Essay", "finance",
     "How project finance quietly became the most important discipline in AI.",
     [("Read the essay", SUB + "the-capital-stack-of-a-data-center")]),
    ("poker-bot", "Poker Bot", "Game", "finance comp-sci",
     "A terminal poker trainer that teaches EV, combinatorics and Monte Carlo equity level by level, against a bot that coaches you. Pure Python.",
     [("GitHub", GH + "poker-bot")]),
    ("when-intelligence-becomes-abundant", "When Intelligence Becomes Abundant", "Essay", "creative",
     "What happens to capitalism when knowing things stops being an advantage?",
     [("Read the essay", SUB + "when-intelligence-becomes-abundant")]),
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


def size(path):
    info = sips("-g", "pixelWidth", "-g", "pixelHeight", path)
    return [int(re.search(k + r": (\d+)", info)[1]) for k in ("pixelWidth", "pixelHeight")]


def square(id, src):
    """Crop a picture to the square that every plate shares."""
    out = f"images/plates/{id}.jpg"
    if not os.path.exists(out) or os.path.getmtime(out) < max(os.path.getmtime(src), os.path.getmtime(__file__)):
        w, h = size(src)
        n, at = min(w, h), CROP.get(id, .5)
        sips("-s", "format", "jpeg", "-s", "formatOptions", 95, "-c", n, n,
             "--cropOffset", max(1, round((h - n) * at)), max(1, round((w - n) * at)), src, "--out", out)
        sips("-s", "formatOptions", 80, "-Z", min(n, 900), out, "--out", out)
    return out


def tint(path):
    """A pale wash of the picture's average colour, for the page behind it."""
    px = [p for row in pixels(path, 12, 12) for p in row]
    avg = [sum(p[i] for p in px) / len(px) for i in range(3)]
    mean = sum(avg) / 3
    return "rgb(%d %d %d)" % tuple(max(0, min(255, round(241 + (c - mean) * .5))) for c in avg)


def work(w):
    id, title, kind, section, text, links = w[:6]
    cover = f"images/covers/{id}"
    if os.path.isdir(cover):                     # designed cover, with layers that float when it is in front
        src = cover + "/flat.webp"
        n = len([f for f in os.listdir(cover) if f[0].isdigit()])
        layers = f' data-scene data-layers="{n}" data-motion="{MOTION.get(id, "drift")}"'
    else:
        photo = w[6] if len(w) > 6 else f"images/cards/{id}.jpg"
        src = square(id, photo)
        layers = f' data-palette="{palette(src)}" data-photo="{photo}" data-at="{CLIP_AT.get(id, CROP.get(id, .5)) * 100:g}%"'
        sky = [p for row in pixels(src, 10, 10)[:2] for p in row]
        if id in CLIPS:
            layers += f' data-clip="videos/{id}"' + (" data-live" if CLIPS[id] else "")
        elif sum(map(sum, sky)) / len(sky) / 3 > 150:          # pale at the top, so the name above it stays dark
            layers += " data-light"
    soon = id in IN_THE_WORKS
    tag = '<span class="tag">In the works</span>' if soon else ""
    a = "".join(f'<a href="{escape(u)}" target="_blank" rel="noopener">{escape(l)}</a>' for l, u in links)
    body = f"<p>{escape(text)}</p>" if text else ""
    tags = section + (" essays" if kind == "Essay" else "")
    return f"""      <li class="work" id="work-{id}" data-id="{id}" data-tags="{tags}" data-tint="{tint(src)}"{layers}>
        <a class="plate" href="#{id}" aria-label="{escape(title)}, {escape(kind)}{", in the works" if soon else ""}" draggable="false"><span class="face"><img src="{src}" width="720" height="720" alt="" loading="lazy" draggable="false">{tag}</span></a>
        <div class="label" aria-hidden="true"><b>{escape(title)}</b><span>{escape(kind)}</span></div>
        <div class="info"><h2>{escape(title)}</h2><p class="kind">{escape(kind)}{tag}</p>{body}<div class="links">{a}</div></div>
      </li>
"""


def palette(path):
    """Four colours out of a picture for its moving backdrop: deep, middle, light and the most vivid."""
    px = sorted((p for row in pixels(path, 24, 24) for p in row), key=lambda p: p[0] * .3 + p[1] * .59 + p[2] * .11)
    band = lambda a, b: [round(sum(p[i] for p in px[int(len(px) * a):int(len(px) * b)]) / (len(px) * (b - a))) for i in range(3)]
    vivid = sorted(px, key=lambda p: max(p) - min(p))[-30:]
    cols = [band(.02, .2), band(.35, .6), band(.8, .97), [round(sum(p[i] for p in vivid) / 30) for i in range(3)]]
    return " ".join("#%02x%02x%02x" % tuple(c) for c in cols)


def scene_data():
    """What the opened projects need inline: Noctus's agents, and the earth texture Bloom uses."""
    src, keep = "tools/covers/src/", {"shapes": [0, 1, 3, 5, 7, 9, 11], "faces": [0, 1, 2, 4, 7, 9, 11]}
    parts = {}
    for name, ids in keep.items():
        svg = open(f"{src}agent-{name}.svg").read()
        parts[name] = "".join(re.search(rf'<symbol id="{name[0]}{i}".*?</symbol>', svg, re.S)[0] for i in ids).replace("\n", " ")
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, "earth.jpg")
        sips("-s", "format", "jpeg", "-s", "formatOptions", 62, "-z", 512, 1024, src + "earth.jpg", "--out", f)
        parts["earth"] = "data:image/jpeg;base64," + base64.b64encode(open(f, "rb").read()).decode()
    with open("scene-data.js", "w") as f:
        f.write("// Generated by build.py from tools/covers/src\nwindow.SCENE_DATA=%s;\n" % json.dumps(parts))


def grains(src):
    """A small copy of the About picture, inlined so the page can read its pixels even from a local file."""
    with tempfile.TemporaryDirectory() as d:
        out = os.path.join(d, "x.jpg")
        sips("-s", "format", "jpeg", "-s", "formatOptions", 82, "-Z", 620, src, "--out", out)
        data = base64.b64encode(open(out, "rb").read()).decode()
    with open("painting.js", "w") as f:
        f.write(f'// Generated by build.py from {src}\nwindow.PAINTING="data:image/jpeg;base64,{data}";\n')


if __name__ == "__main__":
    os.makedirs("images/plates", exist_ok=True)
    count = lambda k: sum(k == "all" or k in w[3].split() or (k == "essays" and w[2] == "Essay") for w in WORKS)
    html = open("template.html").read()
    html = html.replace("{{works}}", "".join(map(work, WORKS)))
    html = html.replace("{{filters}}", "".join(
        f'<a href="#{k}" data-filter="{k}">{n}<sup>{count(k)}</sup></a>' for k, n in FILTERS))
    for k, u in ME.items():
        html = html.replace("{{%s}}" % k, u)
    open("index.html", "w").write(html)
    grains("images/hero.jpg")
    scene_data()
    # Old section addresses keep working
    for old, new in [("finance", "finance"), ("comp-sci", "comp-sci"), ("creative", "creative"), ("misc", "about")]:
        open(f"{old}.html", "w").write(
            f'<!DOCTYPE html><meta charset="utf-8"><title>Vishnu Krishnamurthy</title>'
            f'<meta http-equiv="refresh" content="0; url=index.html#{new}"><a href="index.html#{new}">Continue</a>\n')
    print(f"built index.html with {len(WORKS)} works")
