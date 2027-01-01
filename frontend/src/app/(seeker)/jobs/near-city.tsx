"use client";

import { useId, useState } from "react";

import { RemovableChip } from "@/components/ui/chip";
import { SelectField } from "@/components/ui/select-field";
import { SuggestField } from "@/components/ui/suggest-field";
import { suggestPlaces } from "@/lib/place-actions";

import { isNearCity, MAX_CITIES, MILES_OPTIONS, type FeedFilters } from "./filter-query";

type Near = Pick<FeedFilters, "near" | "miles">;

export function NearCity({
  near,
  miles: picked,
  onCities,
  onMiles,
}: Near & { onCities: (near: string[], miles: number) => void; onMiles: (miles: number) => void }) {
  const id = useId();
  const [typed, setTyped] = useState("");
  const [miles, setMiles] = useState(picked);

  const suggestCities = async (text: string) =>
    near.length >= MAX_CITIES
      ? []
      : (await suggestPlaces(text)).filter(({ name }) => isNearCity(name) && !near.includes(name));

  return (
    <div className="flex w-full flex-col gap-2.5">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <SuggestField
            id={`${id}-city`}
            label="City"
            placeholder="Search a US city"
            maxLength={100}
            value={typed}
            onValueChange={setTyped}
            onPick={(city) => {
              setTyped("");
              onCities([...near, city], miles);
            }}
            suggest={suggestCities}
          />
        </div>
        <SelectField
          id={`${id}-miles`}
          label="Distance"
          className="w-32 shrink-0"
          options={MILES_OPTIONS}
          value={String(miles)}
          disabled={near.length === 0}
          onValueChange={(value) => {
            setMiles(Number(value));
            onMiles(Number(value));
          }}
        />
      </div>
      {near.length > 0 && (
        <ul aria-label="Picked Cities" className="flex w-0 min-w-full flex-wrap gap-2">
          {near.map((city) => (
            <li key={city}>
              <RemovableChip
                removeLabel={`Remove ${city}`}
                onRemove={() =>
                  onCities(
                    near.filter((other) => other !== city),
                    miles,
                  )
                }
              >
                {city}
              </RemovableChip>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
