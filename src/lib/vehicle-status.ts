/**
 * Vehicle status helpers for the dealership system.
 *
 * A vehicle's `status` column (car_status enum) determines what operations
 * are allowed. This module is the single source of truth for those rules.
 */

export type CarStatus = "available" | "reserved" | "in_repair" | "sold" | "delivered";

/** Statuses that block workshop operations (repairs, expenses, diagnostics, tasks). */
export const SOLD_STATUSES: CarStatus[] = ["sold", "delivered"];

/** All statuses with labels for dropdowns. */
export const CAR_STATUS_OPTIONS: { value: CarStatus; label: string }[] = [
  { value: "available", label: "Available" },
  { value: "reserved", label: "Reserved" },
  { value: "in_repair", label: "In Repair" },
  { value: "sold", label: "Sold" },
  { value: "delivered", label: "Delivered" },
];

/** Badge color mapping per status */
export const STATUS_BADGE_VARIANT: Record<CarStatus, "default" | "secondary" | "destructive" | "outline"> = {
  available: "default",
  reserved: "secondary",
  in_repair: "outline",
  sold: "destructive",
  delivered: "destructive",
};

/** Returns true if the vehicle's status blocks workshop/expense operations. */
export function isVehicleSold(status: string | null | undefined): boolean {
  return SOLD_STATUSES.includes(status as CarStatus);
}

/** Error message to show when trying to create repair/expense for a sold vehicle. */
export const SOLD_VEHICLE_ERROR = "Cannot create repair or expense for a sold/delivered vehicle.";
