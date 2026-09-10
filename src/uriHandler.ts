import { env, ExtensionContext, Uri, UriHandler } from "vscode";
import { applyPreset, reportSwitchError } from "./switchSettings";

export function parseSwitchUri(uri: Uri, extensionId: string): { group: string; definition: string } {
    // Uri.path is already decoded by VS Code. Decoding again would corrupt literal % sequences.
    const match = /^\/switch\/([^/]+)\/([^/]+)$/.exec(uri.path);
    if (uri.scheme !== env.uriScheme || uri.authority !== extensionId || !match || uri.query || uri.fragment) {
        throw new Error("Expected a URI with path /switch/<group>/<definition> and no query or fragment.");
    }
    return { group: match[1], definition: match[2] };
}

export function createUriHandler(context: ExtensionContext): UriHandler {
    let pending = Promise.resolve();
    return {
        handleUri(uri: Uri): Promise<void> {
            pending = pending.then(async () => {
                const { group, definition } = parseSwitchUri(uri, context.extension.id);
                await applyPreset(context, group, definition);
            }).catch(reportSwitchError);
            return pending;
        },
    };
}
