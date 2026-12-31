import type {
  CatalogEntry,
  SchemaField,
} from "./data-catalog";

export type DatasetFilterOperator =
  | "exact"
  | "contains"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "is-null"
  | "is-not-null";

export type DatasetFilterValue =
  | string
  | number
  | boolean
  | null;

export type DatasetFilter = {
  readonly field: string;
  readonly operator: DatasetFilterOperator;
  readonly value: DatasetFilterValue;
};

export type DatasetSort = {
  readonly field: string;
  readonly direction: "asc" | "desc";
};

export type DatasetExploration = {
  readonly filters: readonly DatasetFilter[];
  readonly facetFields: readonly string[];
  readonly sort: DatasetSort | null;
  readonly pageCursor: string | null;
};

export type DatasetFacetValue = {
  readonly value: DatasetFilterValue;
  readonly count: number;
  readonly selected: boolean;
};

export type DatasetFacet = {
  readonly field: string;
  readonly values: readonly DatasetFacetValue[];
  readonly truncated: boolean;
};

export type DatasetExplorationValidation =
  | {
      readonly ok: true;
      readonly value: DatasetExploration;
    }
  | {
      readonly ok: false;
      readonly errors: readonly string[];
    };

export type DatasetFacetsValidation =
  | {
      readonly ok: true;
      readonly value: readonly DatasetFacet[];
    }
  | {
      readonly ok: false;
      readonly errors: readonly string[];
    };

export const emptyDatasetExploration: DatasetExploration = {
  filters: [],
  facetFields: [],
  sort: null,
  pageCursor: null,
};

const operators: readonly DatasetFilterOperator[] = [
  "exact",
  "contains",
  "gt",
  "gte",
  "lt",
  "lte",
  "is-null",
  "is-not-null",
];

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function hasOnlyKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
): boolean {
  return Object.keys(value).every((key) =>
    keys.includes(key),
  );
}

function fieldByName(
  entry: CatalogEntry,
  name: string,
): SchemaField | null {
  return (
    entry.schema.find((field) => field.name === name) ??
    null
  );
}

function isDateValue(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?)?$/.test(
      value,
    ) &&
    Number.isFinite(Date.parse(value))
  );
}

function scalarMatchesField(
  field: SchemaField,
  value: DatasetFilterValue,
): boolean {
  if (value === null) return false;
  switch (field.type) {
    case "string":
      return typeof value === "string";
    case "number":
      return (
        typeof value === "number" &&
        Number.isFinite(value)
      );
    case "integer":
      return (
        typeof value === "number" &&
        Number.isInteger(value)
      );
    case "boolean":
      return typeof value === "boolean";
    case "date":
      return isDateValue(value);
    case "geometry":
      return false;
  }
}

function filterValueIsValid(
  field: SchemaField,
  filter: DatasetFilter,
): boolean {
  switch (filter.operator) {
    case "exact":
      return scalarMatchesField(field, filter.value);
    case "contains":
      return (
        field.type === "string" &&
        typeof filter.value === "string" &&
        filter.value.length > 0
      );
    case "gt":
    case "gte":
    case "lt":
    case "lte":
      return (
        (field.type === "number" ||
          field.type === "integer" ||
          field.type === "date") &&
        scalarMatchesField(field, filter.value)
      );
    case "is-null":
    case "is-not-null":
      return field.nullable && filter.value === null;
  }
}

export function suggestedFacetFields(
  entry: CatalogEntry,
): readonly string[] {
  if (entry.suggestedFacetFields !== undefined) {
    return [...entry.suggestedFacetFields];
  }
  return entry.schema
    .filter((field) => {
      if (
        field.type !== "string" &&
        field.type !== "boolean"
      ) {
        return false;
      }
      const name = field.name.toLowerCase();
      return (
        name !== "name" &&
        name !== "title" &&
        name !== "description" &&
        !name.endsWith("_name") &&
        !name.includes("url") &&
        !/(^|_)id(_|$)/.test(name) &&
        !name.endsWith("idnr")
      );
    })
    .map((field) => field.name);
}

export function validateDatasetExploration(
  entry: CatalogEntry,
  value: unknown,
): DatasetExplorationValidation {
  if (!isRecord(value)) {
    return {
      ok: false,
      errors: ["Exploration State must be an object"],
    };
  }
  const errors: string[] = [];
  if (
    !hasOnlyKeys(value, [
      "filters",
      "facetFields",
      "sort",
      "pageCursor",
    ])
  ) {
    errors.push("Exploration State has unknown fields");
  }

  const filters: DatasetFilter[] = [];
  if (!Array.isArray(value.filters)) {
    errors.push("Exploration filters must be an array");
  } else {
    const seen = new Set<string>();
    value.filters.forEach((item, index) => {
      const label = "filter " + String(index);
      if (
        !isRecord(item) ||
        !hasOnlyKeys(item, ["field", "operator", "value"]) ||
        typeof item.field !== "string" ||
        typeof item.operator !== "string" ||
        !operators.includes(
          item.operator as DatasetFilterOperator,
        ) ||
        !(
          item.value === null ||
          typeof item.value === "string" ||
          typeof item.value === "number" ||
          typeof item.value === "boolean"
        )
      ) {
        errors.push(label + " is invalid");
        return;
      }
      const filter: DatasetFilter = {
        field: item.field,
        operator: item.operator as DatasetFilterOperator,
        value: item.value,
      };
      const field = fieldByName(entry, filter.field);
      if (field === null) {
        errors.push(
          label + " field is not in the Dataset schema",
        );
        return;
      }
      if (!filterValueIsValid(field, filter)) {
        errors.push(
          label + " value does not match its field",
        );
        return;
      }
      const key = JSON.stringify([
        filter.field,
        filter.operator,
        filter.value,
      ]);
      if (seen.has(key)) {
        errors.push(label + " duplicates another filter");
        return;
      }
      seen.add(key);
      filters.push(filter);
    });
  }

  const facetFields: string[] = [];
  if (!Array.isArray(value.facetFields)) {
    errors.push("Exploration facetFields must be an array");
  } else {
    value.facetFields.forEach((item) => {
      if (typeof item !== "string") {
        errors.push("Facet field must be a string");
        return;
      }
      const field = fieldByName(entry, item);
      if (
        field === null ||
        (field.type !== "string" &&
          field.type !== "boolean" &&
          field.type !== "integer")
      ) {
        errors.push(
          "Facet field " + item + " is not categorical",
        );
        return;
      }
      if (facetFields.includes(item)) {
        errors.push("Facet field " + item + " is duplicated");
        return;
      }
      facetFields.push(item);
    });
  }

  let sort: DatasetSort | null = null;
  if (value.sort !== null) {
    if (
      !isRecord(value.sort) ||
      !hasOnlyKeys(value.sort, ["field", "direction"]) ||
      typeof value.sort.field !== "string" ||
      (value.sort.direction !== "asc" &&
        value.sort.direction !== "desc")
    ) {
      errors.push("Exploration sort is invalid");
    } else {
      const field = fieldByName(entry, value.sort.field);
      if (field === null || field.type === "geometry") {
        errors.push(
          "Sort field is not in the Dataset schema",
        );
      } else {
        sort = {
          field: value.sort.field,
          direction: value.sort.direction,
        };
      }
    }
  }

  let pageCursor: string | null = null;
  if (value.pageCursor !== null) {
    if (
      typeof value.pageCursor !== "string" ||
      value.pageCursor.length === 0 ||
      value.pageCursor.length > 500
    ) {
      errors.push("Exploration pageCursor is invalid");
    } else {
      pageCursor = value.pageCursor;
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { filters, facetFields, sort, pageCursor },
  };
}

export function validateDatasetFacets(
  entry: CatalogEntry,
  exploration: DatasetExploration,
  value: unknown,
): DatasetFacetsValidation {
  if (!Array.isArray(value)) {
    return { ok: false, errors: ["Facets must be an array"] };
  }
  const errors: string[] = [];
  if (value.length !== exploration.facetFields.length) {
    errors.push(
      "Facet results must match Exploration facet fields",
    );
  }
  const facets: DatasetFacet[] = [];
  value.forEach((item, index) => {
    const expectedField = exploration.facetFields[index];
    if (
      !isRecord(item) ||
      !hasOnlyKeys(item, ["field", "values", "truncated"]) ||
      typeof item.field !== "string" ||
      item.field !== expectedField ||
      typeof item.truncated !== "boolean" ||
      !Array.isArray(item.values)
    ) {
      errors.push(
        "facet " + String(index) + " is invalid",
      );
      return;
    }
    const facetField = item.field;
    const field = fieldByName(entry, facetField);
    if (field === null) {
      errors.push(
        "facet " + String(index) + " field is unknown",
      );
      return;
    }
    const values: DatasetFacetValue[] = [];
    const seen = new Set<string>();
    let previousCount = Number.POSITIVE_INFINITY;
    item.values.forEach((facetValue) => {
      if (
        !isRecord(facetValue) ||
        !hasOnlyKeys(facetValue, [
          "value",
          "count",
          "selected",
        ]) ||
        !(
          facetValue.value === null ||
          typeof facetValue.value === "string" ||
          typeof facetValue.value === "number" ||
          typeof facetValue.value === "boolean"
        ) ||
        typeof facetValue.count !== "number" ||
        !Number.isInteger(facetValue.count) ||
        facetValue.count <= 0 ||
        typeof facetValue.selected !== "boolean"
      ) {
        errors.push(
          "facet " + item.field + " has an invalid value",
        );
        return;
      }
      const candidate: DatasetFacetValue = {
        value: facetValue.value,
        count: facetValue.count,
        selected: facetValue.selected,
      };
      if (
        candidate.value === null
          ? !field.nullable
          : !scalarMatchesField(field, candidate.value)
      ) {
        errors.push(
          "facet " +
            item.field +
            " value does not match its field",
        );
        return;
      }
      const key = JSON.stringify(candidate.value);
      if (seen.has(key)) {
        errors.push(
          "facet " + item.field + " value is duplicated",
        );
        return;
      }
      seen.add(key);
      if (candidate.count > previousCount) {
        errors.push(
          "facet " +
            item.field +
            " values must be sorted by count",
        );
        return;
      }
      previousCount = candidate.count;
      const expectedSelected =
        candidate.value === null
          ? exploration.filters.some(
              (filter) =>
                filter.field === item.field &&
                filter.operator === "is-null",
            )
          : exploration.filters.some(
              (filter) =>
                filter.field === item.field &&
                filter.operator === "exact" &&
                filter.value === candidate.value,
            );
      if (candidate.selected !== expectedSelected) {
        errors.push(
          "facet " +
            item.field +
            " selected state does not match filters",
        );
        return;
      }
      values.push(candidate);
    });
    facets.push({
      field: facetField,
      values,
      truncated: item.truncated,
    });
  });
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: facets };
}

export function withFacetFilter(
  exploration: DatasetExploration,
  field: string,
  value: DatasetFilterValue,
): DatasetExploration {
  const filters = exploration.filters.filter(
    (filter) =>
      !(
        filter.field === field &&
        (filter.operator === "exact" ||
          filter.operator === "is-null")
      ),
  );
  filters.push({
    field,
    operator: value === null ? "is-null" : "exact",
    value,
  });
  return {
    ...exploration,
    filters,
    facetFields: exploration.facetFields.includes(field)
      ? exploration.facetFields
      : [...exploration.facetFields, field],
    pageCursor: null,
  };
}

export function withoutDatasetFilter(
  exploration: DatasetExploration,
  filterIndex: number,
): DatasetExploration {
  if (
    filterIndex < 0 ||
    filterIndex >= exploration.filters.length
  ) {
    return exploration;
  }
  return {
    ...exploration,
    filters: exploration.filters.filter(
      (_, index) => index !== filterIndex,
    ),
    pageCursor: null,
  };
}

export function withFacetField(
  exploration: DatasetExploration,
  field: string,
): DatasetExploration {
  if (exploration.facetFields.includes(field)) {
    return exploration;
  }
  return {
    ...exploration,
    facetFields: [...exploration.facetFields, field],
  };
}

export function withoutFacetField(
  exploration: DatasetExploration,
  field: string,
): DatasetExploration {
  return {
    ...exploration,
    facetFields: exploration.facetFields.filter(
      (item) => item !== field,
    ),
  };
}

export function toggleDatasetSort(
  exploration: DatasetExploration,
  field: string,
): DatasetExploration {
  const sort: DatasetSort | null =
    exploration.sort?.field !== field
      ? { field, direction: "asc" }
      : exploration.sort.direction === "asc"
        ? { field, direction: "desc" }
        : null;
  return { ...exploration, sort, pageCursor: null };
}

export function withPageCursor(
  exploration: DatasetExploration,
  pageCursor: string | null,
): DatasetExploration {
  return { ...exploration, pageCursor };
}

function encodeFilterValue(
  value: DatasetFilterValue,
): string {
  if (value === null) return "z:";
  if (typeof value === "boolean") {
    return "b:" + String(value);
  }
  if (typeof value === "number") {
    return "n:" + String(value);
  }
  return "s:" + value;
}

export function encodeDatasetExploration(
  exploration: DatasetExploration,
): string {
  const params = new URLSearchParams();
  exploration.filters.forEach((filter) => {
    params.append(
      "filter",
      filter.field +
        ":" +
        filter.operator +
        ":" +
        encodeFilterValue(filter.value),
    );
  });
  exploration.facetFields.forEach((field) => {
    params.append("facet", field);
  });
  if (exploration.sort !== null) {
    params.append(
      "sort",
      exploration.sort.field +
        ":" +
        exploration.sort.direction,
    );
  }
  if (exploration.pageCursor !== null) {
    params.append("cursor", exploration.pageCursor);
  }
  return params.toString();
}

function decodeFilter(
  text: string,
): DatasetFilter | string {
  const first = text.indexOf(":");
  const second = text.indexOf(":", first + 1);
  const third = text.indexOf(":", second + 1);
  if (first <= 0 || second <= first || third <= second) {
    return "Exploration filter parameter is invalid";
  }
  const field = text.slice(0, first);
  const operator = text.slice(first + 1, second);
  const type = text.slice(second + 1, third);
  const raw = text.slice(third + 1);
  if (
    !operators.includes(operator as DatasetFilterOperator)
  ) {
    return "Exploration filter operator is invalid";
  }
  let value: DatasetFilterValue;
  if (type === "z" && raw === "") {
    value = null;
  } else if (type === "b" && raw === "true") {
    value = true;
  } else if (type === "b" && raw === "false") {
    value = false;
  } else if (type === "n" && raw.length > 0) {
    value = Number(raw);
    if (!Number.isFinite(value)) {
      return "Exploration filter number is invalid";
    }
  } else if (type === "s") {
    value = raw;
  } else {
    return "Exploration filter value is invalid";
  }
  return {
    field,
    operator: operator as DatasetFilterOperator,
    value,
  };
}

export function decodeDatasetExploration(
  entry: CatalogEntry,
  query: string,
): DatasetExplorationValidation {
  const params = new URLSearchParams(query);
  const errors: string[] = [];
  const filters: DatasetFilter[] = [];
  params.getAll("filter").forEach((text) => {
    const filter = decodeFilter(text);
    if (typeof filter === "string") {
      errors.push(filter);
    } else {
      filters.push(filter);
    }
  });
  const sortParams = params.getAll("sort");
  let sort: DatasetSort | null = null;
  if (sortParams.length > 1) {
    errors.push("Exploration sort parameter is duplicated");
  } else if (sortParams.length === 1) {
    const text = sortParams[0] ?? "";
    const split = text.lastIndexOf(":");
    const field = text.slice(0, split);
    const direction = text.slice(split + 1);
    if (
      split <= 0 ||
      (direction !== "asc" && direction !== "desc")
    ) {
      errors.push("Exploration sort parameter is invalid");
    } else {
      sort = { field, direction };
    }
  }
  const cursorParams = params.getAll("cursor");
  if (cursorParams.length > 1) {
    errors.push("Exploration cursor parameter is duplicated");
  }
  const validation = validateDatasetExploration(entry, {
    filters,
    facetFields: params.getAll("facet"),
    sort,
    pageCursor: cursorParams[0] ?? null,
  });
  if (!validation.ok) errors.push(...validation.errors);
  if (errors.length > 0 || !validation.ok) {
    return { ok: false, errors };
  }
  return validation;
}
