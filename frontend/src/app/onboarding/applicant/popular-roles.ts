export const POPULAR_ROLES = [
  "software_engineer",
  "ai_ml_engineer",
  "data_analyst",
  "mechanical_engineer",
  "product_designer",
  "financial_analyst",
  "accountant",
  "marketing_specialist",
  "nurse",
  "teacher",
];

export const MORE_ROLES = [
  "data_scientist",
  "product_manager",
  "electrical_engineer",
  "civil_engineer",
  "research_scientist",
  "consultant",
  "sales_representative",
  "hr_specialist",
  "paralegal",
  "policy_analyst",
  "social_worker",
  "writer_editor",
  "media_producer",
  "technician",
];

export function roleTiles<Role extends { value: string }>(roles: Role[], more: boolean): Role[] {
  const listed = (slugs: string[]) => roles.filter((role) => slugs.includes(role.value));
  return more ? [...listed(POPULAR_ROLES), ...listed(MORE_ROLES)] : listed(POPULAR_ROLES);
}

export const hasMoreRole = (picked: string[]) => picked.some((slug) => MORE_ROLES.includes(slug));

/**
 * The roles the Role question and Job Preferences offer: every `job_roles`
 * role (GET /jobs/roles), those with no posting today included, so a tile
 * such as Nurse or Teacher is there on a stack whose postings hold none.
 * Falls back to the Role filter's roles (GET /jobs/facets, only those with a
 * posting) when the full list did not come.
 */
export function offeredRoles<Role>(every: Role[], withJobs: Role[]): Role[] {
  return every.length > 0 ? every : withJobs;
}
