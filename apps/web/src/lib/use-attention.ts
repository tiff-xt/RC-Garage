"use client";

import { selectAttention, type Attention } from "@rc-fleets/core";
import { useMemo } from "react";
import { useGarage } from "./use-garage";

/**
 * Due maintenance and open to-dos across the garage, worked out again each
 * time the garage changes. Null until the garage has loaded.
 */
export function useAttention(): Attention | null {
  const garage = useGarage();
  const data = garage?.data;
  const ownerId = garage?.ownerId;
  return useMemo(
    () => (data && ownerId ? selectAttention(data, ownerId) : null),
    [data, ownerId],
  );
}
