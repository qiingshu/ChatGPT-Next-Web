import { writeFileSync } from "node:fs";
import prompts from "../../public/prompts.json";
import type { BuiltinMask } from "./typing";

const promptOptimization = {
  cn: ["提示词优化", "把我提供的提示词改得更明确、自然、可直接使用。保留原意，补清任务、限制和输出格式，删除重复和空话。先给改好的提示词，有必要时简短说明关键改动。"],
  tw: ["提示詞優化", "把我提供的提示詞改得更明確、自然、可直接使用。保留原意，說清任務、限制和輸出格式，刪除重複和空話。先給改好的提示詞，有需要時簡短說明關鍵改動。"],
  en: ["Prompt improvement", "Rewrite my prompt so it is clear, natural, and ready to use. Preserve its intent, clarify the task, constraints and output format, and remove repetition. Give the revised prompt first."],
};

const categories = [
  { slug: "translation", avatar: "1f310", promptIndex: 0 },
  { slug: "polish", avatar: "270d-fe0f", promptIndex: 1 },
  { slug: "literature", avatar: "1f4da", promptIndex: 3 },
  { slug: "review", avatar: "1f4bb", promptIndex: 5 },
];

const languages = ["cn", "tw", "en"] as const;
const masks = Object.fromEntries(
  languages.map((lang) => {
    const makeMask = (slug: string, avatar: string, [name, content]: string[]): BuiltinMask => ({
      id: `builtin-${lang}-${slug}`,
      avatar,
      name,
      context: [{ id: slug, role: "system", content, date: "" }],
      modelConfig: {},
      syncGlobalConfig: true,
      lang,
      builtin: true,
      createdAt: 0,
    });
    return [lang, [
      ...categories.map(({ slug, avatar, promptIndex }) => makeMask(slug, avatar, prompts[lang][promptIndex])),
      makeMask("prompt-improvement", "1f4dd", promptOptimization[lang]),
    ]];
  }),
);

writeFileSync("public/masks.json", JSON.stringify(masks, null, 2));
