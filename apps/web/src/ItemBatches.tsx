import { ArrowRightLeft, CalendarDays, MapPin, Pencil } from "lucide-react";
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
  return <div className="item-batch-list">
    {batches.map(batch => {
      const expiry = expiryState(batch.expiryDate);
      return <article className="item-batch-card" key={batch.batchId}>
        <header>
          <div className="item-batch-title">
            <strong>{batchName(batch)}</strong>
            <code>{batchCode(batch.batchId)}</code>
            {batch.legacy ? <small>{t("历史库存")}</small> : null}
          </div>
          <span className={`item-batch-expiry ${expiry.tone}`}>{expiry.text}</span>
          <b className="item-batch-total">{batch.quantity} <small>{displayUnit(unit)}</small></b>
          {onEdit && <button type="button" className="text-button" disabled={busy} onClick={() => onEdit(batch)}><Pencil size={13} />{t("编辑")}</button>}
        </header>
        <dl className="item-batch-meta">
          <div><dt><CalendarDays size={12} />{t("生产日期")}</dt><dd>{batch.manufacturedDate || "--"}</dd></div>
          <div><dt>{t("到期日期")}</dt><dd>{batch.expiryDate || "--"}</dd></div>
          <div><dt>{t("单价")}</dt><dd>{batch.unitPrice === null ? t("未知") : money(batch.unitPrice, batch.purchaseCurrency)}</dd></div>
          <div><dt>{t("采购")}</dt><dd>{batch.totalPrice === null ? "--" : `${money(batch.totalPrice, batch.purchaseCurrency)} · ${batch.initialQuantity} ${displayUnit(unit)}`}{batch.channelName ? ` · ${channelLabel(batch.channelName)}` : ""}</dd></div>
        </dl>
        {batch.locations.length ? <ul className="item-batch-locations">
          {batch.locations.map(location => <li key={location.locationId}>
            <span><MapPin size={13} />{location.locationName || t("未指定")}</span>
            <span className="item-batch-location-qty">{location.quantity} {displayUnit(unit)}{location.openedQuantity > 0 && <small>{t("其中已开封 {{quantity}}", { quantity: location.openedQuantity })}</small>}</span>
            {onMove && <button type="button" className="text-button" disabled={busy} onClick={() => onMove(batch, location)}><ArrowRightLeft size={13} />{t("移动")}</button>}
          </li>)}
        </ul> : <p className="item-batch-empty">{t("已用完")}</p>}
      </article>;
    })}
  </div>;
}
