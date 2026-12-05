import { hierarchyOptions } from "./HierarchyOptions.js";
import { flattenHierarchy } from "./hierarchy.js";
import { useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { apiFetch } from "./i18n/apiFetch.js";
import { displayUnit } from "./i18n/index.js";
import type { Item, Location, Stock } from "./webTypes.js";

export type LocationMinimum = {
  itemId: string;
  itemName: string;
  baseUnit: string;
  locationId: string;
  locationName: string;
  minimumQuantity: number;
  quantity: number;
  shortage: number;
  availableElsewhere: number;
};

export async function loadLocationMinimums(homeId: string, signal?: AbortSignal): Promise<LocationMinimum[]> {
  return readResponse(await apiFetch(`/api/v1/homes/${homeId}/location-minimums`, { signal }));
}

async function readResponse(response: Response) {
  const body = await response.json();
  if (!response.ok) throw new Error(body.message || String(response.status));
  return body;
}

export function transferSourceFor(row: LocationMinimum, items: Item[], stock: Stock[]): Item | null {
  const item = items.find(value => value.id === row.itemId);
  const source = stock.find(value => value.itemId === row.itemId && value.locationId !== row.locationId && value.quantity > 0);
  return item && source ? { ...item, locationId: source.locationId } : null;
}

export function canTransfer(row: LocationMinimum) {
  return row.shortage > 0 && row.availableElsewhere > 0;
}

export function LocationShortageBadges({ rows, onTransfer }: { rows: LocationMinimum[]; onTransfer: (row: LocationMinimum) => void }) {
  const { t } = useTranslation();
  return <>{rows.map(row => {
    const label = t("{{location}}缺 {{quantity}}", { location: row.locationName, quantity: `${row.shortage} ${displayUnit(row.baseUnit)}` });
    return canTransfer(row)
      ? <button type="button" key={row.locationId} className="location-shortage" title={t("移动库存")} onClick={() => onTransfer(row)}>{label}</button>
      : <span key={row.locationId} className="location-shortage">{label}</span>;
  })}</>;
}

export function LocationMinimumRows({ rows, busy, onEdit, onRemove, onTransfer }: {
  rows: LocationMinimum[];
  busy: boolean;
  onEdit: (row: LocationMinimum) => void;
  onRemove: (row: LocationMinimum) => void;
  onTransfer: (row: LocationMinimum) => void;
}) {
  const { t } = useTranslation();
  return <div className="table-wrap"><table><thead><tr>
    <th>{t("存放地点")}</th><th>{t("本位置库存")}</th>
    <th>{t("位置最低量")}</th><th>{t("调拨提醒")}</th><th>{t("操作")}</th>
  </tr></thead><tbody>{rows.map(row => <tr key={`${row.itemId}:${row.locationId}`}>
    <td>{row.locationName}</td>
    <td>{row.quantity} {displayUnit(row.baseUnit)}</td>
    <td>{row.minimumQuantity} {displayUnit(row.baseUnit)}</td>
    <td>{row.shortage > 0
      ? <span className="location-shortage" title={t("其他位置共 {{quantity}}", { quantity: `${row.availableElsewhere} ${displayUnit(row.baseUnit)}` })}>{t("本位置缺少 {{quantity}}", { quantity: `${row.shortage} ${displayUnit(row.baseUnit)}` })}</span>
      : <span className="muted">{t("充足")}</span>}</td>
    <td><div className="row-actions">
      {canTransfer(row) && <button type="button" className="text-button" disabled={busy} onClick={() => onTransfer(row)}>{t("移动库存")}</button>}
      <button type="button" className="text-button" disabled={busy} onClick={() => onEdit(row)}>{t("编辑")}</button>
      <button type="button" className="text-button" disabled={busy} onClick={() => onRemove(row)}>{t("移除")}</button>
    </div></td>
  </tr>)}</tbody></table></div>;
}

export function ItemLocationMinimums({ homeId, item, locations, rows, onSaved, onTransfer }: {
  homeId: string;
  item: Pick<Item, "id" | "baseUnit">;
  locations: Location[];
  rows: LocationMinimum[];
  onSaved: () => void;
  onTransfer: (row: LocationMinimum) => void;
}) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<{ locationId: string; minimum: string; existing: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);

  async function save(ruleLocationId: string, minimumQuantity: number) {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await readResponse(await apiFetch(`/api/v1/homes/${homeId}/items/${item.id}/location-minimums/${ruleLocationId}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ minimumQuantity }),
      }));
      onSaved();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing && await save(editing.locationId, Number(editing.minimum))) setEditing(null);
  }

  const configured = new Set(rows.map(row => row.locationId));
  return <section className="panel item-detail-table location-minimums">
    <div className="panel-head"><div>
      <h2>{t("按位置常备")}</h2>
      <p className="muted">{t("某个位置低于常备量时提醒从其他位置调拨；不影响采购，采购按家庭总库存判断。")}</p>
    </div>{locations.length > 0 && <button type="button" className="text-button" disabled={busy} onClick={() => { setError(""); setEditing({ locationId: "", minimum: "1", existing: false }); }}>{t("添加常备")}</button>}</div>
    {error && !editing && <p role="alert" className="setup-error">{error}</p>}
    {rows.length > 0
      ? <LocationMinimumRows rows={rows} busy={busy} onTransfer={onTransfer}
          onEdit={row => { setError(""); setEditing({ locationId: row.locationId, minimum: String(row.minimumQuantity), existing: true }); }}
          onRemove={row => { void save(row.locationId, 0); }} />
      : <p className="empty">{t("尚未设置按位置常备")}</p>}
    {editing && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !busy && setEditing(null)}>
      <form className="modal" onSubmit={submit}>
        <div className="modal-head"><div><h2>{t(editing.existing ? "编辑常备" : "添加常备")}</h2><p className="muted">{t("低于常备量时提醒从其他位置调拨")}</p></div><button type="button" className="close" aria-label={t("关闭")} disabled={busy} onClick={() => setEditing(null)}><X size={18} strokeWidth={1.8} /></button></div>
        <label>{t("存放地点")}<select required disabled={editing.existing} value={editing.locationId} onChange={event => setEditing({ ...editing, locationId: event.target.value })}>
          <option value="">{t("请选择")}</option>{hierarchyOptions(flattenHierarchy(locations).filter(row => editing.existing || !configured.has(row.id)))}
        </select></label>
        <label>{t("位置最低量")} ({displayUnit(item.baseUnit)})<input type="number" min="0.01" step="0.01" required autoFocus value={editing.minimum} onChange={event => setEditing({ ...editing, minimum: event.target.value })} /></label>
        {error && <p role="alert" className="setup-error">{error}</p>}
        <button type="submit" className="primary full" disabled={busy}>{busy ? t("处理中…") : t("保存")}</button>
      </form>
    </div>}
  </section>;
}
