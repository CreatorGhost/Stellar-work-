"use client";

import { useEffect } from "react";
import { useToast } from "@/components/ToastProvider";
import { useWallet } from "@/lib/wallet-context";

/**
 * Shows wallet connection rate-limit errors as a non-blocking error toast
 * (role="alert") instead of window.alert. Must render inside ToastProvider.
 */
export default function WalletConnectionErrorToast() {
  const { connectionError, clearConnectionError } = useWallet();
  const { showError } = useToast();

  useEffect(() => {
    if (!connectionError) return;
    showError(connectionError.message);
    clearConnectionError();
  }, [connectionError, clearConnectionError, showError]);

  return null;
}
