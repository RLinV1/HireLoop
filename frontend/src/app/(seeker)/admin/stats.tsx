"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { TD, TH } from "@/app/admin/panel";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/shadcn/chart";
import { Card } from "@/components/ui/card";
import { SegmentedToggle } from "@/components/ui/segmented-control";
import {
  dayName,
  overDays,
  type AdminDay,
  type AdminStats,
  type AdminSystem,
  type StatsRange,
} from "@/lib/admin-accounts";
import { cn } from "@/lib/cn";
import { systemName } from "@/lib/scrape-status";

const BRAND = "var(--color-chart-1)";
const FAILED = "var(--color-chart-4)";

type Chart = {
  field: Exclude<keyof AdminDay, "day">;
  title: string;
  about: string;
  as: "total" | "average";
  color: string;
};

const CHARTS: Chart[] = [
  {
    field: "active_users",
    title: "Daily Active Users",
    about: "People who used HireLoop that day",
    as: "average",
    color: BRAND,
  },
  {
    field: "new_users",
    title: "New Users",
    about: "Accounts made",
    as: "total",
    color: BRAND,
  },
  {
    field: "applications_filled",
    title: "Applications Filled",
    about: "Forms the extension filled",
    as: "total",
    color: BRAND,
  },
  {
    field: "applications_sent",
    title: "Applications Sent",
    about: "Jobs moved to Applied",
    as: "total",
    color: BRAND,
  },
  {
    field: "pages_with_failures",
    title: "Failures",
    about: "Form pages where a field failed",
    as: "total",
    color: FAILED,
  },
  {
    field: "fields_need_you",
    title: "Fields Left to the User",
    about: "HireLoop had no answer for them",
    as: "total",
    color: BRAND,
  },
];

const HEAD = cn(TH, "text-right font-normal whitespace-nowrap");
const CELL = cn(TD, "text-right tabular-nums");
const count = (value: number) => value.toLocaleString("en-US");

export function Stats({ stats }: { stats: AdminStats }) {
  const [range, setRange] = useState<StatsRange>(30);
  const days = stats.days.slice(-range);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          <Now label="Online Now" value={stats.online} />
          <Now label="Jobs in Progress" value={stats.in_progress} />
        </dl>
        <SegmentedToggle
          label="Time Range"
          value={String(range)}
          onValueChange={(next) => setRange(next === "7" ? 7 : 30)}
          options={[
            { value: "7", label: "7 Days" },
            { value: "30", label: "30 Days" },
          ]}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CHARTS.map((chart) => (
          <DayChart key={chart.field} {...chart} days={days} />
        ))}
      </div>
      <p className="text-note text-ink-meta">Days are in UTC, so today isn&apos;t over yet.</p>
      <Systems systems={stats.systems} />
      <EveryDay days={days} />
    </div>
  );
}

function Now({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-label text-ink-muted">{label}</dt>
      <dd className="text-title text-ink font-semibold">{count(value)}</dd>
    </div>
  );
}

function DayChart({ field, title, about, as, color, days }: Chart & { days: AdminDay[] }) {
  const value = overDays(
    days.map((day) => day[field]),
    as,
  );
  const busiest = days.reduce((max, day) => (day[field] > max[field] ? day : max), days[0]);
  const unit = as === "average" ? "a day on average" : "in total";

  return (
    <Card as="section" tone="tile" padding="lg" aria-label={title}>
      <h2 className="text-label text-ink font-medium">{title}</h2>
      <p className="text-note text-ink-meta">{about}</p>
      <p className="mt-2 flex items-baseline gap-2">
        <span className="text-figure text-ink">{count(value)}</span>
        <span className="text-note text-ink-meta">{unit}</span>
      </p>
      <p className="sr-only">
        {`Over ${days.length} days.`}
        {busiest[field] > 0 && ` Most on ${dayName(busiest.day)}: ${count(busiest[field])}.`}
      </p>
      <ChartContainer
        config={{ [field]: { label: title, color } }}
        className="mt-3 aspect-auto h-36 w-full"
      >
        <BarChart
          accessibilityLayer={false}
          data={days}
          margin={{ left: 0, right: 0, top: 4, bottom: 0 }}
          barCategoryGap={2}
        >
          <CartesianGrid vertical={false} className="stroke-border-subtle" />
          <XAxis
            dataKey="day"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            interval={Math.ceil(days.length / 4) - 1}
            tickFormatter={dayName}
          />
          <YAxis width={36} tickLine={false} axisLine={false} allowDecimals={false} tickCount={3} />
          <ChartTooltip
            cursor={{ className: "fill-hover" }}
            content={
              <ChartTooltipContent
                className="bg-panel border-border-subtle min-w-52"
                labelFormatter={(_, payload) => dayName(String(payload?.[0]?.payload?.day))}
              />
            }
          />
          <Bar
            dataKey={field}
            fill={color}
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartContainer>
    </Card>
  );
}

function Systems({ systems }: { systems: AdminSystem[] }) {
  return (
    <Card as="section" tone="tile" padding="lg" aria-labelledby="stats-systems">
      <h2 id="stats-systems" className="text-label text-ink font-medium">
        By Hiring System
      </h2>
      <p className="text-note text-ink-meta">Last 30 days</p>
      {systems.length === 0 ? (
        <p className="text-body text-ink-meta py-6 text-center">No forms filled yet.</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="text-body w-full border-collapse text-left">
            <thead>
              <tr className="border-border-subtle border-b">
                <th className={cn(TH, "font-normal")}>Hiring System</th>
                <th className={HEAD}>Applications Filled</th>
                <th className={HEAD}>Pages With a Failure</th>
                <th className={HEAD}>Fields Filled</th>
                <th className={HEAD}>Fields Failed</th>
                <th className={HEAD}>Left to the User</th>
              </tr>
            </thead>
            <tbody>
              {systems.map((row) => (
                <tr
                  key={row.job_system}
                  className="border-border-subtle text-ink border-b last:border-b-0"
                >
                  <th scope="row" className={cn(TD, "font-medium")}>
                    {systemName(row.job_system)}
                  </th>
                  <td className={CELL}>{count(row.applications_filled)}</td>
                  <td className={CELL}>{count(row.pages_with_failures)}</td>
                  <td className={CELL}>{count(row.fields_filled)}</td>
                  <td className={CELL}>{count(row.fields_failed)}</td>
                  <td className={CELL}>{count(row.fields_need_you)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function EveryDay({ days }: { days: AdminDay[] }) {
  return (
    <details className="border-border-surface bg-panel rounded-card border">
      <summary className="text-label text-ink focus-visible:ring-brand-ring rounded-card cursor-pointer px-5 py-3 font-medium focus-visible:ring-2 focus-visible:outline-none">
        Every Day as a Table
      </summary>
      <div className="overflow-x-auto px-5 pb-4">
        <table className="text-body w-full border-collapse text-left">
          <thead>
            <tr className="border-border-subtle border-b">
              <th className={cn(TH, "font-normal")}>Day</th>
              {CHARTS.map((chart) => (
                <th key={chart.field} className={HEAD}>
                  {chart.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.toReversed().map((day) => (
              <tr key={day.day} className="border-border-subtle text-ink border-b last:border-b-0">
                <th scope="row" className={cn(TD, "font-medium whitespace-nowrap")}>
                  {dayName(day.day)}
                </th>
                {CHARTS.map((chart) => (
                  <td key={chart.field} className={CELL}>
                    {count(day[chart.field])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
