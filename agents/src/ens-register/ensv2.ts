/**
 * ENSv2 on Sepolia: addresses, minimal ABIs and pure helpers for registering the PACT parent name
 * and its six agent subnames. Addresses are from docs.ens.domains/learn/deployments (Sepolia ENSv2)
 * and match contracts-v2 deployments/sepolia at 5026725. Shared by the browser app and its tests.
 */
import { encodeAbiParameters, keccak256, labelhash, parseAbi, stringToHex, toHex, type Address, type Hex } from "viem";
import { namehash, normalize, packetToBytes } from "viem/ens";

export const CHAIN_ID = 11155111; // Sepolia only

export const ENS = {
  ethRegistrar: "0xf633e7fc17e2bbe0d0965d18ec1821dcb754a3d3",
  ethRegistry: "0xd4ebcbbdf463c9c45784603db0ddd499bc44a8b4",
  verifiableFactory: "0xda70306c98e97ece36f997a21368e53298572991",
  permissionedResolverImpl: "0x115eb53f0c60696633855f90b138178fb40b2b2c",
  userRegistryImpl: "0x0822d199699f0a9d378617817a1439663234a126",
} as const satisfies Record<string, Address>;

/** Payment tokens the rent oracle accepts on Sepolia (both checked with isPaymentToken). */
export const TOKENS = [
  { symbol: "MockUSDC", address: "0x240b0316df57887dbbe58b586508b19e633a14aa" },
  { symbol: "USDC (Circle)", address: "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238" },
] as const satisfies readonly { symbol: string; address: Address }[];

export const ONE_YEAR = 31_536_000n;

const bit = (n: number) => 1n << BigInt(n);
const withAdmin = (n: number) => bit(n) | bit(n + 128);

// RegistryRolesLib (contracts-v2): REGISTRAR 0, UNREGISTER 12, RENEW 16, SET_SUBREGISTRY 20, SET_RESOLVER 24, CAN_TRANSFER 28, SET_URI 36, SET_PARENT 8, UPGRADE 124
export const REGISTRY_OWNER_ROLES = [0, 8, 12, 16, 20, 24, 28, 36, 124].reduce((m, n) => m | withAdmin(n), 0n);
/** Roles on each subname token: manage its own resolver/subregistry, transfer. */
export const SUBNAME_ROLES = withAdmin(20) | withAdmin(24) | bit(28 + 128);
// PermissionedResolverLib: ADDRESS 0, TEXT 4, CONTENTHASH 8, ABI 12, INTERFACE 16, NAME 20, DATA 24, LINK 28, UPGRADE 124
export const RESOLVER_OWNER_ROLES = [0, 4, 8, 12, 16, 20, 24, 28, 124].reduce((m, n) => m | withAdmin(n), 0n);

export const registrarAbi = parseAbi([
  "function isAvailable(string label) view returns (bool)",
  "function getRegisterPrice(string label, uint64 duration, address paymentToken) view returns (uint256 base, uint256 premium)",
  "function makeCommitment(string label, address owner, bytes32 secret, address subregistry, address resolver, uint64 duration, bytes32 referrer) pure returns (bytes32)",
  "function commit(bytes32 commitment)",
  "function commitmentAt(bytes32 commitment) view returns (uint64)",
  "function register(string label, address owner, bytes32 secret, address subregistry, address resolver, uint64 duration, address paymentToken, bytes32 referrer) returns (uint256 tokenId)",
  "function MIN_COMMITMENT_AGE() view returns (uint64)",
  "function MAX_COMMITMENT_AGE() view returns (uint64)",
]);

/** ETHRegistry and UserRegistry share the PermissionedRegistry read/write surface used here. */
export const registryAbi = parseAbi([
  "struct State { uint8 status; uint64 expiry; address latestOwner; uint256 tokenId; uint256 resource; }",
  "function getState(uint256 anyId) view returns (State)",
  "function getSubregistry(string label) view returns (address)",
  "function getResolver(string label) view returns (address)",
  "function register(string label, address owner, address registry, address resolver, uint256 roleBitmap, uint64 expiry) returns (uint256)",
  "function hasRootRoles(uint256 roleBitmap, address account) view returns (bool)",
  "function initialize((address account, uint256 roleBitmap)[] grants)",
]);

export const resolverAbi = parseAbi([
  "function initialize((address account, uint256 roleBitmap)[] grants, bytes[] calls)",
  "function setText(bytes name, string key, string value)",
  "function multicall(bytes[] calls) returns (bytes[] results)",
]);

export const factoryAbi = parseAbi([
  "function deployProxy(address implementation, uint256 salt, bytes data) returns (address proxy)",
  "function predictProxyAddress(address deployer, uint256 salt) view returns (address)",
]);

export const STATUS_REGISTERED = 2; // IPermissionedRegistry.Status { AVAILABLE, RESERVED, REGISTERED }

/** DNS wire-format name, as the v2 resolver setters expect. */
export const dnsName = (name: string): Hex => toHex(packetToBytes(normalize(name)));

/** Salts follow the docs' examples, so each owner gets one predictable resolver and registry. */
export const resolverSalt = (owner: Address): bigint =>
  BigInt(keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "address" }, { type: "uint256" }], [keccak256(stringToHex("OwnedResolver")), owner, 0n])));
export const registrySalt = (parent: string): bigint =>
  BigInt(keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "bytes32" }, { type: "uint256" }], [keccak256(stringToHex("UserRegistry")), namehash(normalize(parent)), 0n])));

export const labelId = (label: string): bigint => BigInt(labelhash(normalize(label)));

/** One agent subname and the text records it must carry. */
export interface AgentRecord {
  label: string;
  records: { key: string; value: string }[];
}

export interface RegisterConfig {
  parentLabel: string; // "pactdemo" → pactdemo.eth
  agents: AgentRecord[];
}
