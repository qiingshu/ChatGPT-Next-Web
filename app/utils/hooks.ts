import { useMemo } from "react";
import { useAccessStore, useAppConfig } from "../store";
import { DEFAULT_MODELS } from "../constant";
import { collectModelsWithDefaultModel } from "./model";
import { getProviderPreset } from "./provider-presets";

function isCuratedModel(model: (typeof DEFAULT_MODELS)[number]) {
  const models: readonly string[] =
    getProviderPreset(model.provider.providerName)?.models ?? [];
  return models.includes(model.name);
}

const curatedModels = DEFAULT_MODELS.filter(isCuratedModel);

export function useAllModels() {
  const accessStore = useAccessStore();
  const configStore = useAppConfig();
  const models = useMemo(() => {
    return collectModelsWithDefaultModel(
      curatedModels.map((model) =>
        configStore.models.find((saved) =>
          saved.name === model.name && saved.provider?.providerName === model.provider.providerName,
        ) ?? model,
      ),
      [configStore.customModels, accessStore.customModels].join(","),
      accessStore.defaultModel,
    ).filter((model) => getProviderPreset(model.provider?.providerName ?? ""));
  }, [
    accessStore.customModels,
    accessStore.defaultModel,
    configStore.customModels,
    configStore.models,
  ]);

  return models;
}
