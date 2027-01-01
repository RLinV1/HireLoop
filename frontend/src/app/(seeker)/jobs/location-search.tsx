"use client";

import { useId, useState } from "react";

import { SearchPicker } from "@/components/filter-controls";
import { SelectField } from "@/components/ui/select-field";
import { suggestPlaces } from "@/lib/place-actions";

import {
  isNearCity,
  MAX_CITIES,
  MILES_OPTIONS,
  pickLocations,
  type FeedFilters,
} from "./filter-query";
import type { JobLocationOption } from "./listings";

type Picked = Pick<FeedFilters, "places" | "near" | "miles">;

export function LocationSearch({
  locations,
  places,
  near,
  miles: picked,
  onChange,
}: Picked & { locations: JobLocationOption[]; onChange: (change: Partial<Picked>) => void }) {
  const id = useId();
  const [miles, setMiles] = useState(picked);

  const suggestCities = async (typed: string) =>
    (await suggestPlaces(typed))
      .filter(({ name }) => isNearCity(name) && (near.length < MAX_CITIES || near.includes(name)))
      .map(({ name }) => ({ value: name, label: name, note: "City" }));

  return (
    <div className="flex w-0 min-w-full items-start gap-2">
      <div className="min-w-0 flex-1">
        <SearchPicker
          label="Places"
          placeholder="City, state or country"
          empty="No place by that name."
          options={locations.map(({ code, label }) => ({
            value: code,
            label,
            nested: code.includes("-"),
            note: code.includes("-") ? "State" : "Country",
          }))}
          values={[...places, ...near]}
          onChange={(values) => onChange({ ...pickLocations({ places, near }, values), miles })}
          suggest={suggestCities}
        />
      </div>
      <SelectField
        id={`${id}-miles`}
        label="Distance"
        hideLabel
        className="w-28 shrink-0"
        triggerClassName="h-9 py-0 data-[size=default]:h-9"
        options={MILES_OPTIONS}
        value={String(miles)}
        disabled={near.length === 0}
        onValueChange={(value) => {
          setMiles(Number(value));
          onChange({ miles: Number(value) });
        }}
      />
    </div>
  );
}
