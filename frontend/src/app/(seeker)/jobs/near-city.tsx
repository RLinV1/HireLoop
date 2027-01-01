"use client";

import { useId, useState } from "react";

import { SelectField } from "@/components/ui/select-field";
import { SuggestField } from "@/components/ui/suggest-field";
import { suggestPlaces } from "@/lib/place-actions";

import { isNearCity, MILES_OPTIONS, type FeedFilters } from "./filter-query";

type Near = Pick<FeedFilters, "near" | "miles">;

const suggestCities = async (typed: string) =>
  (await suggestPlaces(typed)).filter((place) => isNearCity(place.name));

export function NearCity({
  near,
  miles: picked,
  onChange,
}: Near & { onChange: (next: Near) => void }) {
  const id = useId();
  const [typed, setTyped] = useState(near ?? "");
  const [miles, setMiles] = useState(picked);

  return (
    <div className="flex w-full items-end gap-2">
      <div className="min-w-0 flex-1">
        <SuggestField
          id={`${id}-city`}
          label="Near a City"
          placeholder="New York, NY"
          maxLength={100}
          value={typed}
          onValueChange={(value) => {
            setTyped(value);
            if (near != null) onChange({ near: null, miles });
          }}
          onPick={(city) => {
            setTyped(city);
            onChange({ near: city, miles });
          }}
          suggest={suggestCities}
        />
      </div>
      <SelectField
        id={`${id}-miles`}
        label="Distance"
        hideLabel
        className="w-32 shrink-0"
        options={MILES_OPTIONS}
        value={String(miles)}
        disabled={near == null}
        onValueChange={(value) => {
          setMiles(Number(value));
          onChange({ near, miles: Number(value) });
        }}
      />
    </div>
  );
}
