import { Coins, ShieldCheck, Wallet } from "lucide-react";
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
    <section aria-labelledby="balances-heading" className="grid gap-3 sm:grid-cols-3">
      <h2 id="balances-heading" className="sr-only">
        Treasury Balances
      </h2>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-xs font-medium text-muted-foreground">
            HBAR Balance
          </CardTitle>
          <Wallet className="size-4 text-sky-400" aria-hidden="true" />
        </CardHeader>
        <CardContent>
          <p className="font-mono text-xl font-semibold tabular-nums">
            {formatHbar(hbarTinybar, 2)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Free above floor: {formatHbar(freeHbar, 2)}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-xs font-medium text-muted-foreground">
            USDC Balance
          </CardTitle>
          <Coins className="size-4 text-emerald-400" aria-hidden="true" />
        </CardHeader>
        <CardContent>
          <p className="font-mono text-xl font-semibold tabular-nums">
            {formatUsdc(usdcMicro, 2)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Post-settlement residual after 24.00 USDC invoice
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-xs font-medium text-muted-foreground">
            Reserve Floor Policy
          </CardTitle>
          <ShieldCheck className="size-4 text-amber-400" aria-hidden="true" />
        </CardHeader>
        <CardContent>
          <p className="font-mono text-xl font-semibold tabular-nums">
            {formatHbar(reserveFloorTinybar, 2)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Hard minimum retained for gas &amp; operations
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
