"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { DateField } from "@/components/date-field";
import Link from "@/components/intent-link";
import { TextAreaField } from "@/components/text-area-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";

import { saveOffer } from "../actions";
import type { Offer } from "../offers";

const text = (value: number | null | undefined) => (value == null ? "" : String(value));

export function OfferCard({
  jobId,
  company,
  role,
  offer,
}: {
  jobId: string;
  company: string;
  role: string;
  offer: Offer;
}) {
  const router = useRouter();
  const [payPer, setPayPer] = useState(offer.pay_per ?? "year");
  const [startOn, setStartOn] = useState(offer.start_on ?? "");
  const [answerBy, setAnswerBy] = useState(offer.answer_by ?? "");
  const [said, setSaid] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const id = (field: string) => `offer-${field}-${jobId}`;
  const changed = () => setSaid("");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const amount = (name: string) => (value(name) === "" ? null : Number(value(name)));
    start(async () => {
      const { error } = await saveOffer(jobId, {
        base_pay: amount("base_pay"),
        pay_per: payPer,
        bonus: amount("bonus"),
        location: value("location") || null,
        start_on: startOn || null,
        answer_by: answerBy || null,
        notes: value("notes") || null,
      }).catch(() => ({ error: "Could not reach the server." }));
      setError(error && `Couldn't save this offer. ${error}`);
      setSaid(error ? "" : "Saved.");
      if (!error) router.refresh();
    });
  }

  return (
    <Card as="section" padding="lg" aria-label={`${role} at ${company}`} className="h-full">
      <h2 className="text-subtitle text-ink truncate" title={company}>
        {company}
      </h2>
      <Link
        href={`/applications/${encodeURIComponent(jobId)}`}
        title={role}
        className="text-body text-ink-meta hover:text-brand focus-visible:ring-brand-ring block truncate rounded-xs focus-visible:ring-2 focus-visible:outline-none"
      >
        {role}
      </Link>
      <form onSubmit={save} onChange={changed} className="mt-4 flex flex-col gap-4">
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
          <TextField
            id={id("base")}
            name="base_pay"
            label="Base Pay ($)"
            type="number"
            inputMode="decimal"
            min={0}
            max={10000000}
            step="any"
            defaultValue={text(offer.base_pay)}
          />
          <SelectField
            id={id("per")}
            label="Per"
            value={payPer}
            onValueChange={(value) => {
              setPayPer(value as "year" | "hour");
              changed();
            }}
            options={[
              { value: "year", label: "Year" },
              { value: "hour", label: "Hour" },
            ]}
          />
        </div>
        <TextField
          id={id("bonus")}
          name="bonus"
          label="Bonus ($)"
          type="number"
          inputMode="decimal"
          min={0}
          max={10000000}
          step="any"
          defaultValue={text(offer.bonus)}
        />
        <TextField
          id={id("location")}
          name="location"
          label="Location"
          maxLength={200}
          defaultValue={offer.location ?? ""}
        />
        <DateField
          id={id("start")}
          label="Start Date"
          value={startOn}
          onValueChange={(value) => {
            setStartOn(value);
            changed();
          }}
          placeholder="Pick a day"
          clearable
        />
        <DateField
          id={id("answer")}
          label="Answer By"
          value={answerBy}
          onValueChange={(value) => {
            setAnswerBy(value);
            changed();
          }}
          placeholder="Pick a day"
          clearable
        />
        <TextAreaField
          id={id("notes")}
          name="notes"
          label="Notes"
          rows={3}
          grow
          maxLength={2000}
          placeholder="Equity, benefits, relocation"
          defaultValue={offer.notes ?? ""}
        />
        {error && (
          <p role="alert" className="text-note text-danger">
            {error}
          </p>
        )}
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
          <p role="status" className="text-note text-ink-meta">
            {said}
          </p>
        </div>
      </form>
    </Card>
  );
}
