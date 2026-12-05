import type { Metadata } from "next";
import { NHTSA_RECALLS_URL } from "@/lib/site";

// Drafted 2 Dec 2026 at Sam's request. Have a lawyer review before launch (see claude.md).
// Still to add once Sam decides: the governing state, and a contact address.

export const metadata: Metadata = {
  title: "Terms of use",
  description: "Tuunup shows public owner-complaint and recall data. It is not a mechanic, can't diagnose your car, and isn't responsible for repairs, parts or damage.",
  alternates: { canonical: "/terms" },
};

const UPDATED = "December 2026";

export default function TermsPage() {
  return (
    <main className="wrap narrow">
      <div className="veh">
        <p className="eyebrow">Updated {UPDATED}</p>
        <h1 className="display">Terms of use</h1>
        <p className="answer">The short version: Tuunup shows you what other owners have reported about your car. It is not a mechanic. Use it to know what to ask about, then have a qualified mechanic look at your car.</p>
      </div>

      <div className="prose" style={{ paddingBlock: 32 }}>
        <h2>1. What Tuunup is</h2>
        <p>Tuunup lists problems that owners have reported to the National Highway Traffic Safety Administration (NHTSA) for each car and model year, along with the recalls and manufacturer service bulletins NHTSA publishes. We group those reports by the part involved and label them by how soon they may need attention. By using the site you agree to these terms.</p>

        <h2>2. Not a mechanic, not a diagnosis</h2>
        <p>Tuunup is general information about a model of car. It does not know the condition, history, mileage, trim or maintenance of your car, and it cannot diagnose a problem with it. Nothing on the site is professional, mechanical, safety or legal advice. A problem being listed does not mean your car has it, and a problem not being listed does not mean your car is free of it.</p>
        <p>Before you repair, replace, buy or keep driving on anything, have a qualified mechanic inspect your car. If you think your car is unsafe, stop driving it.</p>

        <h2>3. Where the information comes from, and its limits</h2>
        <ul>
          <li>Owner complaints are reported by the public and are not verified by NHTSA or by us. They can be incomplete, mistaken or duplicated.</li>
          <li>The counts, mileage ranges and labels on each page are worked out from those reports by a fixed formula, and the plain-English wording is written with the help of AI software from the reports themselves. Either can be wrong.</li>
          <li>A recall listed for a model year may already have been fixed on your car, or may not apply to it. Only your VIN can tell you. Check it at <a href={NHTSA_RECALLS_URL}>nhtsa.gov/recalls</a> or with a dealer.</li>
          <li>Information can be out of date. We update it from time to time, not continuously.</li>
        </ul>
        <p>Tuunup is not affiliated with or endorsed by NHTSA or any carmaker. Make and model names belong to their owners and are used only to identify the cars.</p>

        <h2>4. Parts and stores</h2>
        <p>Where Tuunup links to parts, the parts are sold by other companies under their own terms. We don&apos;t sell, ship, install or warrant any part, and we aren&apos;t responsible for a store&apos;s prices, products, delivery, returns or fitment. Confirm with the seller, or your mechanic, that a part fits your exact car before you buy or install it. When you buy through a store link, we may earn a commission. It never changes which parts we list.</p>

        <h2>5. Your responsibility</h2>
        <p>You decide what to do with your car. Any repair, part, purchase or decision to keep driving is your choice and at your own risk, including work you do yourself.</p>

        <h2>6. No warranty</h2>
        <p>The site and everything on it are provided &quot;as is&quot; and &quot;as available&quot;, without warranties of any kind, express or implied, including accuracy, completeness, fitness for a particular purpose and non-infringement, to the fullest extent the law allows.</p>

        <h2>7. Limit of liability</h2>
        <p>To the fullest extent the law allows, Tuunup and the people behind it are not liable for any loss or damage arising from your use of the site or reliance on its information. That includes damage to any vehicle or property, injury, repair or replacement costs, parts bought from third parties, and indirect, incidental or consequential losses, however caused. Where the law does not allow us to exclude liability entirely, our total liability is limited to US$50.</p>

        <h2>8. Changes</h2>
        <p>We may change the site or these terms at any time. The date at the top shows when the terms last changed. Continuing to use the site means you accept the current terms.</p>
      </div>
    </main>
  );
}
