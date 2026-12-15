# BAR STOCK AI — Brand guidelines

**Single source of truth:** the product interface at `pub/assets/css/main.css`. The public homepage at `pub/index.html`, staff workspace at `pub/app.html`, login, demo screens and all future customer-facing pages must use the same visual identity.

## Brand character

Professional, dependable, operational, modern and calm. It should feel like a premium hospitality operations tool—not a pub theme, brewery label or generic green SaaS template.

## Core colour palette

These values are taken from the current app stylesheet and must not be independently reinvented.

| Token | Hex | Usage |
|---|---|---|
| Background | `#090b10` | Main application/page canvas |
| Panel | `#11151e` | Cards, sidebar and primary surfaces |
| Raised panel | `#171d29` | Secondary surfaces, controls and hover states |
| Border | `#252d3b` | Dividers, outlines and card edges |
| Primary text | `#f2f5fa` | Main headings and readable content |
| Muted text | `#8c98aa` | Supporting text and labels |
| Champagne gold | `#d6ad69` | Brand accent, primary actions, focus and selected states |
| Success green | `#54c69a` | Positive status only |
| Alert red | `#ef7777` | Error/destructive status only |
| Information blue | `#79aaff` | Informational status only |

## Usage rules

- Dark navy is the foundation; slate blue is used to layer surfaces.
- Champagne gold is the signature accent. Use it deliberately, not as a large page background.
- White/off-white is for readable foreground text, not large white cards.
- Green, red and blue are semantic status colours, not alternate brand themes.
- Maintain readable contrast. Never communicate status through colour alone.
- Avoid forest green, cream/beige page backgrounds, copper, bright yellow, purple gradients and unrelated accent palettes.
- Do not change the product palette to match an individual venue's interior or logo. Venue branding can be configurable inside a tenant workspace, while BAR STOCK AI product chrome remains consistent.
- Keep typography, corner radii, shadows, spacing, icon style and button treatment consistent with the Bootstrap-led design in `pub/assets/css/main.css`.
- Use the app's existing Bootstrap 5.3 and Bootstrap Icons dependencies where possible; avoid adding competing UI frameworks.

## CSS tokens

Use the same names/values in new stylesheets:

```css
:root {
  --bg: #090b10;
  --panel: #11151e;
  --panel2: #171d29;
  --line: #252d3b;
  --text: #f2f5fa;
  --muted: #8c98aa;
  --accent: #d6ad69;
  --green: #54c69a;
  --red: #ef7777;
  --blue: #79aaff;
  --radius: 16px;
}
```

## Brand governance

Before adding or changing any customer-facing page:
1. Read this document.
2. Inspect `pub/assets/css/main.css` for the canonical live tokens and components.
3. Reuse the same palette and interaction patterns.
4. Check mobile, tablet and desktop layouts.
5. Check contrast, keyboard focus and reduced-motion behaviour.
6. Update this document if a deliberate brand change is approved; do not quietly introduce new colours in a one-off page.

A brand change must be intentional and applied consistently across the whole product, not patched into one page.
