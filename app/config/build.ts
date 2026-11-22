import { DEFAULT_INPUT_TEMPLATE } from "../constant";

export const getBuildConfig = () => {
  if (typeof process === "undefined") {
    throw Error(
      "[Server Config] you are importing a nodejs-only module outside of nodejs",
    );
  }

  const buildMode = process.env.BUILD_MODE ?? "standalone";
  const isApp = !!process.env.BUILD_APP;
  const upstreamBaseVersion = "v2.16.0";
  const commitDate = (() => {
    try {
      const childProcess = require("child_process");
      return childProcess
        .execSync('git log -1 --format="%at000" --date=unix')
        .toString()
        .trim();
    } catch {
      console.error("[Build Config] No git or not from git repo.");
      return "unknown";
    }
  })();

  return {
    version: upstreamBaseVersion,
    upstreamBaseVersion,
    commitDate,
    buildMode,
    isApp,
    template: process.env.DEFAULT_INPUT_TEMPLATE ?? DEFAULT_INPUT_TEMPLATE,
  };
};

export type BuildConfig = ReturnType<typeof getBuildConfig>;
