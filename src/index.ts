import { commands, ExtensionContext, window, StatusBarAlignment, StatusBarItem, workspace, ConfigurationChangeEvent } from "vscode";
import { switchSettings, updateStatusBar, createStatusBarItem, disposeStatusBar } from "./switchSettings";
import { CommandArgs } from "./types";

// this method is called when your extension is activated
// your extension is activated the very first time the command is executed
export const activate = async function activate(context: ExtensionContext) {
    // Register the command
    context.subscriptions.push(
        commands.registerCommand("vscode-settings-switcher.switchSettings", (args: CommandArgs) => switchSettings(context, args)),
    );

    // Create the status bar item
    const statusBarItem = createStatusBarItem();
    context.subscriptions.push(statusBarItem);

    // Initial status bar update
    updateStatusBar(context);

    // Listen for configuration changes to update status bar
    context.subscriptions.push(
        workspace.onDidChangeConfiguration((e: ConfigurationChangeEvent) => {
            if (e.affectsConfiguration("settingsSwitcher.lists")) {
                updateStatusBar(context);
            }
        })
    );
};

// this method is called when your extension is deactivated
export function deactivate() {
    disposeStatusBar();
}
