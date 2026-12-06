"use client";

import { useEffect, useRef, useState } from "react";
import { deliveryHash, fetchDeliverySnapshot, type DeliverySpec } from "@pact/core";
import { PUBLIC_ENV } from "@/lib/public-env";

type Props = { spec: DeliverySpec; committedHash: string };
type Result =
  | { status: "idle" | "loading" | "error" }
  | { status: "done"; matches: boolean; url: string };

/**
 * Replays a DELIVERY_COMMIT that includes a spec.
 * @example
 * {data.spec && <VerifyDelivery spec={data.spec} committedHash={data.hash} />}
 */
export function VerifyDelivery({ spec, committedHash }: Props) {
  const key = JSON.stringify([spec.source, spec.pool, spec.from, spec.to, committedHash]);
  return <Verification key={key} spec={spec} committedHash={committedHash} />;
}

function Verification({ spec, committedHash }: Props) {
  const [result, setResult] = useState<Result>({ status: "idle" });
  const request = useRef<AbortController | null>(null);
  const download = useRef<string | null>(null);

  useEffect(() => () => {
    request.current?.abort();
    if (download.current) URL.revokeObjectURL(download.current);
  }, []);

  async function verify() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    if (download.current) URL.revokeObjectURL(download.current);
    download.current = null;
    setResult({ status: "loading" });
    try {
      const canonical = await fetchDeliverySnapshot(spec, PUBLIC_ENV.mirrorUrl, url => fetch(url, { signal: controller.signal }));
      if (controller.signal.aborted) return;
      const matches = deliveryHash(canonical) === committedHash.toLowerCase();
      const url = URL.createObjectURL(new Blob([canonical], { type: "application/json" }));
      download.current = url;
      setResult({ status: "done", matches, url });
    } catch {
      if (!controller.signal.aborted) setResult({ status: "error" });
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={verify} disabled={result.status === "loading"}
        className="min-h-11 rounded border border-engrave px-3 text-sm font-medium text-brand-ink disabled:opacity-60">
        Verify delivery
      </button>
      <span role="status" className="text-sm text-ink">
        {result.status === "loading" && "Verifying…"}
        {result.status === "error" && "Could not reach the Mirror Node"}
        {result.status === "done" && (result.matches ? "Verified: hash matches" : "Mismatch")}
      </span>
      {result.status === "done" && (
        <a href={result.url} download="pact-data-snapshot.json" className="text-sm text-brand-ink underline">
          Download snapshot
        </a>
      )}
    </div>
  );
}
