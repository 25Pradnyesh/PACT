import { ENS_KEYS } from "@pact/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EnsResolutionError, resolveAgent, resolveAgents } from "./ens";

const { getEnsText, getEnsAddress } = vi.hoisted(() => ({
  getEnsText: vi.fn(),
  getEnsAddress: vi.fn(),
}));

vi.mock("viem", () => ({
  createPublicClient: () => ({ getEnsText, getEnsAddress }),
  http: vi.fn(),
}));

const ensName = "buyer-a.pactdemo.eth";
const address = "0x0000000000000000000000000000000000000001";
const records: Record<string, string | null> = {
  [ENS_KEYS.role]: "buyer",
  [ENS_KEYS.hedera]: "0.0.1234",
  [ENS_KEYS.endpoint]: "https://agent.example/",
  [ENS_KEYS.description]: "PACT buyer",
};

describe("resolveAgent", () => {
  beforeEach(() => {
    getEnsText.mockReset().mockImplementation(async ({ key }: { key: string }) => records[key]);
    getEnsAddress.mockReset().mockResolvedValue(address);
  });

  it("normalizes the name and reads the Sepolia ENS records", async () => {
    await expect(resolveAgent("BUYER-A.PACTDEMO.ETH", "buyer")).resolves.toEqual({
      ensName,
      role: "buyer",
      hederaAccountId: "0.0.1234",
      evmAddress: address,
      endpoint: "https://agent.example/",
      description: "PACT buyer",
      resolvedFromEns: true,
    });
    expect(getEnsText.mock.calls.flat()).toEqual(
      Object.values(ENS_KEYS).map((key) => ({ name: ensName, key })),
    );
    expect(getEnsAddress).toHaveBeenCalledWith({ name: ensName });
  });

  it("returns null for missing optional records", async () => {
    getEnsText.mockImplementation(async ({ key }: { key: string }) =>
      key === ENS_KEYS.endpoint || key === ENS_KEYS.description ? null : records[key],
    );
    getEnsAddress.mockResolvedValue(null);

    await expect(resolveAgent(ensName)).resolves.toMatchObject({
      evmAddress: null,
      endpoint: null,
      description: null,
    });
  });

  it.each([
    [ENS_KEYS.role, null, "Missing pact.role record"],
    [ENS_KEYS.hedera, "", "Missing pact.hedera record"],
    [ENS_KEYS.role, "constructor", 'Invalid role "constructor"'],
  ])("rejects a bad %s record (%s)", async (record, value, message) => {
    getEnsText.mockImplementation(async ({ key }: { key: string }) => key === record ? value : records[key]);

    const result = resolveAgent(ensName);
    await expect(result).rejects.toBeInstanceOf(EnsResolutionError);
    await expect(result).rejects.toMatchObject({ ensName, message: expect.stringContaining(message) });
  });

  it("rejects a role that differs from the expected role", async () => {
    await expect(resolveAgent(ensName, "supplier")).rejects.toBeInstanceOf(EnsResolutionError);
  });

  it("starts each lookup immediately and preserves input order", async () => {
    const secondName = "buyer-b.pactdemo.eth";
    let finishFirst!: (value: string) => void;
    getEnsAddress.mockImplementationOnce(() => new Promise<string>((resolve) => {
      finishFirst = resolve;
    }));

    const identities = resolveAgents([ensName, secondName]);

    expect(getEnsAddress).toHaveBeenCalledWith({ name: secondName });
    finishFirst(address);
    await expect(identities).resolves.toMatchObject([{ ensName }, { ensName: secondName }]);
  });
});
