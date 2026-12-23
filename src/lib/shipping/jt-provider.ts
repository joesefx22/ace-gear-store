import type {
  CreateShipmentInput,
  CreateShipmentResult,
  ShipmentStatus,
  ShippingProvider,
} from "@/lib/shipping/types";

export class JTShippingProvider implements ShippingProvider {
  readonly name = "jt";

  constructor(
    private readonly _apiKey: string,
    private readonly _baseUrl: string,
  ) {}

  async createShipment(_input: CreateShipmentInput): Promise<CreateShipmentResult> {
    throw new Error("J&T Express integration is not yet activated. Set SHIPPING_PROVIDER=manual.");
  }

  async cancelShipment(_providerReference: string): Promise<void> {
    throw new Error("J&T Express cancelShipment is not yet activated.");
  }

  async getStatus(_providerReference: string): Promise<ShipmentStatus> {
    throw new Error("J&T Express getStatus is not yet activated.");
  }
}
