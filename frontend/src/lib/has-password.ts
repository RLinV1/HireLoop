type SignIn = {
  identities?: { provider: string }[];
  user_metadata?: Record<string, unknown>;
};

export const PASSWORD_SET = { password_set: true };

export function hasPassword(user: SignIn): boolean {
  return (
    user.identities?.some(({ provider }) => provider === "email") === true ||
    user.user_metadata?.password_set === true
  );
}
