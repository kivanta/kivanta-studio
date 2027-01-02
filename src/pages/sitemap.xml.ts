import type { APIRoute } from "astro";

// Add a page here when it is finished and should appear in search.
// The Journal stays out until it has a real article.
const pages = ["/", "/trail-maps/", "/websites/", "/privacy/"];

export const GET: APIRoute = ({ site }) => {
  const urls = pages
    .map((path) => `  <url><loc>${new URL(path, site)}</loc></url>`)
    .join("\n");

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml" } }
  );
};
