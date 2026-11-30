import type { ModelConfig } from "../store";
import type { Mask } from "../store/mask";

export type BuiltinMask = Omit<Mask, "modelConfig"> & {
  modelConfig: Partial<ModelConfig>;
};
