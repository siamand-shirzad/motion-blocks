import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { CountryWheel, COUNTRIES, type Country } from "@/blocks/country-wheel";

export const meta: BlockMeta = {
  slug: "country-wheel",
  title: "Country wheel",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "A drum of countries with dialling codes for a phone field. Flick it into the lens, tap a row, or focus it and type a name to jump.",
  controls: [
    { name: "curve", label: "Curve", type: "range", min: 0, max: 30, default: 20, unit: "°" },
    { name: "magnify", label: "Lens zoom", type: "range", min: 0, max: 20, default: 8, unit: "%" },
    { name: "showDial", label: "Dial codes", type: "boolean", default: true },
  ],
};

export default function Demo({ curve, magnify, showDial }: { curve: number; magnify: number; showDial: boolean }) {
  const [country, setCountry] = useState<Country>(COUNTRIES.find((c) => c.code === "GB")!);
  return (
    <div className="flex flex-col items-center gap-2.5">
      <p className="text-xs text-muted-foreground">
        Mobile number <span dir="ltr" className="font-medium text-foreground tabular-nums">{country.dial} 7700 900123</span>
      </p>
      <CountryWheel value={country.code} onChange={setCountry} curve={curve} magnify={magnify} showDial={showDial} itemHeight={40} />
    </div>
  );
}
