import "server-only";

import type { ShippingProvider } from "@/lib/shipping/types";

import { logger } from "@/lib/core/logger";
import { getServerEnv } from "@/lib/env/server";
import { JTShippingProvider } from "@/lib/shipping/jt-provider";
import { ManualShippingProvider } from "@/lib/shipping/manual-provider";

export type {
  CreateShipmentInput,
  CreateShipmentResult,
  ShipmentStatus,
  ShippingAddress,
  ShippingProvider,
  ShippingRateQuote,
} from "@/lib/shipping/types";
export { ManualShippingProvider } from "@/lib/shipping/manual-provider";

export function getShippingProvider(): ShippingProvider {
  const env = getServerEnv();
  if (env.SHIPPING_PROVIDER === "jt") {
    if (!env.JT_API_KEY.trim() || !env.JT_BASE_URL.trim()) {
      logger.warn("SHIPPING_PROVIDER=jt missing credentials; falling back to manual provider");
      return new ManualShippingProvider();
    }
    return new JTShippingProvider(env.JT_API_KEY.trim(), env.JT_BASE_URL.trim());
  }
  return new ManualShippingProvider();
}
