import assert from "node:assert/strict";
import test from "node:test";
import {
  availableIssueBatches,
  issueLocationsForBatch,
  resolveIssueLocation,
  type IssueBatchSource,
} from "./issueBatchSelection.js";

const sampleBatches: IssueBatchSource[] = [
  {
    batchId: "b1",
    label: "Batch 1",
    expiryDate: "2026-12-20",
    receivedAt: "2026-09-17T08:00:00.000Z",
    locations: [
      { locationId: "loc-desk", locationName: "工作区桌面置物架", quantity: 1, openedQuantity: 1 },
    ],
  },
  {
    batchId: "b2",
    label: "Batch 2",
    expiryDate: null,
    receivedAt: "2026-09-18T08:00:00.000Z",
    locations: [
      { locationId: "loc-work", locationName: "工作区", quantity: 1, openedQuantity: 0 },
      { locationId: "loc-laundry", locationName: "洗衣区储物柜", quantity: 2, openedQuantity: 1 },
    ],
  },
];

test("consumable issue scopes locations strictly to the selected batch", () => {
  const available = availableIssueBatches(sampleBatches, false);
  assert.equal(available.length, 2);
  assert.equal(available[0].available, 1);
  assert.equal(available[1].available, 3);

  const b1Locations = issueLocationsForBatch(available, "b1");
  assert.deepEqual(
    b1Locations.map((loc) => [loc.locationId, loc.available]),
    [["loc-desk", 1]],
  );

  // Empty default location falls back to the batch's first location
  assert.equal(resolveIssueLocation(b1Locations, "loc-empty-room"), "loc-desk");

  // Switching to batch 2 switches to batch 2's locations only
  const b2Locations = issueLocationsForBatch(available, "b2");
  assert.deepEqual(
    b2Locations.map((loc) => [loc.locationId, loc.available]),
    [
      ["loc-work", 1],
      ["loc-laundry", 2],
    ],
  );
  assert.equal(resolveIssueLocation(b2Locations, "loc-desk"), "loc-work");
  assert.equal(resolveIssueLocation(b2Locations, "loc-laundry"), "loc-laundry");
});

test("long-term consumable opening excludes fully opened batches and deducts opened quantity", () => {
  const available = availableIssueBatches(sampleBatches, true);
  assert.deepEqual(
    available.map((batch) => [
      batch.batchId,
      batch.available,
      batch.locations.map((loc) => [loc.locationId, loc.available]),
    ]),
    [
      [
        "b2",
        2,
        [
          ["loc-work", 1],
          ["loc-laundry", 1],
        ],
      ],
    ],
  );
});

test("auto-allocate mode aggregates only in-stock locations across batches", () => {
  const available = availableIssueBatches(
    [
      sampleBatches[0],
      sampleBatches[1],
      {
        batchId: "b3",
        label: null,
        expiryDate: null,
        receivedAt: "2026-09-19T08:00:00.000Z",
        locations: [
          { locationId: "loc-laundry", locationName: "洗衣区储物柜", quantity: 2, openedQuantity: 0 },
        ],
      },
    ],
    false,
  );
  const autoLocations = issueLocationsForBatch(available, "");
  assert.deepEqual(
    autoLocations.map((loc) => [loc.locationId, loc.available]),
    [
      ["loc-desk", 1],
      ["loc-work", 1],
      ["loc-laundry", 4],
    ],
  );
});
