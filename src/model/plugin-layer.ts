export type LayerKind =
  | "basemap"
  | "labels"
  | "data"
  | "custom";

export type FieldType =
  | "string"
  | "number"
  | "boolean"
  | "geometry"
  | "date";

export type DataField = {
  readonly name: string;
  readonly type: FieldType;
  readonly nullable?: boolean;
};

export type DataModel = {
  readonly id: string;
  readonly version: string;
  readonly fields: readonly DataField[];
  readonly provenance: string;
};

export type PluginDefinition = {
  readonly id: string;
  readonly name: string;
  readonly kind: LayerKind;
  readonly renderer: string;
  readonly dataModel?: DataModel;
};

export type PluginRegistry = Readonly<
  Record<string, PluginDefinition>
>;

export type LayerInstance = {
  readonly id: string;
  readonly pluginId: string;
  readonly kind: LayerKind;
  readonly renderer: string;
  readonly sourceId: string;
  readonly visible: boolean;
  readonly opacity: number;
  readonly order: number;
};

export function registerPlugin(
  registry: PluginRegistry,
  plugin: PluginDefinition,
): PluginRegistry {
  return { ...registry, [plugin.id]: plugin };
}

function sortedLayers(
  layers: readonly LayerInstance[],
): readonly LayerInstance[] {
  return [...layers].sort(
    (a, b) =>
      a.order - b.order || a.id.localeCompare(b.id),
  );
}

export function upsertLayer(
  layers: readonly LayerInstance[],
  layer: LayerInstance,
): readonly LayerInstance[] {
  return sortedLayers([
    ...layers.filter(
      (existing) => existing.id !== layer.id,
    ),
    layer,
  ]);
}

export function removeLayer(
  layers: readonly LayerInstance[],
  layerId: string,
): readonly LayerInstance[] {
  return layers.filter((layer) => layer.id !== layerId);
}

export function setLayerVisible(
  layers: readonly LayerInstance[],
  layerId: string,
  visible: boolean,
): readonly LayerInstance[] {
  return layers.map((layer) =>
    layer.id === layerId ? { ...layer, visible } : layer,
  );
}

export function ensureBasemapLayer(
  layers: readonly LayerInstance[],
  basemap: LayerInstance,
): readonly LayerInstance[] {
  return upsertLayer(
    layers.filter((layer) => layer.kind !== "basemap"),
    basemap,
  );
}
