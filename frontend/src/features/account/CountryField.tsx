import { useId } from "react";

import { SelectField } from "../../components/SelectField";
import { MAP_COUNTRIES } from "../landing/worldMapPixels";

// Shown under the field everywhere it's asked (sign-up, welcome step, account settings), so
// players know it's optional and exactly what it's for.
export const COUNTRY_NOTE =
  "Optional. Your country is only used for the world map on Oinkcast's front page: while you're online, one pixel of your country lights up. It isn't used anywhere else, it never shows your exact location, and nobody can see which country you chose.";

type Props = {
  /** An ISO code like "PH", or "" for not sharing one. */
  value: string;
  onChange: (country: string) => void;
};

/**
 * The optional country (FRONTEND.md section 5): the player chooses it, or leaves it on "Don't
 * share my country". Only the landing page's world map uses it. Nothing is guessed from the IP
 * address or a Google or Discord account. The list is the countries on that map.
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
