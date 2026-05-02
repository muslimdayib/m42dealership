export type StageKey =
  | "purchased" | "payment" | "title" | "loaded"
  | "transit" | "port" | "customs" | "delivered";

export const STAGES: { key: StageKey; label: string }[] = [
  { key: "purchased", label: "Purchased" },
  { key: "payment", label: "Payment" },
  { key: "title", label: "Title/Docs" },
  { key: "loaded", label: "Loaded" },
  { key: "transit", label: "In Transit" },
  { key: "port", label: "At Port" },
  { key: "customs", label: "Customs" },
  { key: "delivered", label: "Delivered" },
];

export function landedCost(p: any): number {
  return Number(p?.winning_bid ?? 0)
    + Number(p?.buyer_premium ?? 0)
    + Number(p?.gate_fee ?? 0)
    + Number(p?.other_fees ?? 0)
    + Number(p?.transport_cost ?? 0)
    + Number(p?.shipping_cost ?? 0)
    + Number(p?.insurance_cost ?? 0)
    + Number(p?.port_fees ?? 0)
    + Number(p?.customs_fees ?? 0)
    + Number(p?.delivery_cost ?? 0);
}

export function autoStage(p: any): StageKey {
  if (p.delivered_date) return "delivered";
  if (p.customs_clearance_date) return "customs";
  if (p.port_arrival_date) return "port";
  if (p.shipping_company || p.container_number || p.tracking_number) return "transit";
  if (p.pickup_date || p.transport_company) return "loaded";
  if (p.title_received_date) return "title";
  if (p.payment_status === "paid" || p.payment_date) return "payment";
  return "purchased";
}
