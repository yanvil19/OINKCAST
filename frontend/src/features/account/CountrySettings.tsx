import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { changeCountry } from "../../api/account";
import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { Button } from "../../components/Button";
import { Notice } from "../../components/Notice";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { CountryField } from "./CountryField";

type Props = {
  me: Me;
};

/**
 * Share a country for the landing page's world map, change it, or stop sharing it
 * (FRONTEND.md section 6). Optional, like in the welcome step.
 */
export function CountrySettings({ me }: Props) {
  const queryClient = useQueryClient();
  // The form's draft, starting from what the server has saved.
  const [country, setCountry] = useState(me.country);

  const countryChange = useMutation({
    mutationFn: changeCountry,
    onSuccess: (updatedMe) => queryClient.setQueryData(ME_QUERY_KEY, updatedMe),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    countryChange.mutate(country);
  }

  const isUnchanged = country === me.country;

  return (
    <div className="space-y-4">
      <h2 className="text-xl">Country</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <CountryField
          value={country}
          onChange={(newCountry) => {
            setCountry(newCountry);
            countryChange.reset();
          }}
        />
        {countryChange.isSuccess && <Notice tone="success">Your country choice is saved.</Notice>}
        {countryChange.error && <Notice tone="error">{describeApiError(countryChange.error)}</Notice>}
        <Button type="submit" disabled={countryChange.isPending || isUnchanged}>
          {countryChange.isPending ? "Saving..." : "Save country"}
        </Button>
      </form>
    </div>
  );
}
