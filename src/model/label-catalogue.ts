export type LabelCategory = "country" | "place";

export type LabelEntry = {
  readonly id: string;
  readonly category: LabelCategory;
  readonly name: string;
  readonly lon: number;
  readonly lat: number;
  readonly priority: number;
};

export type LabelCatalogue = {
  readonly entries: readonly LabelEntry[];
  readonly byId: ReadonlyMap<string, LabelEntry>;
  readonly byCategory: Readonly<
    Record<LabelCategory, readonly LabelEntry[]>
  >;
};

export type LabelVisibility = {
  readonly hiddenCategories: ReadonlySet<LabelCategory>;
  readonly hiddenIds: ReadonlySet<string>;
};

export type CountryLabelSource = {
  readonly name: string;
  readonly labelLon: number;
  readonly labelLat: number;
};

export type PlaceLabelSource = {
  readonly name: string;
  readonly lon: number;
  readonly lat: number;
  readonly scaleRank: number;
  readonly population: number;
};

export const allLabelsVisible: LabelVisibility = {
  hiddenCategories: new Set<LabelCategory>(),
  hiddenIds: new Set<string>(),
};

const slug = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function createLabelCatalogue(
  countries: readonly CountryLabelSource[],
  places: readonly PlaceLabelSource[],
): LabelCatalogue {
  const countryEntries = countries.map(
    (country, index): LabelEntry => ({
      id: `country:${index}:${slug(country.name)}`,
      category: "country",
      name: country.name,
      lon: country.labelLon,
      lat: country.labelLat,
      priority: 0,
    }),
  );
  const placeEntries = places.map(
    (place, index): LabelEntry => ({
      id: `place:${index}:${slug(place.name)}`,
      category: "place",
      name: place.name,
      lon: place.lon,
      lat: place.lat,
      priority: place.scaleRank,
    }),
  );
  const entries = [...countryEntries, ...placeEntries];
  return {
    entries,
    byId: new Map(
      entries.map((entry) => [entry.id, entry]),
    ),
    byCategory: {
      country: countryEntries,
      place: placeEntries,
    },
  };
}

export function visibleLabels(
  catalogue: LabelCatalogue,
  visibility: LabelVisibility,
): readonly LabelEntry[] {
  return catalogue.entries.filter(
    (entry) =>
      !visibility.hiddenCategories.has(entry.category) &&
      !visibility.hiddenIds.has(entry.id),
  );
}

export function hideLabel(
  visibility: LabelVisibility,
  id: string,
): LabelVisibility {
  return {
    hiddenCategories: visibility.hiddenCategories,
    hiddenIds: new Set([...visibility.hiddenIds, id]),
  };
}

export function showLabel(
  visibility: LabelVisibility,
  id: string,
): LabelVisibility {
  const hiddenIds = new Set(visibility.hiddenIds);
  hiddenIds.delete(id);
  return {
    hiddenCategories: visibility.hiddenCategories,
    hiddenIds,
  };
}

export function toggleLabel(
  visibility: LabelVisibility,
  id: string,
): LabelVisibility {
  return visibility.hiddenIds.has(id)
    ? showLabel(visibility, id)
    : hideLabel(visibility, id);
}

export function hideLabelCategory(
  visibility: LabelVisibility,
  category: LabelCategory,
): LabelVisibility {
  return {
    hiddenCategories: new Set([
      ...visibility.hiddenCategories,
      category,
    ]),
    hiddenIds: visibility.hiddenIds,
  };
}

export function showLabelCategory(
  visibility: LabelVisibility,
  category: LabelCategory,
): LabelVisibility {
  const hiddenCategories = new Set(
    visibility.hiddenCategories,
  );
  hiddenCategories.delete(category);
  return {
    hiddenCategories,
    hiddenIds: visibility.hiddenIds,
  };
}

export function toggleLabelCategory(
  visibility: LabelVisibility,
  category: LabelCategory,
): LabelVisibility {
  return visibility.hiddenCategories.has(category)
    ? showLabelCategory(visibility, category)
    : hideLabelCategory(visibility, category);
}
