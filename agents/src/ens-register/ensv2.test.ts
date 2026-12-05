import { describe, expect, it } from "vitest";
import { REGISTRY_OWNER_ROLES, RESOLVER_OWNER_ROLES, SUBNAME_ROLES, dnsName, labelId, registrySalt, resolverSalt } from "./ensv2.js";

const has = (map: bigint, n: number) => ((map >> BigInt(n)) & 1n) === 1n;

describe("ENSv2 helpers", () => {
  it("DNS-encodes names for the v2 resolver setters", () => {
    expect(dnsName("buyer-a.pactdemo.eth")).toBe("0x0762757965722d61087061637464656d6f0365746800");
  });

  it("gives the registry owner registrar and renew roles plus their admin bits", () => {
    for (const n of [0, 16, 20, 24]) {
      expect(has(REGISTRY_OWNER_ROLES, n)).toBe(true);
      expect(has(REGISTRY_OWNER_ROLES, n + 128)).toBe(true);
    }
  });

  it("gives the resolver owner the text-record role and its admin bit", () => {
    expect(has(RESOLVER_OWNER_ROLES, 4)).toBe(true);
    expect(has(RESOLVER_OWNER_ROLES, 132)).toBe(true);
  });

  it("never lets a subname owner register siblings", () => {
    expect(has(SUBNAME_ROLES, 0)).toBe(false);
    expect(has(SUBNAME_ROLES, 24)).toBe(true);
  });

  it("derives stable salts and label ids", () => {
    const owner = "0x000000000000000000000000000000000000dEaD";
    expect(resolverSalt(owner)).toBe(resolverSalt(owner));
    expect(registrySalt("pactdemo.eth")).not.toBe(registrySalt("other.eth"));
    expect(labelId("eth")).toBe(0x4f5b812789fc606be1b3b16908db13fc7a9adf7ca72641f84d75b47069d3d7f0n);
  });
});
