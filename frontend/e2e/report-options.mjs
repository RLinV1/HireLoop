import { existsSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const NOT_ON_THE_SITE =
  /^src\/app\/(company|onboarding\/company|design-kit|dev|\(landing\)\/pricing|\(seeker\)\/inbox)\//;

const SWITCHED_OFF =
  /^src\/(components\/scout\/|components\/shadcn\/chart\.tsx|app\/\(landing\)\/features\/visuals\/scout|app\/\(seeker\)\/(experiences\/intake|resumes\/\[resumeId\]\/assistant|applications\/\[jobId\]\/emails-tab)\.tsx)/;

export const inSrc = (file) => {
  const clean = decodeURIComponent(file).replaceAll("\\", "/");
  const at = clean.lastIndexOf("src/");
  return at === -1 ? clean : clean.slice(at);
};

export const REPORT = {
  name: "HireLoop website",
  outputDir: path.join(ROOT, "coverage", "report"),
  logging: "error",
  reports: [["json-summary"], ["json"]],
  entryFilter: (entry) => /\/_next\/static\/|\/\.next\/server\/|(^|\/)src\//.test(entry.url),
  sourcePath: inSrc,
  sourceFilter: (file) =>
    /^src\/.+\.tsx?$/.test(file) &&
    existsSync(path.join(ROOT, file)) &&
    !/\.(test|d)\.tsx?$/.test(file) &&
    !NOT_ON_THE_SITE.test(file) &&
    !SWITCHED_OFF.test(file),
  all: {
    dir: [path.join(ROOT, "src")],
    filter: (file) => /\.tsx?$/.test(file),
    transformer: async (entry) => {
      const { default: ts } = await import("typescript");
      const made = ts.transpileModule(entry.source, {
        fileName: entry.url,
        compilerOptions: { target: "esnext", module: "esnext", jsx: "react-jsx", sourceMap: true },
      });
      entry.sourceMap = {
        ...JSON.parse(made.sourceMapText),
        sourceRoot: "",
        sources: [entry.url],
        sourcesContent: [entry.source],
      };
      entry.source = made.outputText;
    },
  },
};

export const strip = (source) => stripTypeScriptTypes(source);
export { ROOT };
