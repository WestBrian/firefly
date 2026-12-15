"use client";

import { useConvexAuth } from "convex/react";
import type { ReactNode } from "react";

export function ConvexAuthGate({
  children,
  loading,
  unauthenticated,
}: {
  children: ReactNode;
  loading: ReactNode;
  unauthenticated: ReactNode;
}) {
  const { isLoading, isAuthenticated } = useConvexAuth();

  if (isLoading) return loading;
  return isAuthenticated ? children : unauthenticated;
}
