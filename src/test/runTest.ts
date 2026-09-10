import * as path from "path";
import * as os from "os";
import { mkdtemp, mkdir, rm } from "fs/promises";

import { runTests } from "@vscode/test-electron";

async function main() {
    const testRoot = await mkdtemp(path.join(os.tmpdir(), "ss-test-"));
    try {
        // The folder containing the Extension Manifest package.json
        // Passed to `--extensionDevelopmentPath`
        const extensionDevelopmentPath = path.resolve(__dirname, "../../");

        // The path to test runner
        // Passed to --extensionTestsPath
        const extensionTestsPath = path.resolve(__dirname, "./suite/index");

        // Download VS Code, unzip it and run the integration test
        const workspacePath = path.join(testRoot, "workspace");
        await mkdir(workspacePath);
        await runTests({
            extensionDevelopmentPath,
            extensionTestsPath,
            launchArgs: [workspacePath, "--user-data-dir", path.join(testRoot, "u"),
                "--extensions-dir", path.join(testRoot, "extensions"), "--disable-extensions", "--skip-welcome", "--skip-release-notes", "--disable-workspace-trust"],
        });
    } catch (err) {
        console.error("Failed to run tests", err);
        process.exitCode = 1;
    } finally {
        await rm(testRoot, { recursive: true, force: true });
    }
}

main();
