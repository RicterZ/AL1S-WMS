import { ArrowRightLeft, MapPin, Pencil } from "lucide-react";
import i18n, { displayUnit, localeForDates } from "./i18n/index.js";
import { channelLabel } from "./systemLabels.js";
import "./itemBatches.css";
const t = i18n.t.bind(i18n);

export type BatchLocation = { locationId: string; locationName: string | null; quantity: number; openedQuantity: number };
export type ItemBatch = {
  batchId: string;
  label: string | null;
  manufacturedDate: string | null;
  expiryDate: string | null;
  receivedAt: string;
  legacy: number;
  initialQuantity: number;
  quantity: number;
  openedQuantity: number;
  totalPrice: number | null;
  unitPrice: number | null;
  purchaseCurrency: string | null;
  purchasedDate: string | null;
  channelId: string | null;
  channelName: string | null;
  locations: BatchLocation[];
};

export function batchCode(batchId: string) {
  return `#${batchId.slice(0, 8).toUpperCase()}`;
}

export function batchName(batch: Pick<ItemBatch, "label" | "receivedAt">) {
  return batch.label || t("{{date}} 入库", { date: new Date(batch.receivedAt).toLocaleDateString(localeForDates(), { year: "numeric", month: "2-digit", day: "2-digit" }) });
}

function expiryState(expiryDate: string | null) {
  if (!expiryDate) return { tone: "none", text: t("未设置到期") };
  const today = new Date().toISOString().slice(0, 10);
  const days = Math.round((Date.parse(expiryDate) - Date.parse(today)) / 86400000);
  if (days < 0) return { tone: "danger", text: t("已过期 {{days}} 天", { days: -days }) };
  if (days <= 30) return { tone: "warning", text: t("{{days}} 天后到期", { days }) };
  return { tone: "ok", text: t("{{date}} 到期", { date: expiryDate }) };
}

export function ItemBatchList({ batches, unit, currency, busy = false, onEdit, onMove }: {
  batches: ItemBatch[];
  unit: string;
  currency: string;
  busy?: boolean;
  onEdit?: (batch: ItemBatch) => void;
  onMove?: (batch: ItemBatch, location: BatchLocation) => void;
}) {
  const money = (value: number, recordCurrency: string | null) => new Intl.NumberFormat(localeForDates(), { style: "currency", currency: recordCurrency || currency || "CNY" }).format(value);
  if (!batches.length) return <p className="empty">{t("暂无批次")}</p>;
  return <div className="table-wrap item-batch-table-wrap">
    <table className="item-batch-table">
      <thead>
        <tr>
          <th>{t("批次")}</th>
          <th>{t("保质期")}</th>
          <th>{t("单价")}</th>
          <th className="item-batch-num">{t("数量")}</th>
          <th>{t("存放地点")}</th>
          {onEdit && <th className="item-batch-col-actions">{t("操作")}</th>}
        </tr>
      </thead>
      <tbody>
        {batches.map(batch => {
          const expiry = expiryState(batch.expiryDate);
          const purchaseParts = [
            batch.totalPrice === null ? null : `${money(batch.totalPrice, batch.purchaseCurrency)} · ${batch.initialQuantity} ${displayUnit(unit)}`,
            batch.channelName ? channelLabel(batch.channelName) : null,
          ].filter(Boolean);
          return <tr key={batch.batchId} className={batch.quantity === 0 ? "is-empty" : undefined}>
            <td className="item-batch-cell-name">
              <strong>{batchName(batch)}</strong>
              <span className="item-batch-id-row">
                <code>{batchCode(batch.batchId)}</code>
                {batch.legacy ? <small>{t("历史库存")}</small> : null}
              </span>
            </td>
            <td className="item-batch-cell-expiry">
              <span className={`item-batch-expiry ${expiry.tone}`}>{expiry.text}</span>
              {batch.manufacturedDate && <small className="item-batch-sub">{t("生产日期")} {batch.manufacturedDate}</small>}
            </td>
            <td className="item-batch-cell-cost">
              <span className="item-batch-price">{batch.unitPrice === null ? <span className="muted">{t("未知")}</span> : money(batch.unitPrice, batch.purchaseCurrency)}</span>
              {purchaseParts.length > 0 && <small className="item-batch-sub">{purchaseParts.join(" · ")}</small>}
            </td>
            <td className="item-batch-cell-qty item-batch-num">
              <b className="item-batch-total">{batch.quantity} <small>{displayUnit(unit)}</small></b>
            </td>
            <td className="item-batch-cell-locations">
              {batch.locations.length ? <ul className="item-batch-locations">
                {batch.locations.map(location => <li key={location.locationId}>
                  <span className="item-batch-loc-name"><MapPin size={12} /><span>{location.locationName || t("未指定")}</span></span>
                  <span className="item-batch-loc-qty">
                    {location.quantity} {displayUnit(unit)}
                    {location.openedQuantity > 0 && <small>{t("其中已开封 {{quantity}}", { quantity: location.openedQuantity })}</small>}
                  </span>
                  {onMove && <button type="button" className="text-button" disabled={busy} onClick={() => onMove(batch, location)}><ArrowRightLeft size={12} />{t("移动")}</button>}
                </li>)}
              </ul> : <span className="muted">{t("已用完")}</span>}
            </td>
            {onEdit && <td className="item-batch-cell-actions">
              <button type="button" className="text-button" disabled={busy} onClick={() => onEdit(batch)}><Pencil size={12} />{t("编辑")}</button>
            </td>}
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}
