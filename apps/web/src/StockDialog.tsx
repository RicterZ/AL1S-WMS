import { hierarchyOptions } from "./HierarchyOptions.js";
import { X } from "lucide-react";
import type * as React from "react";
import { FormEvent, useEffect, useState } from "react";
import { BatchFields } from "./BatchFields.js";
import { batchName, type ItemBatch } from "./ItemBatches.js";
import {
  availableIssueBatches,
  issueLocationsForBatch,
  resolveIssueLocation,
  type AvailableIssueBatch,
} from "./issueBatchSelection.js";
import { getHomeId } from "./apiClient.js";
import { apiFetch } from "./i18n/apiFetch.js";
import i18n, { displayUnit } from "./i18n/index.js";
import { channelLabel } from "./systemLabels.js";
import type { Item, Location, ShoppingChannel } from "./webTypes.js";
const t = i18n.t.bind(i18n);
type StockDialogProps = {
  setStockAction: React.Dispatch<
    React.SetStateAction<{ type: "receipt" | "issue"; item: Item } | null>
  >;
  recordStock: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  stockAction: { type: "receipt" | "issue"; item: Item };
  stockLocationId: string;
  stockTargetLocationId:string;
  setStockTargetLocationId:React.Dispatch<React.SetStateAction<string>>;
  locations:Location[];
  setStockLocationId: React.Dispatch<React.SetStateAction<string>>;
  locationOptions: (Location & { depth: number })[];
  shoppingChannels: ShoppingChannel[];
  expiryStatusFor: (item: Item) => { level: string; label: string };
  busy: boolean;
};
export function StockDialog({
  setStockAction,
  recordStock,
  stockAction,
  stockLocationId,
  setStockLocationId,
  stockTargetLocationId,
  setStockTargetLocationId,
  locationOptions,
  shoppingChannels,
  expiryStatusFor,
  busy,
}: StockDialogProps) {
  const isIssue = stockAction.type === "issue";
  const isLongTerm = isIssue && stockAction.item.consumptionType === "long_term_consumable";
  const [issueBatches, setIssueBatches] = useState<AvailableIssueBatch[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [loadingBatches, setLoadingBatches] = useState(isIssue);
  const [batchesError, setBatchesError] = useState("");
  const unit = displayUnit(stockAction.item.baseUnit);

  useEffect(() => {
    if (!isIssue) return;
    const controller = new AbortController();
    setLoadingBatches(true);
    setBatchesError("");
    apiFetch(`/api/v1/homes/${getHomeId()}/items/${stockAction.item.id}/batches`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(t("无法加载批次"));
        return response.json() as Promise<{ items: ItemBatch[] }>;
      })
      .then((data) => {
        const available = availableIssueBatches(data.items, isLongTerm);
        const firstBatchId = available[0]?.batchId ?? "";
        const nextLocations = issueLocationsForBatch(available, firstBatchId);
        const nextLocation = resolveIssueLocation(nextLocations, stockLocationId);
        setIssueBatches(available);
        setSelectedBatchId(firstBatchId);
        setStockLocationId(nextLocation);
        if (isLongTerm) {
          setStockTargetLocationId((current) =>
            !current || current === stockLocationId ? nextLocation : current,
          );
        }
        setLoadingBatches(false);
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          setBatchesError(error instanceof Error ? error.message : t("无法加载批次"));
          setLoadingBatches(false);
        }
      });
    return () => controller.abort();
  }, [isIssue, isLongTerm, stockAction.item.id]);

  const issueLocations = isIssue
    ? issueLocationsForBatch(issueBatches, selectedBatchId)
    : [];
  const selectedLocation = issueLocations.find(
    (location) => location.locationId === stockLocationId,
  );
  const maxAvailable = selectedLocation?.available;
  const issueDisabled =
    isIssue && (loadingBatches || Boolean(batchesError) || !selectedLocation);

  function handleBatchChange(nextBatchId: string) {
    setSelectedBatchId(nextBatchId);
    const nextLocations = issueLocationsForBatch(issueBatches, nextBatchId);
    const nextLocation = resolveIssueLocation(nextLocations, stockLocationId);
    if (nextLocation !== stockLocationId) {
      if (stockTargetLocationId === stockLocationId) {
        setStockTargetLocationId(nextLocation);
      }
      setStockLocationId(nextLocation);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) =>
        event.target === event.currentTarget && setStockAction(null)
      }
    >
      <form className="modal" onSubmit={recordStock}>
        <div className="modal-head">
          <div>
            <h2>
              {stockAction.type === "receipt"
                ? t("入库物资")
                : isLongTerm
                  ? t("开封物资")
                  : t("领用物资")}
            </h2>
            <p className="muted">{stockAction.item.name}</p>
          </div>
          <button
            type="button"
            className="close"
            onClick={() => setStockAction(null)}
            aria-label={t("关闭")}
          >
            <X size={18} strokeWidth={1.8} />
          </button>
        </div>
        {stockAction.type === "receipt" ? (
          <>
            <label>
              {t("存放地点")}
              <select
                name="locationId"
                value={stockLocationId}
                onChange={(event) => {
                  if (stockTargetLocationId === stockLocationId) {
                    setStockTargetLocationId(event.target.value);
                  }
                  setStockLocationId(event.target.value);
                }}
              >
                {hierarchyOptions(locationOptions)}
              </select>
            </label>
            <BatchFields title={t("新入库批次（可选）")} />
          </>
        ) : loadingBatches ? (
          <p className="muted" role="status">{t("加载中…")}</p>
        ) : batchesError ? (
          <p className="setup-error" role="alert">{batchesError}</p>
        ) : !issueBatches.length ? (
          <p className="setup-error" role="alert">
            {isLongTerm ? t("暂无可开封库存") : t("暂无可领用库存")}
          </p>
        ) : (
          <>
            <label>
              {isLongTerm ? t("开封批次") : t("领用批次")}
              <select
                name="batchId"
                value={selectedBatchId}
                onChange={(event) => handleBatchChange(event.target.value)}
              >
                {issueBatches.map((batch) => (
                  <option key={batch.batchId} value={batch.batchId}>
                    {batchName(batch)} {t("· 剩余")} {batch.available} {unit} ·{" "}
                    {batch.expiryDate || t("无到期日")}
                  </option>
                ))}
                {issueBatches.length > 1 && (
                  <option value="">{t("自动分配：最早到期优先，无日期最后")}</option>
                )}
              </select>
            </label>
            <label>
              {t("批次地点")}
              <select
                name="locationId"
                value={stockLocationId}
                onChange={(event) => {
                  if (stockTargetLocationId === stockLocationId) {
                    setStockTargetLocationId(event.target.value);
                  }
                  setStockLocationId(event.target.value);
                }}
              >
                {issueLocations.map((location) => (
                  <option key={location.locationId} value={location.locationId}>
                    {location.locationName || t("未指定")} · {location.available} {unit}
                  </option>
                ))}
              </select>
            </label>
            {isLongTerm && (
              <label>
                {t("开封后使用地点")}
                <select
                  name="targetLocationId"
                  value={stockTargetLocationId}
                  onChange={(event) => setStockTargetLocationId(event.target.value)}
                >
                  {hierarchyOptions(locationOptions)}
                </select>
              </label>
            )}
          </>
        )}
        {stockAction.type === "receipt" && (
          <fieldset className="purchase-cost">
            <legend>{t("采购成本（可选）")}</legend>
            <div className="form-row">
              <label>
                {t("实付总价")}
                <input
                  name="totalPrice"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                />
              </label>
              <label>
                {t("采购日期")}
                <input
                  name="purchaseDate"
                  type="date"
                  defaultValue={new Date().toISOString().slice(0, 10)}
                />
              </label>
              <label>
                {t("购买渠道")}
                <select name="channelId" defaultValue="">
                  <option value="">{t("未指定")}</option>
                  {shoppingChannels.map((channel) => (
                    <option key={channel.id} value={channel.id}>
                      {channelLabel(channel.name)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </fieldset>
        )}
        {stockAction.type === "issue" && !isLongTerm && (
          <label>
            {t("领用类型")}
            <select
              name="issueReason"
              defaultValue={
                expiryStatusFor(stockAction.item).level === "expired"
                  ? "expired"
                  : stockAction.item.consumptionType === "non_consumable"
                    ? "damaged"
                    : "used"
              }
            >
              {stockAction.item.consumptionType !== "non_consumable" && (
                <option value="used">{t("正常使用")}</option>
              )}
              <option value="expired">{t("过期报废")}</option>
              <option value="damaged">{t("损坏")}</option>
            </select>
          </label>
        )}
        <label>
          {t("数量")}
          {maxAvailable !== undefined && ` (${t("可用")} ${maxAvailable} ${unit})`}
          <input
            key={isIssue ? `${selectedBatchId}:${stockLocationId}:${maxAvailable ?? ""}` : "receipt"}
            name="quantity"
            type="number"
            min="0"
            max={maxAvailable}
            step="any"
            defaultValue={maxAvailable !== undefined && maxAvailable < 1 ? String(maxAvailable) : "1"}
            autoFocus
            required
          />
        </label>
        <label>
          {t("备注（可选）")}
          <input name="reason" placeholder={t("例如：本周采购")} />
        </label>
        <button className="primary full" disabled={busy || issueDisabled}>
          {busy
            ? t("处理中…")
            : t("确认{{action}}", {
                action:
                  stockAction.type === "receipt"
                    ? t("入库")
                    : isLongTerm
                      ? t("开封")
                      : t("领用"),
              })}
        </button>
      </form>
    </div>
  );
}
