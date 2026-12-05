import { roundQuantity } from "./quantity.js";

export type IssueBatchLocation = {
  locationId: string;
  locationName: string | null;
  quantity: number;
  openedQuantity: number;
};

export type IssueBatchSource = {
  batchId: string;
  label: string | null;
  expiryDate: string | null;
  receivedAt: string;
  locations: IssueBatchLocation[];
};

export type AvailableIssueLocation = {
  locationId: string;
  locationName: string | null;
  available: number;
};

export type AvailableIssueBatch = {
  batchId: string;
  label: string | null;
  expiryDate: string | null;
  receivedAt: string;
  available: number;
  locations: AvailableIssueLocation[];
};

export function availableIssueBatches(
  batches: IssueBatchSource[],
  isLongTermConsumable: boolean,
): AvailableIssueBatch[] {
  const result: AvailableIssueBatch[] = [];
  for (const batch of batches) {
    const locations: AvailableIssueLocation[] = [];
    for (const location of batch.locations) {
      const available = isLongTermConsumable
        ? roundQuantity(location.quantity - location.openedQuantity)
        : roundQuantity(location.quantity);
      if (available > 0) {
        locations.push({
          locationId: location.locationId,
          locationName: location.locationName,
          available,
        });
      }
    }
    if (!locations.length) continue;
    const available = roundQuantity(
      locations.reduce((sum, location) => sum + location.available, 0),
    );
    result.push({
      batchId: batch.batchId,
      label: batch.label,
      expiryDate: batch.expiryDate,
      receivedAt: batch.receivedAt,
      available,
      locations,
    });
  }
  return result;
}

export function issueLocationsForBatch(
  batches: AvailableIssueBatch[],
  batchId: string,
): AvailableIssueLocation[] {
  if (batchId) {
    return batches.find((batch) => batch.batchId === batchId)?.locations ?? [];
  }
  const byLocation = new Map<string, AvailableIssueLocation>();
  for (const batch of batches) {
    for (const location of batch.locations) {
      const existing = byLocation.get(location.locationId);
      if (existing) {
        existing.available = roundQuantity(existing.available + location.available);
      } else {
        byLocation.set(location.locationId, { ...location });
      }
    }
  }
  return [...byLocation.values()];
}

export function resolveIssueLocation(
  locations: AvailableIssueLocation[],
  preferredLocationId: string,
): string {
  if (!locations.length) return "";
  if (locations.some((location) => location.locationId === preferredLocationId)) {
    return preferredLocationId;
  }
  return locations[0].locationId;
}
