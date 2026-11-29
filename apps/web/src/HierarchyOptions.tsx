type OptionNode = { id: string; name: string; depth: number };

export function hierarchyOptions(
  nodes: readonly OptionNode[],
  valueKey: "id" | "name" = "id",
  label: (name: string) => string = name => name,
) {
  return nodes.map(node => (
    <option key={node.id} value={node[valueKey]}>
      {"　".repeat(node.depth)}{label(node.name)}
    </option>
  ));
}
