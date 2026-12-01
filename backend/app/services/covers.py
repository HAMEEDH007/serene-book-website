from html import escape

PALETTES: dict[str, tuple[str, str, str, str]] = {
    "sage": ("#2D4A3E", "#84A98C", "#F6F1E7", "#D9C7A3"),
    "terracotta": ("#6E352C", "#D48166", "#FAF4EB", "#E8C5B0"),
    "indigo": ("#243047", "#6B82A8", "#F4F6FA", "#C4D1E6"),
    "ochre": ("#59421E", "#C69749", "#FAF5E8", "#EAD4A4"),
    "plum": ("#42293D", "#9B6A8F", "#F9F3F7", "#DEC5D8"),
    "slate": ("#2B363B", "#738B94", "#F4F7F8", "#C8D6DB"),
    "moss": ("#314228", "#88A068", "#F5F7EE", "#D3DEC0"),
    "umber": ("#4B362A", "#A67B5B", "#F9F4EE", "#DFCBB8"),
}


def render_book_cover_svg(title: str, author: str, genre: str, palette_key: str = "sage") -> str:
    """Generate a bespoke literary editorial SVG cover for a book."""
    bg, accent, paper, border = PALETTES.get(palette_key, PALETTES["sage"])
    safe_title = escape(title)
    safe_author = escape(author)
    safe_genre = escape(genre.upper())

    words = safe_title.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if len(candidate) <= 18:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    lines = lines[:4]

    title_tspans = "".join(
        f'<tspan x="210" dy="{0 if idx == 0 else 44}">{line}</tspan>'
        for idx, line in enumerate(lines)
    )

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 600" width="420" height="600" role="img" aria-label="{safe_title} cover">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="{bg}"/>
      <stop offset="100%" stop-color="#19211D"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="62%" r="45%">
      <stop offset="0%" stop-color="{accent}" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="{bg}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="420" height="600" rx="12" fill="url(#bgGrad)"/>
  <rect width="420" height="600" rx="12" fill="url(#glow)"/>
  <rect x="24" y="24" width="372" height="552" rx="6" fill="none" stroke="{border}" stroke-opacity="0.45" stroke-width="1.5"/>
  <rect x="34" y="34" width="352" height="532" rx="4" fill="none" stroke="{border}" stroke-opacity="0.2" stroke-width="1"/>
  <text x="210" y="76" text-anchor="middle" fill="{border}" font-family="Georgia, serif" font-size="11" letter-spacing="3.5">{safe_genre}</text>
  <line x1="150" y1="94" x2="270" y2="94" stroke="{accent}" stroke-width="1" stroke-opacity="0.7"/>
  <text x="210" y="185" text-anchor="middle" fill="{paper}" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="600">{title_tspans}</text>
  <g transform="translate(210, 395)" opacity="0.88">
    <circle cx="0" cy="0" r="56" fill="none" stroke="{accent}" stroke-width="1.2"/>
    <circle cx="0" cy="0" r="38" fill="none" stroke="{border}" stroke-width="0.9" stroke-dasharray="3 4"/>
    <path d="M0 -34 C14 -16, 14 16, 0 34 C-14 16, -14 -16, 0 -34 Z" fill="{accent}" fill-opacity="0.45" stroke="{paper}" stroke-width="1"/>
    <path d="M-34 0 C-16 -14, 16 -14, 34 0 C16 14, -16 14, -34 0 Z" fill="{accent}" fill-opacity="0.25" stroke="{border}" stroke-width="0.8"/>
  </g>
  <line x1="120" y1="504" x2="300" y2="504" stroke="{border}" stroke-opacity="0.45" stroke-width="1"/>
  <text x="210" y="534" text-anchor="middle" fill="{paper}" font-family="Georgia, serif" font-size="16" letter-spacing="1.2">{safe_author}</text>
  <text x="210" y="556" text-anchor="middle" fill="{border}" fill-opacity="0.7" font-family="Georgia, serif" font-size="10" letter-spacing="2.5">SERENE PRESS</text>
</svg>"""
