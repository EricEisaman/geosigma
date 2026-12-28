import type {
  LabelCatalogue,
  LabelCategory,
  LabelEntry,
} from "./label-catalogue";

export type LabelRuleAction = "show" | "hide";

export type LabelRuleSelector =
  | {
      readonly kind: "label";
      readonly id: string;
    }
  | {
      readonly kind: "category";
      readonly category: LabelCategory;
    }
  | {
      readonly kind: "nameIncludes";
      readonly text: string;
    }
  | {
      readonly kind: "priorityAtMost";
      readonly priority: number;
    };

export type LabelRule = {
  readonly id: string;
  readonly action: LabelRuleAction;
  readonly selector: LabelRuleSelector;
  readonly color?: string;
};

export type LabelLayerPayload = {
  readonly rules: readonly LabelRule[];
};

export type ResolvedLabel = {
  readonly entry: LabelEntry;
  readonly visible: boolean;
  readonly color?: string;
};

function matchesSelector(
  entry: LabelEntry,
  selector: LabelRuleSelector,
): boolean {
  switch (selector.kind) {
    case "label":
      return entry.id === selector.id;
    case "category":
      return entry.category === selector.category;
    case "nameIncludes":
      return entry.name
        .toLowerCase()
        .includes(selector.text.toLowerCase());
    case "priorityAtMost":
      return entry.priority <= selector.priority;
  }
}

export function resolveLabelLayers(
  catalogue: LabelCatalogue,
  payloads: readonly LabelLayerPayload[],
): readonly ResolvedLabel[] {
  return catalogue.entries.map((entry) => {
    let shown = false;
    let hidden = false;
    let color: string | undefined;
    for (const payload of payloads) {
      for (const rule of payload.rules) {
        if (!matchesSelector(entry, rule.selector)) {
          continue;
        }
        if (rule.action === "show") {
          shown = true;
        } else {
          hidden = true;
        }
        if (rule.color) {
          color = rule.color;
        }
      }
    }
    return {
      entry,
      visible: shown || !hidden,
      ...(color ? { color } : {}),
    };
  });
}

export function visibleResolvedLabels(
  catalogue: LabelCatalogue,
  payloads: readonly LabelLayerPayload[],
): readonly ResolvedLabel[] {
  return resolveLabelLayers(catalogue, payloads).filter(
    (label) => label.visible,
  );
}
