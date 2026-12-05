import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHbar, formatUsdc } from "@/lib/format";

export interface TreasuryBalancesProps {
  hbarTinybar: bigint;
  usdcMicro: bigint;
  reserveFloorTinybar: bigint;
}

export function TreasuryBalances({
  hbarTinybar,
  usdcMicro,
  reserveFloorTinybar,
}: TreasuryBalancesProps) {
  const freeHbar =
    hbarTinybar > reserveFloorTinybar ? hbarTinybar - reserveFloorTinybar : 0n;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Treasury balances</CardTitle>
        <p className="text-[14px] text-ink-muted">
          Operating balances and retained reserve floor.
        </p>
      </CardHeader>

      <CardContent>
        <dl className="divide-y divide-engrave/50">
          <div className="py-3.5 first:pt-1">
            <dt className="text-[14px] text-ink-muted">HBAR balance</dt>
            <dd className="mt-1 font-serif text-[20px] font-semibold text-ink tabular-nums">
              {formatHbar(hbarTinybar, 2)}
            </dd>
            <p className="mt-0.5 text-[14px] text-ink-muted tabular-nums">
              Free above floor: {formatHbar(freeHbar, 2)}
            </p>
          </div>

          <div className="py-3.5">
            <dt className="text-[14px] text-ink-muted">USDC balance</dt>
            <dd className="mt-1 font-serif text-[20px] font-semibold text-ink tabular-nums">
              {formatUsdc(usdcMicro, 2)}
            </dd>
            <p className="mt-0.5 text-[14px] text-ink-muted">
              Residual dust after paying the 24.00 USDC invoice.
            </p>
          </div>

          <div className="py-3.5 last:pb-0">
            <dt className="text-[14px] text-ink-muted">Reserve floor policy</dt>
            <dd className="mt-1 font-serif text-[20px] font-semibold text-ink tabular-nums">
              {formatHbar(reserveFloorTinybar, 2)}
            </dd>
            <p className="mt-0.5 text-[14px] text-ink-muted">
              Hard minimum retained for gas and operations.
            </p>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}
