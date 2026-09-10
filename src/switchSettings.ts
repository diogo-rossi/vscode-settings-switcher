// The module 'vscode' contains the VS Code extensibility API
// Import only some of the modules from vscode
import { ConfigurationTarget, ExtensionContext, QuickPickItem, window, workspace } from "vscode";
import { CommandArgs, RichQuickPickItem, Setting, ToggleConfig } from "./types";

const CONFIG_SECTION = "settingsSwitcher.lists";
const JSON_INFO = "settingsSwitcher.showFileInfo";
const SCOPE_INFO = "settingsSwitcher.showScopeInfo";
const CYCLER_INFO = "settingsSwitcher.showCyclerInfo";

export async function switchSettings(context: ExtensionContext, args: CommandArgs | undefined) {
    try {
        await selectSettings(context, args);
    } catch (error) {
        reportSwitchError(error);
    }
}

export function reportSwitchError(error: unknown) {
    void window.showErrorMessage(`Settings Switcher: ${error instanceof Error ? error.message : String(error)}`);
}

async function selectSettings(context: ExtensionContext, args: CommandArgs | undefined) {
    const config = workspace.getConfiguration();
    const toggleConfig = config.get(CONFIG_SECTION) as ToggleConfig | undefined;

    if (!toggleConfig) {
        window.showErrorMessage("No Toggle configuration found.");
        return;
    }

    if (args === undefined) args = {};

    var group = args.group;

    if (!group) {
        const majorItems = getMajorQuickPickItems(context, toggleConfig);
        const majorSelection = await window.showQuickPick(majorItems);
        if (!majorSelection) return;
        group = majorSelection.label;
    }

    if (!Object.prototype.hasOwnProperty.call(toggleConfig, group)) {
        window.showErrorMessage(`Group of settings "${group}" does not exist in setting "settingsSwitcher.lists" !`);
        return;
    }

    const isCycler = toggleConfig[group]["_cycler"] as unknown as boolean;
    const items = getQuickPickItems(toggleConfig[group]);

    var definition = args.definition;
    var selection = getItemFromLabel(items, definition);
    if (!selection) {
        if (args.cycler || isCycler) {
            selection = getNextItem(context, group, items);
        } else {
            selection = await window.showQuickPick(items);
        }
    }
    if (!selection) return;

    await applyPreset(context, group, selection.name, true);
}

/** Apply a named definition without falling back to interactive selection. */
export async function applyPreset(
    context: ExtensionContext,
    group: string,
    definition: string,
    interactive = false
) {
    const config = workspace.getConfiguration();
    const toggleConfig = config.get<ToggleConfig>(CONFIG_SECTION);
    if (!toggleConfig || !Object.prototype.hasOwnProperty.call(toggleConfig, group)) {
        throw new Error(`Group of settings "${group}" does not exist in "${CONFIG_SECTION}".`);
    }
    const setting = toggleConfig[group];
    if (!setting || typeof setting !== "object" || Array.isArray(setting)) {
        throw new Error(`Invalid group "${group}".`);
    }
    if (["_scope", "_cycler", "_forceOverwrite"].includes(definition) ||
        !Object.prototype.hasOwnProperty.call(setting, definition)) {
        throw new Error(`Definition "${definition}" does not exist in group "${group}".`);
    }
    const settings = setting[definition];
    if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
        throw new Error(`Invalid definition "${definition}" in group "${group}".`);
    }
    let scope = setting["_scope"] as unknown as string;
    if (scope === "select") {
        if (!interactive) throw new Error('URI switching does not support _scope: "select". Set the group scope explicitly.');
        const chosenScope = await window.showQuickPick(["global", "local"]);
        if (!chosenScope) return;
        scope = chosenScope;
    }
    const configTarget = getConfigTargetForSection(`${CONFIG_SECTION}.${group}`) ?? ConfigurationTarget.Global;
    // Remember selections where the group is defined, preserving existing cycling behavior.
    const store = configTarget === ConfigurationTarget.Workspace ? context.workspaceState : context.globalState;
    let scopeTarget = configTarget;
    if (scope === "global" || scope === "user") scopeTarget = ConfigurationTarget.Global;
    if (scope === "local" || scope === "workspace") scopeTarget = ConfigurationTarget.Workspace;
    const forceOverwrite = setting["_forceOverwrite"] as unknown as boolean;

    for (const key in settings) {
        if (key === "description") continue;

        const val = settings[key];
        const currentConfig = configValueForTarget(key, scopeTarget);
        let newConfig;

        // Merge objects, overwrite other types
        if (val && typeof val === "object" && !Array.isArray(val)) {
            if (!currentConfig || typeof currentConfig === "object") {
                if (currentConfig === undefined) {
                    newConfig = { ...val };
                } else {
                    const newVal = unProxify(val);
                    if (forceOverwrite) {
                        newConfig = { ...newVal };
                    } else {
                        newConfig = { ...currentConfig, ...newVal };
                    }
                }
            } else {
                throw new Error(`Setting "${key}" has a different type than the existing value.`);
            }
        } else {
            newConfig = val;
        }
        await config.update(key, newConfig, scopeTarget);
    }

    await store.update(group, definition);
    void window.showInformationMessage("Updated selected settings");
}

function configValueForTarget(configSection: string, target: ConfigurationTarget) {
    const data = workspace.getConfiguration().inspect(configSection);
    if (!data) return;

    return target === ConfigurationTarget.Global
        ? data.globalValue
        : target === ConfigurationTarget.Workspace
        ? data.workspaceValue
        : data.workspaceFolderValue;
}

function getConfigTargetForSection(configSection: string) {
    const data = workspace.getConfiguration().inspect(configSection);
    if (!data) return;

    return data.workspaceValue !== undefined ? ConfigurationTarget.Workspace : ConfigurationTarget.Global;
}

function getQuickPickItems(setting: Setting) {
    const items: RichQuickPickItem[] = [];

    for (const name in setting) {
        if (name === "_scope") continue;
        if (name === "_cycler") continue;
        if (name === "_forceOverwrite") continue;
        const description = setting[name].description || "";

        items.push({
            label: name,
            description,
            name,
        });
    }

    return items;
}

function getMajorQuickPickItems(context: ExtensionContext, toggleConfig: ToggleConfig) {
    const items: QuickPickItem[] = [];
    const config = workspace.getConfiguration();
    const jsonInfo = config.get(JSON_INFO);
    const scopeInfo = config.get(SCOPE_INFO);
    const cyclerInfo = config.get(CYCLER_INFO);

    for (const name in toggleConfig) {
        const infos: string[] = [];
        const configTarget = getConfigTargetForSection(`${CONFIG_SECTION}.${name}`) as ConfigurationTarget;
        const isInWorkspace = configTarget === ConfigurationTarget.Workspace;

        const store = isInWorkspace ? context.workspaceState : context.globalState;

        const currentState: string = store.get(name) || "";
        if (jsonInfo) {
            infos.push(isInWorkspace ? "file = workspace" : "file = user");
        }
        if (scopeInfo && toggleConfig[name]["_scope"]) {
            infos.push(
                String(toggleConfig[name]["_scope"]) === "workspace" || String(toggleConfig[name]["_scope"]) === "local"
                    ? "scope = local"
                    : String(toggleConfig[name]["_scope"]) === "select"
                    ? "scope = select"
                    : "scope = global"
            );
        }
        if (cyclerInfo && toggleConfig[name]["_cycler"]) {
            infos.push("cycler");
        }

        infos.unshift(currentState);

        const description = infos.join(" | ");

        items.push({
            label: name,
            description,
        });
    }

    return items;
}

function getItemFromLabel(items: RichQuickPickItem[], label: string | undefined) {
    for (const item in items) {
        if (items[item].name === label) return items[item];
    }
}

function getNextItem(context: ExtensionContext, name: string, items: RichQuickPickItem[]) {
    const configTarget = getConfigTargetForSection(`${CONFIG_SECTION}.${name}`) as ConfigurationTarget;
    const store = configTarget === ConfigurationTarget.Workspace ? context.workspaceState : context.globalState;
    const currentState: string = store.get(name) || "";

    for (const item in items) {
        if (items[item].name === currentState && parseInt(item) < items.length - 1) return items[parseInt(item) + 1];
    }
    return items[0];
}

/**
 * Deep clone an object with ES6 Proxy objects
 * @param val The object to un-proxy
 * @returns The object recursively cloned
 * @see https://stackoverflow.com/a/69827802/9761768
 */
function unProxify(val: Object): Object {
    if (val instanceof Array) return val.map(unProxify);
    if (val instanceof Object)
        return Object.fromEntries(Object.entries(Object.assign({}, val)).map(([k, v]) => [k, unProxify(v)]));
    return val;
}

// this method is called when your extension is deactivated
export function deactivate() {}
