import { commands, ExtensionContext, window } from "vscode";
import { createUriHandler } from "./uriHandler";
import { switchSettings } from "./switchSettings";

// this method is called when your extension is activated
// Commands and external URIs can activate the extension.
export const activate = async function activate(context: ExtensionContext) {
    context.subscriptions.push(
        window.registerUriHandler(createUriHandler(context)),
        commands.registerCommand("vscode-settings-switcher.switchSettings", (args) => switchSettings(context, args)),
    );
};
