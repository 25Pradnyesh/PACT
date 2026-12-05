"use client";

import { useEffect, useState } from "react";
import type { AgentIdentity, Role } from "@pact/core";
import { resolveAgent } from "@/lib/ens";

export type EnsState = { status: "checking" } | { status: "resolved"; agent: AgentIdentity } | { status: "missing"; reason: string };

/** Resolves each ENS name live on Sepolia in the browser. Keyed by full name. */
export function useEnsStatus(names: { name: string; role: Role }[]): Record<string, EnsState> {
  const [state, setState] = useState<Record<string, EnsState>>({});
  const key = names.map((n) => `${n.name}:${n.role}`).join(",");
  useEffect(() => {
    let alive = true;
    for (const { name, role } of names) {
      resolveAgent(name, role)
        .then((agent) => alive && setState((s) => ({ ...s, [name]: { status: "resolved", agent } })))
        .catch((e: Error) => alive && setState((s) => ({ ...s, [name]: { status: "missing", reason: e.message.replace(`${name}: `, "") } })));
    }
    return () => {
      alive = false;
    };
    // names is rebuilt each render; key captures its content
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}
