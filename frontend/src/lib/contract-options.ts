import contract from "./app-contract.ts";

type ContractFilter = (typeof contract)["filters"][number];
type FilterId = ContractFilter["id"];
type WithOptions = Extract<ContractFilter, { options: unknown }>;

export function contractFilter<Id extends FilterId>(id: Id): Extract<ContractFilter, { id: Id }> {
  const found = contract.filters.find((f) => f.id === id);
  if (!found) throw new Error(`The app contract has no filter ${id}`);
  return found as Extract<ContractFilter, { id: Id }>;
}

export function filterOptions<Value extends string>(
  id: WithOptions["id"],
): { value: Value; label: string }[] {
  return contractFilter(id).options.map((o) => ({ value: o.value as Value, label: o.label }));
}
