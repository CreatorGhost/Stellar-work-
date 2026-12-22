import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Keep this suite independent of unrelated client modules: only the explorer
// helpers and the real network config are exercised here.
vi.mock("@/lib/metrics-client", () => ({
  classifyError: vi.fn(() => "other"),
  reportContractTx: vi.fn(),
  reportRpcError: vi.fn(),
}));
vi.mock("@/lib/contract-retry", () => ({
  decodeQueuedArgs: vi.fn(),
  DEFAULT_RETRY_CONFIG: {},
  getRetryConfig: vi.fn(() => ({})),
  loadFailedWriteQueue: vi.fn(() => []),
  removeQueuedWrite: vi.fn(),
  withContractRetry: vi.fn(),
}));

import { getExplorerAccountUrl, getExplorerTxUrl } from "../lib/stellar";

const ACCOUNT = "GALVPSP4DOAQTNBPRYMHFJNRXFJPCJQQGFPRP5DBQKXGYGDHMHXBVHGF";
const CONTRACT = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const MUXED = "MA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJUAAAAAAAAAAAACJUQ";
const STORAGE_KEY = "stellarwork:selected-network";

describe("getExplorerAccountUrl", () => {
  beforeEach(() => window.localStorage.setItem(STORAGE_KEY, "testnet"));
  afterEach(() => window.localStorage.removeItem(STORAGE_KEY));

  it("links a G… wallet account to the account page", () => {
    expect(getExplorerAccountUrl(ACCOUNT)).toBe(
      `https://stellar.expert/explorer/testnet/account/${ACCOUNT}`,
    );
  });

  it("links a C… contract id to the contract page", () => {
    expect(getExplorerAccountUrl(CONTRACT)).toBe(
      `https://stellar.expert/explorer/testnet/contract/${CONTRACT}`,
    );
  });

  it("treats muxed M… accounts as accounts", () => {
    expect(getExplorerAccountUrl(MUXED)).toBe(
      `https://stellar.expert/explorer/testnet/account/${MUXED}`,
    );
  });

  it("never produces a contract path for an account address", () => {
    expect(getExplorerAccountUrl(ACCOUNT)).not.toContain("/contract/");
    expect(getExplorerAccountUrl(ACCOUNT)).not.toContain("/tx/");
  });

  it("trims surrounding whitespace", () => {
    expect(getExplorerAccountUrl(`  ${ACCOUNT}\n`)).toBe(
      `https://stellar.expert/explorer/testnet/account/${ACCOUNT}`,
    );
  });

  it.each([
    ["mainnet", "public"],
    ["futurenet", "futurenet"],
  ])("uses the %s explorer base", (network, segment) => {
    window.localStorage.setItem(STORAGE_KEY, network);
    expect(getExplorerAccountUrl(ACCOUNT)).toBe(
      `https://stellar.expert/explorer/${segment}/account/${ACCOUNT}`,
    );
    expect(getExplorerAccountUrl(CONTRACT)).toBe(
      `https://stellar.expert/explorer/${segment}/contract/${CONTRACT}`,
    );
  });

  it("leaves transaction links unchanged", () => {
    expect(getExplorerTxUrl("abc123")).toBe("https://stellar.expert/explorer/testnet/tx/abc123");
  });
});
