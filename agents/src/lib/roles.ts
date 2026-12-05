/** Role accounts PACT needs, with initial HBAR funding from the operator. */
export const ROLE_ACCOUNTS = [
  { env: "BUYER_A", ens: "buyer-a", hbar: 60 },
  { env: "BUYER_B", ens: "buyer-b", hbar: 60 },
  { env: "BUYER_C", ens: "buyer-c", hbar: 60 },
  { env: "SUPPLIER", ens: "supplier", hbar: 20 },
  { env: "UNDERWRITER", ens: "underwriter", hbar: 120 },
  { env: "TREASURY", ens: "treasury", hbar: 60 },
] as const;

export type RoleEnv = (typeof ROLE_ACCOUNTS)[number]["env"];
