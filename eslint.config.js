import js from "@eslint/js";
import tseslint from "typescript-eslint";

const ban = (group, message) => ({
  "no-restricted-imports": ["error", { patterns: [{ group, message }] }],
});

export default tseslint.config(
  { ignores: [".agents/**", "dist/**", "node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ["src/**/*.ts"], rules: {
      "no-restricted-globals":
        ["error", "setTimeout",
          "setInterval"] } },
  { files: ["src/model/**/*.ts"], rules: {
      ...ban(["**/view/**", "**/controller/**"], "Model stays independent."),
      "no-restricted-globals": ["error", "window", "document", "setTimeout", "setInterval"] } },
  { files: ["src/view/**/*.ts"],
    rules: ban(["**/model/**", "**/controller/**"], "View stays passive.") },
  { files: ["src/controller/**/*.ts"],
    rules: ban(["**/view/**"], "Controller does not import View.") },
    { files: ["scripts/**/*.mjs"],
      languageOptions: { globals: {
        Buffer: "readonly",
        console: "readonly",
        fetch: "readonly",
        process: "readonly",
      } } },
);
