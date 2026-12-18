// /llms.txt: a plain-text map of the site for AI answer engines (the llms.txt convention).
// Built from the same catalog as the sitemap, so it lists exactly the pages that are indexed.

import { carPath, getCatalog, MIN_ISSUES_TO_INDEX, vehicleName } from "@/lib/library";
import { SITE_URL } from "@/lib/site";

export const revalidate = 86400;

export async function GET() {
  const catalog = await getCatalog();
  const cars = catalog
    .map((e) => ({ e, years: e.years.filter((y) => y.issues >= MIN_ISSUES_TO_INDEX).map((y) => y.year) }))
    .filter((c) => c.years.length);

  const lines = [
    "# Tuunup",
    "",
    "> The parts most likely to fail on a specific car and model year, ranked by how soon to deal with them. Built from owner complaints, recalls and manufacturer service bulletins filed with NHTSA, the US vehicle safety agency.",
    "",
    "Each year page lists known problems with: the part involved, what the owner notices, how many owners reported it for that year, the usual mileage, related service bulletins, and a label (Replace now, Plan for it, Keep an eye on it). Recalls are listed separately, and so are extended warranties: parts the carmaker agreed to cover for longer, with the length, the conditions and a link to the carmaker's document. Years in the same generation share most of their problems, and each year shows its own report count.",
    "",
    "Tuunup is general information about a model of car, not a diagnosis of any one car. Owner complaints are unverified. Whether a recall applies to a specific car depends on its VIN (nhtsa.gov/recalls).",
    "",
    "## Cars",
    "",
    ...cars.map(({ e, years }) =>
      `- [${vehicleName(e)}](${SITE_URL}${carPath(e)}): ${years.length} model year${years.length > 1 ? "s" : ""}, ${years[0]}–${years[years.length - 1]}. Year pages: ${SITE_URL}${carPath(e)}/<year>`),
    "",
    "## Other",
    "",
    `- [How Tuunup ranks problems](${SITE_URL}/how-it-works): sources, generations and the fixed urgency rules`,
    `- [Terms of use](${SITE_URL}/terms)`,
    `- [Sitemap](${SITE_URL}/sitemap.xml)`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
