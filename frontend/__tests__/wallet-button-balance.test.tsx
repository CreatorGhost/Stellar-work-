import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { ADDRESS, mockGetNativeBalance } = vi.hoisted(() => ({
  ADDRESS: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
  mockGetNativeBalance: vi.fn(),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock("@/lib/stellar", () => ({
  connectWallet: vi.fn(),
  getPublicKey: vi.fn().mockResolvedValue(ADDRESS),
  getWalletNetwork: vi.fn().mockResolvedValue("testnet"),
  watchWalletNetworkChanges: vi.fn(() => () => undefined),
  getNativeBalance: (...args: unknown[]) => mockGetNativeBalance(...args),
}));
vi.mock("@/components/LegalConsentModal", () => ({
  default: () => null,
  hasAcceptedLegal: () => true,
  acceptLegal: vi.fn(),
}));

import { WalletButton, WalletProvider } from "@/lib/wallet-context";

function renderConnected() {
  localStorage.setItem("stellarwork:wallet-auto-reconnect", "true");
  localStorage.setItem(
    "stellarwork:last-connected-account",
    JSON.stringify({ address: ADDRESS, savedAt: Date.now() }),
  );
  return render(
    <WalletProvider>
      <WalletButton />
    </WalletProvider>,
  );
}

describe("WalletButton balance (#1496)", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockGetNativeBalance.mockReset();
  });

  it("shows the balance when the lookup succeeds", async () => {
    mockGetNativeBalance.mockResolvedValue("12.5000000");
    renderConnected();
    await waitFor(() => expect(mockGetNativeBalance).toHaveBeenCalledWith(ADDRESS));
    await waitFor(() => expect(screen.getByText(/12\.5.*XLM/)).toBeInTheDocument());
    expect(screen.queryByText("balanceUnavailable")).not.toBeInTheDocument();
  });

  it("shows 'balance unavailable' instead of 0.00 when the lookup fails", async () => {
    mockGetNativeBalance.mockRejectedValue(new Error("Horizon down"));
    renderConnected();
    await waitFor(() => expect(mockGetNativeBalance).toHaveBeenCalledWith(ADDRESS));
    await waitFor(() => expect(screen.getByText("balanceUnavailable")).toBeInTheDocument());
    expect(screen.queryByText(/0\.00 XLM/)).not.toBeInTheDocument();
  });
});
