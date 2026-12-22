import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { ADDRESS, mockConnectWallet } = vi.hoisted(() => ({
  ADDRESS: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
  mockConnectWallet: vi.fn(),
}));

vi.mock("@/lib/stellar", () => ({
  connectWallet: (...args: unknown[]) => mockConnectWallet(...args),
  getPublicKey: vi.fn().mockResolvedValue(null),
  getWalletNetwork: vi.fn().mockResolvedValue("testnet"),
  watchWalletNetworkChanges: vi.fn(() => () => undefined),
  getNativeBalance: vi.fn().mockResolvedValue("1"),
}));

import { WalletProvider, useWallet } from "@/lib/wallet-context";
import { ToastProvider } from "@/components/ToastProvider";
import WalletConnectionErrorToast from "@/components/WalletConnectionErrorToast";

const RATE_LIMIT_KEY = "stellarwork:wallet-connection-attempts";

function blockConnections(seconds = 30) {
  sessionStorage.setItem(
    RATE_LIMIT_KEY,
    JSON.stringify({ failures: 1, lastAttemptTime: Date.now(), backoffUntil: Date.now() + seconds * 1000 }),
  );
}

function Probe() {
  const { wallet, connectWallet, switchAccount, connectionError } = useWallet();
  const [thrown, setThrown] = React.useState("none");
  const run = (fn: () => Promise<void>) => async () => {
    try {
      await fn();
    } catch (err) {
      setThrown(err instanceof Error ? err.message : String(err));
    }
  };
  return (
    <div>
      <p data-testid="wallet">{wallet ?? "none"}</p>
      <p data-testid="thrown">{thrown}</p>
      <p data-testid="code">{connectionError?.code ?? "none"}</p>
      <p data-testid="retry">{connectionError?.retryAfterSeconds ?? "none"}</p>
      <button type="button" onClick={run(connectWallet)}>connect</button>
      <button type="button" onClick={run(() => switchAccount())}>switch</button>
    </div>
  );
}

describe("wallet connection rate limit (#1499)", () => {
  let alertSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockConnectWallet.mockReset();
    alertSpy = vi.fn();
    vi.stubGlobal("alert", alertSpy);
    window.alert = alertSpy as unknown as typeof window.alert;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not call window.alert and exposes a structured error when connect is rate limited", async () => {
    blockConnections(30);
    render(
      <WalletProvider>
        <Probe />
      </WalletProvider>,
    );

    fireEvent.click(screen.getByText("connect"));

    await waitFor(() => expect(screen.getByTestId("code")).toHaveTextContent("rate_limited"));
    expect(screen.getByTestId("thrown")).toHaveTextContent(/Too many connection attempts/);
    expect(Number(screen.getByTestId("retry").textContent)).toBeGreaterThan(0);
    expect(alertSpy).not.toHaveBeenCalled();
    expect(mockConnectWallet).not.toHaveBeenCalled();
  });

  it("clears the error on the next successful connect", async () => {
    blockConnections(30);
    mockConnectWallet.mockResolvedValue(ADDRESS);
    render(
      <WalletProvider>
        <Probe />
      </WalletProvider>,
    );

    fireEvent.click(screen.getByText("connect"));
    await waitFor(() => expect(screen.getByTestId("code")).toHaveTextContent("rate_limited"));

    sessionStorage.removeItem(RATE_LIMIT_KEY);
    fireEvent.click(screen.getByText("connect"));

    await waitFor(() => expect(screen.getByTestId("wallet")).toHaveTextContent(ADDRESS));
    expect(screen.getByTestId("code")).toHaveTextContent("none");
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("does not call window.alert when switching accounts is rate limited", async () => {
    blockConnections(30);
    render(
      <WalletProvider>
        <Probe />
      </WalletProvider>,
    );

    fireEvent.click(screen.getByText("switch"));

    await waitFor(() => expect(screen.getByTestId("code")).toHaveTextContent("rate_limited"));
    expect(screen.getByTestId("thrown")).toHaveTextContent(/Too many connection attempts/);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("shows the rate-limit message as a non-blocking error toast", async () => {
    blockConnections(30);
    render(
      <WalletProvider>
        <ToastProvider>
          <WalletConnectionErrorToast />
          <Probe />
        </ToastProvider>
      </WalletProvider>,
    );

    await act(async () => {
      fireEvent.click(screen.getByText("connect"));
    });

    const toast = await screen.findByRole("alert");
    expect(toast).toHaveTextContent(/Too many connection attempts/);
    // The toast bridge consumes the error so it is shown once.
    await waitFor(() => expect(screen.getByTestId("code")).toHaveTextContent("none"));
    expect(alertSpy).not.toHaveBeenCalled();
  });
});
