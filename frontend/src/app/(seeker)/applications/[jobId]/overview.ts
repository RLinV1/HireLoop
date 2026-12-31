import type { Connections } from "@/lib/connections";

type Person = { name: string; about: string };

export function peopleToShow(connections: Connections | null, most = 3) {
  const people: Person[] = [
    ...(connections?.known ?? []).map(({ name, position }) => ({ name, about: position })),
    ...(connections?.contacts ?? []).flatMap(({ name, role }) =>
      name ? [{ name, about: role }] : [],
    ),
    ...(connections?.found ?? []).map(({ name, title }) => ({ name, about: title })),
  ];
  const once = people.filter(
    (person, i) =>
      people.findIndex((other) => other.name.toLowerCase() === person.name.toLowerCase()) === i,
  );
  const unlisted = Math.max(0, (connections?.known_total ?? 0) - (connections?.known ?? []).length);
  return { people: once.slice(0, most), more: Math.max(0, once.length - most) + unlisted };
}
