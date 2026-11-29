import { hierarchyOptions } from "./HierarchyOptions.js";
import { flattenHierarchy } from "./hierarchy.js";
import { useRef, useState, type FormEvent } from "react";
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
    <td>{row.shortage > 0 ? <>
      <strong>{t("本位置缺少 {{quantity}}", { quantity: `${row.shortage} ${displayUnit(row.baseUnit)}` })}</strong>
      <p className="muted">{t("其他位置共 {{quantity}}", { quantity: `${row.availableElsewhere} ${displayUnit(row.baseUnit)}` })}</p>
    </> : t("充足")}</td>
    <td className="location-minimum-actions"><button type="button" className="text-button" disabled={busy} onClick={() => onEdit(row)}>{t("编辑")}</button>{" "}
      <button type="button" className="text-button" disabled={busy} onClick={() => onRemove(row)}>{t("移除")}</button>{" "}
      {canTransfer(row) && <button type="button" className="text-button" disabled={busy} onClick={() => onTransfer(row)}>{t("移动库存")}</button>}
    </td>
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
  const [locationId, setLocationId] = useState("");
  const [minimum, setMinimum] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function save(ruleLocationId: string, minimumQuantity: number) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await readResponse(await apiFetch(`/api/v1/homes/${homeId}/items/${item.id}/location-minimums/${ruleLocationId}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ minimumQuantity }),
      }));
      setLocationId("");
      setMinimum("1");
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save(locationId, Number(minimum));
  }

  return <section className="panel location-minimums">
    <div className="panel-head"><div>
      <h2>{t("按位置常备")}</h2>
      <p className="muted">{t("某个位置低于常备量时提醒从其他位置调拨；不影响采购，采购按家庭总库存判断。")}</p>
    </div></div>
    {rows.length > 0 && <LocationMinimumRows rows={rows} busy={busy} onTransfer={onTransfer}
      onEdit={row => { setLocationId(row.locationId); setMinimum(String(row.minimumQuantity)); inputRef.current?.focus(); }}
      onRemove={row => { void save(row.locationId, 0); }} />}
    <form onSubmit={submit}>
      <fieldset className="form-row" disabled={busy || locations.length === 0}>
        <label>{t("存放地点")}<select required value={locationId} onChange={event => setLocationId(event.target.value)}>
          <option value="">{t("请选择")}</option>{hierarchyOptions(flattenHierarchy(locations))}
        </select></label>
        <label>{t("位置最低量")} ({displayUnit(item.baseUnit)})<input ref={inputRef} type="number" min="0" step="0.01" required value={minimum} onChange={event => setMinimum(event.target.value)} /></label>
        <button type="submit" className="secondary" disabled={busy}>{busy ? t("处理中…") : t("保存")}</button>
      </fieldset>
    </form>
    {error && <p role="alert" className="setup-error">{error}</p>}
  </section>;
}
