"""Builds the four section pages (finance.html, comp-sci.html, creative.html, misc.html).

To add work: add a card to the right list in SECTIONS below, then run
    python3 build.py

Card background images: save a picture as images/cards/<slug>.jpg, where the slug
is printed next to each card when you build (e.g. images/cards/modelcraft.jpg).
Cards without one get a soft colour gradient instead.
"""
import re
from html import escape


def slug(title):
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")

GH = "https://github.com/vishinoo/"
SUB = "https://vishinary.substack.com/p/"
SUBSTACK = "https://vishinary.substack.com/"

TABS = [("Finance", "finance.html"), ("Comp-Sci", "comp-sci.html"),
        ("Creative", "creative.html"), ("Misc", "misc.html")]

# Each card: (kind, title, writing, [(link label, url), ...])
SECTIONS = {
    "finance.html": {
        "name": "Finance", "num": "01", "image": "images/finance.jpg",
        "intro": "Valuation, modelling and markets: tools I built to do the work faster, "
                 "and essays on what the market has already priced in.",
        "cards": [
            ("Tool", "ModelCraft",
             "Speedrun 3-statement, DCF, LBO and comps models in the browser, graded live by a "
             "spreadsheet formula engine I wrote from scratch. Story mode: the Modeling World Cup, "
             "seven timed 1v1 races against masters of finance.",
             [("GitHub", GH + "modelcraft"), ("Live", "https://vishinoo.github.io/modelcraft/")]),
            ("Tool", "Open LBO / DCF Studio",
             "Drop in a 10-K and get an LBO and a DCF back: IRR and MOIC, WACC sensitivities, "
             "and an AI analyst that reviews the assumptions. Runs entirely in the browser.",
             [("GitHub", GH + "Open-LBO-DCF-Studio"),
              ("Live", "https://vishinoo.github.io/Open-LBO-DCF-Studio/")]),
            ("Tool", "QuantAI",
             "A factor-based equity decision engine: four-factor scoring, Monte Carlo VaR, "
             "portfolio impact and an AI analyst on top. FastAPI and yfinance.",
             [("GitHub", GH + "QuantAI")]),
            ("Tool", "Bloom",
             "A desktop market terminal with live quotes, news scored for price impact, an ML "
             "ranking model and a lab for testing strategies. Python and FastAPI.",
             [("GitHub", GH + "bloom")]),
            ("App", "Tickr",
             "A trading journal that scores your market calls against real prices. "
             "React Native and Supabase, with 6,500+ downloads and 3M+ views.",
             [("GitHub", GH + "Tickr-Trade-Tracker"),
              ("Live", "https://vishinoo.github.io/Tickr-Trade-Tracker/")]),
            ("Essay", "Valuation: MDA Space",
             "Valuation Series, Part 1. A full teardown of MDA Space and what its price "
             "already assumes.",
             [("Read", SUB + "whats-priced-in-a-full-teardown-of")]),
            ("Essay", "Valuation: Burford Capital",
             "Valuation Series, Part 2. Valuing a litigation finance company with leverage math.",
             [("Read", SUB + "valuing-burford-capital-with-leverage")]),
            ("Essay", "Valuation: Palantir",
             "Valuation Series, Part 3. Palantir and the price of perfection.",
             [("Read", SUB + "whats-priced-in-palantir-and-the")]),
            ("Essay", "The M&A Supercycle",
             "Why the next trillion dollars of deals is really an argument about scale.",
             [("Read", SUB + "the-m-and-a-supercycle")]),
            ("Essay", "IPOs Are Losing Importance",
             "What happens when the best companies don't need public markets.",
             [("Read", SUB + "the-death-of-the-ipo")]),
            ("Essay", "10 Underrated Companies",
             "The businesses everything depends on that nobody has heard of.",
             [("Read", SUB + "companies-that-shouldnt-exist")]),
            ("Essay", "The Search for the Next Great Company",
             "A framework for finding zero-to-one businesses before the market does.",
             [("Read", SUB + "the-search-for-the-next-great-company")]),
        ],
    },
    "comp-sci.html": {
        "name": "Comp-Sci", "num": "02", "image": "images/comp-sci.jpg",
        "intro": "Agents, apps and systems: software that does real work for people.",
        "cards": [
            ("Agent", "Grove",
             "A voice in your glasses that remembers your life. Press a ring, talk into "
             "Bluetooth glasses, and it handles Gmail, Calendar and Docs and drives your Mac. "
             "React Native and Swift.",
             [("Site", "https://noctusai.org/grove"), ("GitHub", GH + "GROVE"),
              ("Essay", SUB + "building-grove")]),
            ("Company", "Noctus",
             "The company I'm building around AI that does real work for people. Two versions "
             "have shipped so far, each below with its code, and the third is in the works.",
             [("Site", "https://noctusai.org")]),
            ("Product", "Noctus V1",
             "AI agents for small businesses. Hire an agent from a marketplace of 74 (an "
             "after-hours call catcher for a plumber, a quote follow-up) or describe one in a "
             "sentence. Connect Twilio, Gmail or Shopify, and it runs on its own whenever a call "
             "is missed or an order lands. Each agent is a workflow of triggers, AI steps and "
             "actions. React, Express and Supabase.",
             [("GitHub", GH + "noctus-v1")]),
            ("Product", "Noctus V2",
             "Tell it what you're trying to accomplish and it builds you an AI app for that goal, "
             "with its own data, uploads, team of agents, commands and dashboard. The app keeps "
             "working after you close the tab: agents run on schedules, and a goal loop sets "
             "today's mission and replans as you log progress. Apps can be published so others "
             "can add them.",
             [("GitHub", GH + "noctus-v2")]),
            ("Agent", "Joblin",
             "Finds jobs, tailors your resume and cover letter, fills in the application and "
             "emails the hiring team. Runs locally, and free with Ollama.",
             [("GitHub", GH + "joblin"), ("Live", "https://vishinoo.github.io/joblin/")]),
            ("Hackathon", "Panoptes EMS",
             "Evidence-backed incident intelligence for 911 dispatch: an agent that investigates "
             "across maps, the web and Slack, and sources every claim it makes.",
             [("GitHub", GH + "panoptes_ems")]),
            ("Platform", "Oddity",
             "An open-source sports betting quant platform. Search any NBA game for model "
             "probabilities, de-vigged market prices, team form and head-to-head. Paper trading only.",
             [("GitHub", GH + "oddity")]),
            ("Product", "Miseo",
             "Restaurants film a shot list on their phone; Miseo edits it into vertical video, "
             "writes the hooks with Claude, schedules the posts and tracks the sales.",
             [("GitHub", GH + "miseo")]),
            ("App", "Rally",
             "Study with your friends and actually get work done. Rooms share one focus timer, "
             "everyone's goal is visible, phones go away, and finishing earns points. I built it "
             "because our study sessions kept turning into hangouts. iPhone app in development.",
             [("Live", "https://vishinoo.github.io/rally/"), ("GitHub", GH + "rally")]),
            ("Essay", "Everything I've Built in 2026",
             "A roundup of what I built this year and what I'm building now.",
             [("Read", SUB + "my-building-this-summer")]),
            ("Profile", "GitHub",
             "Everything else lives here: LBO engines, quant tools, AI agents and iOS apps.",
             [("GitHub", "https://github.com/vishinoo")]),
        ],
    },
    "creative.html": {
        "name": "Creative", "num": "03", "image": "images/creative.jpg",
        "intro": "Paintings, writing, ideas and things made for the fun of it.",
        # Paintings shown full-size above the boxes: (image file, caption)
        "gallery": [
            ("images/painting1.webp", "racer, 2023"),
            ("images/painting2.webp", "belly, 2022"),
        ],
        "cards": [
            ("Publication", "Waystar",
             "My Substack: an exploration of companies, capital, technology, and the ideas "
             "shaping the next generation of exceptional businesses.",
             [("Subscribe", SUBSTACK)]),
            ("Essay", "The Tyranny of the Self",
             "Is the pursuit of self-interest humanity's greatest virtue or its most "
             "sophisticated vice?",
             [("Read", SUB + "the-tyranny-of-the-self")]),
            ("Essay", "The Contrarian's Dilemma",
             "When is being wrong actually the right strategy?",
             [("Read", SUB + "the-contrarians-dilemma")]),
            ("Essay", "The Palantir Question",
             "What happens when software stops being a tool and becomes the thing an "
             "organization runs on?",
             [("Read", SUB + "the-palantir-question")]),
            ("App", "Nook",
             "A cosy pixel-art pet house for iPhone with home-screen widgets: pets with "
             "personalities, minigames, and a life that carries on while you're away.",
             [("GitHub", GH + "nook")]),
        ],
    },
    "misc.html": {
        "name": "Misc", "num": "04", "image": "images/misc.jpg",
        "intro": "Everything else: background, side projects and where to find me.",
        "cards": [
            ("About", "Vishnu Krishnamurthy",
             "A passionate builder and aspiring entrepreneur and VC. Made $100k+ in ecommerce, "
             "and built Tickr into an app with 6,500+ downloads and 3M+ views. BCom at the "
             "University of Alberta, class of '28. Previously a financial engineer at Flare Risk Labs.",
             [("Contact me", "https://www.linkedin.com/in/vishnukrishnamurthy"),
              ("GitHub", "https://github.com/vishinoo")]),
            ("Game", "Poker Bot",
             "A terminal poker trainer that teaches EV, combinatorics and Monte Carlo equity "
             "level by level, against a bot that coaches you. Pure Python.",
             [("GitHub", GH + "poker-bot")]),
            ("Writing", "Waystar on Substack",
             "Essays on companies, capital and technology. Twelve so far, and counting.",
             [("Subscribe", SUBSTACK)]),
        ],
    },
}


def card(kind, title, text, links):
    links_html = "".join(
        f'<a href="{escape(u)}" target="_blank" rel="noopener">{escape(l)} &rarr;</a>'
        for l, u in links)
    bg = f'images/cards/{slug(title)}.jpg'
    return (f'      <article class="card card-{slug(title)}">\n'
            f'        <div class="card-bg"><img src="{bg}" alt="" loading="lazy"></div>\n'
            f'        <span class="kind">{escape(kind)}</span>\n'
            f'        <h3>{escape(title)}</h3>\n'
            f'        <p>{escape(text)}</p>\n'
            f'        <div class="links">{links_html}</div>\n'
            f'      </article>\n')


def page(file, s):
    active = ' class="active"'
    tabs = "\n".join(
        f'        <a href="{f}"{active if f == file else ""}>{n}</a>'
        for n, f in TABS)
    cards = "".join(card(*c) for c in s["cards"])
    gallery = ""
    if s.get("gallery"):
        items = "".join(
            f'      <figure class="art"><div class="slot"><img src="{escape(src)}" alt="{escape(cap)}"></div>'
            f'<figcaption>{escape(cap)}</figcaption></figure>\n'
            for src, cap in s["gallery"])
        gallery = f'    <div class="gallery">\n{items}    </div>\n'

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{s['name']} | Vishnu Krishnamurthy</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <!-- generated by build.py: edit there, not here -->
  <section class="panel">
    <div class="text">
      <nav class="nav">
{tabs}
      </nav>
      <div class="block">
        <span class="index">{s['num']}</span>
        <h2>{s['name']}</h2>
        <p>{escape(s['intro'])}</p>
      </div>
      <a class="name" href="index.html">Vishnu Krishnamurthy</a>
    </div>
    <div class="slot"><img src="{s['image']}" alt=""></div>
  </section>

  <main class="grid-wrap">
{gallery}    <div class="grid">
{cards}    </div>
  </main>

  <script src="slots.js"></script>
</body>
</html>
"""


if __name__ == "__main__":
    for file, s in SECTIONS.items():
        with open(file, "w") as f:
            f.write(page(file, s))
        print(f"wrote {file} ({len(s['cards'])} cards)")
        for c in s["cards"]:
            print(f"    images/cards/{slug(c[1])}.jpg")
