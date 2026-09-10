import parser from "@typescript-eslint/parser";
import plugin from "@typescript-eslint/eslint-plugin";

export default [
    { ignores: ["out/**", "dist/**", "**/*.d.ts"] },
    {
        files: ["src/**/*.ts"],
        languageOptions: {
            parser,
            parserOptions: { project: "./tsconfig.json", tsconfigRootDir: import.meta.dirname },
        },
        plugins: { "@typescript-eslint": plugin },
        rules: {
            "@typescript-eslint/naming-convention": "warn",
            "eqeqeq": "warn",
            "@typescript-eslint/only-throw-error": "warn",
            "semi": "warn",
        },
    },
];
