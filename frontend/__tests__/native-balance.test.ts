import { afterEach, describe, expect, it, vi } from "vitest";

const loadAccount = vi.hoisted(() => vi.fn());

vi.mock("@stellar/stellar-sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@stellar/stellar-sdk")>();
  class FakeServer {
    loadAccount = loadAccount;
  }
  return { ...actual, Horizon: { ...actual.Horizon, Server: FakeServer } };
});
// Keep this suite independent of unrelated client modules.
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

import { NetworkError, NotFoundError } from "@stellar/stellar-sdk";
import { BalanceUnavailableError, getNativeBalance } from "../lib/stellar";

const ACCOUNT = "GALVPSP4DOAQTNBPRYMHFJNRXFJPCJQQGFPRP5DBQKXGYGDHMHXBVHGF";

describe("getNativeBalance", () => {
  afterEach(() => {
    loadAccount.mockReset();
    vi.restoreAllMocks();
  });

  it("returns the native balance of a funded account", async () => {
    loadAccount.mockResolvedValue({
      balances: [
        { asset_type: "credit_alphanum4", balance: "5.0000000" },
        { asset_type: "native", balance: "123.4567890" },
      ],
    });
    await expect(getNativeBalance(ACCOUNT)).resolves.toBe("123.4567890");
    expect(loadAccount).toHaveBeenCalledWith(ACCOUNT);
  });

  it("returns '0' when the account has no native balance line", async () => {
    loadAccount.mockResolvedValue({ balances: [] });
    await expect(getNativeBalance(ACCOUNT)).resolves.toBe("0");
  });

  it("returns '0' only when Horizon confirms the account is unfunded (NotFoundError)", async () => {
    loadAccount.mockRejectedValue(new NotFoundError("Not Found", { status: 404 }));
    await expect(getNativeBalance(ACCOUNT)).resolves.toBe("0");
  });

  it("treats any 404 response as an unfunded account", async () => {
    loadAccount.mockRejectedValue(Object.assign(new Error("Not Found"), { response: { status: 404 } }));
    await expect(getNativeBalance(ACCOUNT)).resolves.toBe("0");
  });

  it("throws BalanceUnavailableError on a network failure instead of reporting zero", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    loadAccount.mockRejectedValue(new TypeError("Failed to fetch"));
    const error = await getNativeBalance(ACCOUNT).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BalanceUnavailableError);
    expect((error as BalanceUnavailableError).publicKey).toBe(ACCOUNT);
    expect((error as Error).message).toContain("Failed to fetch");
    expect((error as { cause?: unknown }).cause).toBeInstanceOf(TypeError);
  });

  it.each([429, 500, 503])("throws BalanceUnavailableError when Horizon responds %i", async (status) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    loadAccount.mockRejectedValue(new NetworkError("Horizon error", { status }));
    const error = await getNativeBalance(ACCOUNT).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BalanceUnavailableError);
    expect((error as BalanceUnavailableError).status).toBe(status);
    expect((error as Error).message).toContain(`Horizon responded ${status}`);
  });
});
