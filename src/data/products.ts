// The studio's own products. The homepage renders from this list, so a new
// product is one entry here plus one genuine screenshot in public/images.
// The first entry is shown large.

export interface Product {
  name: string;
  kind: string;
  status: string;
  summary: string;
  points?: string[];
  links: { label: string; href: string }[];
  image: { src: string; srcset?: string; width: number; height: number; alt: string };
  caption?: string;
}

// Set this only when the Google Play production listing is public.
const FERN_MAPS_PLAY_URL: string | null = null;

const FERN_MAPS_APP_STORE_URL =
  "https://apps.apple.com/app/fern-maps-geopdf-offline-maps/id6844294166";

export const products: Product[] = [
  {
    name: "Fern Maps",
    kind: "MOBILE APP",
    status: FERN_MAPS_PLAY_URL
      ? "iPhone, iPad and Android"
      : "On the App Store, not yet in the EU. Android is in testing",
    summary:
      "Open official GeoPDF maps on your phone and see where you are on them, even without an internet connection.",
    points: [
      "Free, with no account and no ads",
      "Maps, pins and tracks stay on your phone by default",
      "Finds free official maps, or opens your own GeoPDF",
    ],
    links: [
      { label: "Get it on the App Store", href: FERN_MAPS_APP_STORE_URL },
      ...(FERN_MAPS_PLAY_URL
        ? [{ label: "Get it on Google Play", href: FERN_MAPS_PLAY_URL }]
        : []),
      { label: "Visit fernmaps.com", href: "https://fernmaps.com/" },
    ],
    image: {
      src: "/images/products/gps-on-official-map-720.webp",
      srcset:
        "/images/products/gps-on-official-map-360.webp 360w, /images/products/gps-on-official-map-720.webp 720w",
      width: 720,
      height: 1573,
      alt: "Fern Maps showing a position on an official USGS topographic map.",
    },
    caption: "Real app screen, USGS sample map, simulated position",
  },
  {
    name: "Kivanta Scout",
    kind: "WEB TOOL",
    status: "Live",
    summary:
      "Reads the public code behind an AI agent and shows what that evidence can, and cannot, establish.",
    links: [{ label: "Open Kivanta Scout", href: "https://kivantascout.com" }],
    image: {
      src: "/images/work/scout-desktop.png",
      width: 1440,
      height: 900,
      alt: "Kivanta Scout homepage, with an investigation field and a diagram of discovery, source, checks, and evidence.",
    },
  },
];
