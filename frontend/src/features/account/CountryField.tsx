import { useId } from "react";

import { SelectField } from "../../components/SelectField";
import { MAP_COUNTRIES } from "../landing/worldMapPixels";

// Shown under the field everywhere it's asked, so players know exactly what it's for.
export const COUNTRY_NOTE =
  "Only used for the world map on the home page: while you're online, one pixel of your country lights up. It never shows your exact location, and nobody can see who lives in which country.";

type Props = {
  /** An ISO code like "PH", or "" for not sharing one. */
  value: string;
  onChange: (country: string) => void;
};

/**
 * The optional country (FRONTEND.md section 5): the player chooses it, or leaves it empty.
 * Nothing is guessed from the IP address or a Google or Discord account. The list is the
 * countries on the landing page's world map.
 */
export function CountryField({ value, onChange }: Props) {
  const noteId = useId();

  return (
    <div className="space-y-2">
      <SelectField
        label="Country (optional)"
        name="country"
        value={value}
        aria-describedby={noteId}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Don't share my country</option>
        {MAP_COUNTRIES.map((country) => (
          <option key={country.code} value={country.code}>
            {country.name}
          </option>
        ))}
      </SelectField>
      <p id={noteId} className="text-sm text-ink-faint">
        {COUNTRY_NOTE}
      </p>
    </div>
  );
}
