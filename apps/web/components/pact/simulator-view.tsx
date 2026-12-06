"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import {
  HBAR_DECIMALS, PURCHASE_PRESETS, USDC_DECIMALS,
  parseDecimalUnits, simulatePurchase, swapSizeAtConversionPrice,
  type GuardrailName, type PurchaseSimulation, type SimulatePurchaseInput, type SimulatedGuardrailCheck,
} from "@pact/core";
import { PageHeader } from "@/components/pact/page-header";
import { Panel, PanelTitle, Pill, Row } from "@/components/pact/ui";
import { formatHbar, formatUsdc } from "@/lib/format";
import { cn } from "@/lib/utils";

const WHOLE_FIELDS = {
  buyers: "Buyers (2 or 3)",
  lotsEach: "Lots per buyer",
  quoteAgeMs: "Quote age (ms)",
  slippageBps: "Slippage (bps)",
} as const;

const MONEY_FIELDS = {
  baselinePerLotUsdc: { label: "Baseline price per lot (USDC)", decimals: USDC_DECIMALS },
  supplierGroupPriceUsdc: { label: "Supplier group price (USDC)", decimals: USDC_DECIMALS },
  underwriterFeeUsdc: { label: "Underwriter fee (USDC)", decimals: USDC_DECIMALS },
  swapCostUsdc: { label: "Swap cost (USDC)", decimals: USDC_DECIMALS },
  chainFeesUsdc: { label: "Gas (USDC)", decimals: USDC_DECIMALS },
  treasuryHbarTinybar: { label: "Treasury balance (HBAR)", decimals: HBAR_DECIMALS },
  swapAmountInTinybar: { label: "Swap size (HBAR)", decimals: HBAR_DECIMALS },
  conversionPrice: { label: "Conversion price (USDC per HBAR)", decimals: USDC_DECIMALS },
} as const;

type WholeField = keyof typeof WHOLE_FIELDS;
type MoneyField = keyof typeof MONEY_FIELDS;
type Field = WholeField | MoneyField;
type Fields = Record<Field, string>;
type SwapMode = "size" | "conversion";
type Preset = keyof typeof PURCHASE_PRESETS;

const PRESET_LABELS: Record<Preset, string> = {
  economical: "Economical purchase",
  staleQuote: "Stale quote",
  excessiveSlippage: "Excessive slippage",
  reserveTooLow: "Reserve too low",
  insufficientSavings: "Insufficient savings",
};

const RULE_LABELS: Record<GuardrailName, string> = {
  slippage: "Slippage",
  quoteAge: "Quote age",
  minSavings: "Net savings",
  reserve: "Reserve after swap",
  amountLimit: "Swap size",
};

const BUTTON = "min-h-11 min-w-11 rounded-lg border px-3 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface";
const INPUT = "mt-1 block min-h-11 w-full rounded-lg border bg-paper px-3 text-base tabular-nums text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink";

function presetFields(preset: Preset): Fields {
  const input = PURCHASE_PRESETS[preset];
  const usdc = (amount: bigint) => formatUsdc(amount, USDC_DECIMALS).replaceAll(",", "").replace(/\.?0* USDC$/, "");
  const hbar = (amount: bigint) => formatHbar(amount, HBAR_DECIMALS).replaceAll(",", "").replace(/ HBAR$/, "");

  return {
    buyers: String(input.buyers),
    lotsEach: String(input.lotsEach),
    baselinePerLotUsdc: usdc(input.baselinePerLotUsdc),
    supplierGroupPriceUsdc: usdc(input.supplierGroupPriceUsdc),
    underwriterFeeUsdc: usdc(input.underwriterFeeUsdc),
    swapCostUsdc: usdc(input.swapCostUsdc),
    chainFeesUsdc: usdc(input.chainFeesUsdc),
    quoteAgeMs: String(input.quoteAgeMs),
    slippageBps: String(input.slippageBps),
    treasuryHbarTinybar: hbar(input.treasuryHbarTinybar),
    swapAmountInTinybar: hbar(input.swapAmountInTinybar),
    conversionPrice: "2",
  };
}

function evaluate(fields: Fields, swapMode: SwapMode) {
  const errors: Partial<Record<Field, string>> = {};

  function whole(field: WholeField, minimum = 0): number {
    const text = fields[field].trim();
    const value = /^\d+$/.test(text) ? Number(text) : NaN;
    if (!Number.isSafeInteger(value) || value < minimum) {
      errors[field] = minimum ? "Enter a positive whole number." : "Enter a non-negative whole number.";
    }
    return value;
  }

  function money(field: MoneyField): bigint {
    const { decimals } = MONEY_FIELDS[field];
    const value = parseDecimalUnits(fields[field], decimals);
    if (value === null) {
      errors[field] = `Enter a non-negative amount with up to ${decimals} decimal places.`;
    }
    return value ?? 0n;
  }

  const buyerCount = whole("buyers");
  if (buyerCount !== 2 && buyerCount !== 3) errors.buyers = "Enter 2 or 3 buyers.";

  const input: SimulatePurchaseInput = {
    buyers: buyerCount === 2 ? 2 : 3,
    lotsEach: whole("lotsEach", 1),
    baselinePerLotUsdc: money("baselinePerLotUsdc"),
    supplierGroupPriceUsdc: money("supplierGroupPriceUsdc"),
    underwriterFeeUsdc: money("underwriterFeeUsdc"),
    swapCostUsdc: money("swapCostUsdc"),
    chainFeesUsdc: money("chainFeesUsdc"),
    quoteAgeMs: whole("quoteAgeMs"),
    slippageBps: whole("slippageBps"),
    treasuryHbarTinybar: money("treasuryHbarTinybar"),
    swapAmountInTinybar: 0n,
  };

  if (swapMode === "size") {
    input.swapAmountInTinybar = money("swapAmountInTinybar");
  } else {
    const price = money("conversionPrice");
    if (price > 0n) {
      input.swapAmountInTinybar = swapSizeAtConversionPrice(input.supplierGroupPriceUsdc, price);
    } else {
      errors.conversionPrice ??= "Enter a conversion price greater than zero.";
    }
  }

  const result = Object.keys(errors).length ? null : simulatePurchase(input);
  return { errors, result };
}

type Scenario = ReturnType<typeof evaluate> & {
  fields: Fields;
  swapMode: SwapMode;
  lastValid: PurchaseSimulation;
  announcement: string;
};

function initialScenario(): Scenario {
  const fields = presetFields("economical");
  const lastValid = simulatePurchase(PURCHASE_PRESETS.economical);
  return { fields, swapMode: "size", result: lastValid, lastValid, errors: {}, announcement: "" };
}

function updateScenario(previous: Scenario, fields: Fields, swapMode: SwapMode): Scenario {
  const { errors, result } = evaluate(fields, swapMode);
  const changes: string[] = [];

  if (result) {
    if (!previous.result) changes.push("Simulation results are available.");
    for (const check of result.checks) {
      const old = previous.lastValid.checks.find(({ name }) => name === check.name);
      if (old && old.ok !== check.ok) {
        const rule = check.name === "reserve" ? "Reserve" : RULE_LABELS[check.name];
        changes.push(`${rule} rule changed from ${old.ok ? "pass" : "fail"} to ${check.ok ? "pass" : "fail"}.`);
      }
    }
    if (previous.lastValid.outcome !== result.outcome) {
      changes.push(`Proposed outcome changed to ${result.outcome}.`);
    }
  } else if (previous.result) {
    changes.push("Simulation paused. Check the highlighted fields.");
  }

  return { fields, swapMode, errors, result, lastValid: result ?? previous.lastValid, announcement: changes.join(" ") };
}

function InputField({ name, value, error, onChange }: {
  name: Field;
  value: string;
  error?: string;
  onChange: (name: Field, value: string) => void;
}) {
  const id = `simulator-${name}`;
  const isMoney = name in MONEY_FIELDS;
  const label = isMoney ? MONEY_FIELDS[name as MoneyField].label : WHOLE_FIELDS[name as WholeField];

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-sm font-medium text-ink">{label}</label>
      <input
        id={id}
        name={name}
        type="text"
        inputMode={isMoney ? "decimal" : "numeric"}
        spellCheck={false}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(name, event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(INPUT, error ? "border-seal" : "border-engrave")}
      />
      {error && <p id={`${id}-error`} className="mt-1 text-sm text-seal">{error}</p>}
    </div>
  );
}

function formatRuleAmount(check: SimulatedGuardrailCheck, side: "observed" | "limit"): string {
  switch (check.unit) {
    case "usdc": return formatUsdc(check[side], USDC_DECIMALS);
    case "tinybar": return formatHbar(check[side], HBAR_DECIMALS);
    default: return `${check[side].toLocaleString("en-US")} ${check.unit}`;
  }
}

function Results({ result }: { result: PurchaseSimulation | null }) {
  return (
    <Panel data-origin={result?.origin ?? "simulated"}>
      <PanelTitle>Simulation results</PanelTitle>
      {result ? (
        <>
          <dl>
            <Row label="All-in cost" value={formatUsdc(result.economics.coalitionCostUsdc, USDC_DECIMALS)} className="wrap-anywhere" />
            <Row label="Net savings" value={formatUsdc(result.economics.netSavingsUsdc, USDC_DECIMALS)} strong className="wrap-anywhere" />
            <Row
              label="Proposed outcome"
              value={<Pill tone={result.outcome === "proceed" ? "green" : "red"}>{result.outcome === "proceed" ? "Proceed" : "Reject"}</Pill>}
              strong
            />
          </dl>

          <table className="mt-5 w-full table-fixed border-collapse text-sm text-ink">
            <caption className="mb-2 text-left font-semibold">Treasury guardrails</caption>
            <thead>
              <tr className="border-b border-engrave text-left text-ink-muted">
                <th scope="col" className="w-[29%] py-2 pr-2 font-medium">Rule</th>
                <th scope="col" className="w-[26%] py-2 pr-2 font-medium">Value</th>
                <th scope="col" className="w-[27%] py-2 pr-2 font-medium">Limit</th>
                <th scope="col" className="py-2 font-medium">Result</th>
              </tr>
            </thead>
            <tbody>
              {result.checks.map((check) => {
                const Icon = check.ok ? Check : X;
                return (
                  <tr key={check.name} data-origin={result.origin} className="border-b border-engrave align-top last:border-b-0">
                    <th scope="row" className="py-3 pr-2 text-left font-medium">{RULE_LABELS[check.name]}</th>
                    <td className="py-3 pr-2 wrap-anywhere tabular-nums">{formatRuleAmount(check, "observed")}</td>
                    <td className="py-3 pr-2 wrap-anywhere tabular-nums">
                      {check.bound === "minimum" ? "Min" : "Max"} {formatRuleAmount(check, "limit")}
                    </td>
                    <td className={cn("py-3 font-medium", check.ok ? "text-note" : "text-seal")}>
                      <span className="inline-flex items-center gap-1">
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        {check.ok ? "Pass" : "Fail"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      ) : (
        <p className="text-sm text-ink-muted">Correct the highlighted fields to see the proposed outcome.</p>
      )}
    </Panel>
  );
}

export function SimulatorView() {
  const [scenario, setScenario] = useState(initialScenario);

  function loadPreset(preset: Preset) {
    setScenario((previous) => updateScenario(previous, presetFields(preset), "size"));
  }

  function changeField(name: Field, value: string) {
    setScenario((previous) => updateScenario(previous, { ...previous.fields, [name]: value }, previous.swapMode));
  }

  function field(name: Field) {
    return <InputField name={name} value={scenario.fields[name]} error={scenario.errors[name]} onChange={changeField} />;
  }

  return (
    <>
      <PageHeader
        title="Policy simulator"
        aside={(
          <>
            <Pill tone="amber" className="max-w-full whitespace-normal">Simulation — no transaction will be sent</Pill>
            <p className="mt-2 max-w-2xl text-sm text-ink-muted">
              This simulator applies the treasury policy using arithmetic. No AI model runs, and the historical record stays unchanged.
            </p>
          </>
        )}
      />

      <Panel className="mb-5" data-origin="simulated">
        <PanelTitle action={(
          <button type="button" onClick={() => loadPreset("economical")} className={cn(BUTTON, "border-engrave text-ink hover:bg-secondary")}>
            Reset
          </button>
        )}>Presets</PanelTitle>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(PRESET_LABELS) as Preset[]).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => loadPreset(preset)}
              className={cn(BUTTON, "border-engrave bg-paper text-ink hover:bg-secondary active:bg-engrave/40")}
            >
              {PRESET_LABELS[preset]}
            </button>
          ))}
        </div>
      </Panel>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Panel data-origin="simulated">
          <PanelTitle>Purchase inputs</PanelTitle>
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {field("buyers")}
              {field("lotsEach")}
              {field("baselinePerLotUsdc")}
              {field("supplierGroupPriceUsdc")}
            </div>

            <fieldset className="min-w-0">
              <legend className="mb-2 border-t border-engrave pt-4 text-sm font-semibold text-ink [float:inline-start] w-full">Costs</legend>
              <div className="clear-both grid gap-3 sm:grid-cols-2">
                {field("underwriterFeeUsdc")}
                {field("swapCostUsdc")}
                {field("chainFeesUsdc")}
              </div>
            </fieldset>

            <fieldset className="min-w-0">
              <legend className="mb-2 border-t border-engrave pt-4 text-sm font-semibold text-ink [float:inline-start] w-full">Treasury quote</legend>
              <div className="clear-both grid gap-3 sm:grid-cols-2">
                {field("quoteAgeMs")}
                {field("slippageBps")}
                {field("treasuryHbarTinybar")}
              </div>
            </fieldset>

            <fieldset className="min-w-0">
              <legend className="text-sm font-semibold text-ink">Set swap size by</legend>
              <div className="flex flex-wrap gap-x-4">
                {([['size', 'HBAR amount'], ['conversion', 'Conversion price']] as const).map(([mode, label]) => (
                  <label key={mode} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink">
                    <input
                      type="radio"
                      name="simulator-swap-mode"
                      value={mode}
                      checked={scenario.swapMode === mode}
                      onChange={() => setScenario((previous) => updateScenario(previous, previous.fields, mode))}
                      className="size-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    />
                    {label}
                  </label>
                ))}
              </div>
              {field(scenario.swapMode === "size" ? "swapAmountInTinybar" : "conversionPrice")}
              {scenario.swapMode === "conversion" && (
                <p className="mt-1 text-sm text-ink-muted">The supplier group price is converted to HBAR and rounded up to the next tinybar if needed.</p>
              )}
            </fieldset>
          </div>
        </Panel>
        <Results result={scenario.result} />
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{scenario.announcement}</p>
    </>
  );
}
