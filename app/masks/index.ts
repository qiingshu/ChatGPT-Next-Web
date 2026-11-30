import { useSyncExternalStore } from "react";
import type { Mask } from "../store/mask";
import type { BuiltinMask } from "./typing";

export type { BuiltinMask } from "./typing";

const emptyMasks: BuiltinMask[] = [];
let builtinMasks = emptyMasks;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useBuiltinMasks() {
  return useSyncExternalStore(subscribe, () => builtinMasks, () => emptyMasks);
}

export const BUILTIN_MASK_STORE = {
  get(id?: string) {
    return builtinMasks.find((mask) => mask.id === id) as Mask | undefined;
  },
};

if (typeof window !== "undefined") {
  fetch("/masks.json", { cache: "no-cache" })
    .then((response) => response.json())
    .then(({ cn = [], tw = [], en = [] }) => {
      // Old cached catalogs had positional numeric IDs. Do not reuse them.
      builtinMasks = [...cn, ...tw, ...en].filter((mask) => typeof mask.id === "string");
      listeners.forEach((listener) => listener());
    })
    .catch((error) => {
      console.error("[Fetch] failed to fetch masks", error);
    });
}
