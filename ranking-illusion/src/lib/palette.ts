/**
 * One meaning per color, everywhere on the site. Categorical pairs were checked with the dataviz
 * palette validator (lightness band, chroma, colour-blind separation, contrast) on the surface they
 * are drawn on: light = PAPER, dark = INK.
 *
 *   our models ............ forest (light) / deep lime (dark)
 *   naive / raw count ..... lavender
 *   neighborhood A / B .... plum / slate indigo (always also labelled "A" / "B")
 *   decoy ................. mustard
 *   app-style recipes ..... warm grey (neutral)
 *   map intensity ......... neutral ink ramp (no hue implies safe or unsafe)
 *   bump chart ............ stays = ink, leaves = lavender, enters = clay
 */
export const C = {
  ink: "#171717",
  ink2: "#2B2B28",
  ink3: "#3D3D38",
  paper: "#F4F4EE",
  paper2: "#EAEAE2",
  white: "#FBFBF7",
  muted: "#6B6B63",
  mutedDark: "#A3A39A",
  grid: "#E2E2DA",
  rule: "#D3D3C9",
  lime: "#D7F75B", // UI accent on dark surfaces (not a chart series)

  ours: "#2D7A4F",
  oursDark: "#86A81C",
  oursSoft: "#A9CDB7",
  naive: "#7C6CC4",
  naiveDark: "#8F7EE0",
  naiveSoft: "#DCD6F3",
  a: "#9C3D7A",
  aDark: "#D46AAE",
  b: "#4F5BA8",
  bDark: "#7F8CE6",
  decoy: "#A8841C",
  decoyDark: "#B8922A",
  decoyText: "#D9B65A",
  app: "#8E8E84",
  leaves: "#7C6CC4",
  enters: "#BC6438",
  historical: "#55554D",
} as const;

/** Sequential, single neutral hue: light = fewer reports, dark = more. */
export const RAMP = ["#ECECE4", "#D3D3C8", "#B0B0A3", "#87877A", "#5A5A50", "#262622"];

/** Diagonal hatch used for every forecast mark (texture, so forecasts never rely on colour alone). */
export const FORECAST_HATCH = `repeating-linear-gradient(135deg, ${C.oursSoft} 0 3px, ${C.white} 3px 6px)`;
