/* eslint-disable @typescript-eslint/naming-convention -- Test fixtures use VS Code setting IDs and user-defined group names. */
import * as assert from "assert";
import * as vscode from "vscode";
import { applyPreset, switchSettings } from "../../switchSettings";
import { createUriHandler, parseSwitchUri } from "../../uriHandler";

const extensionId = "rossidiogo.vscode-settings-switcher";
const uri = (path: string) => vscode.Uri.parse(`${vscode.env.uriScheme}://${extensionId}${path}`);

suite("URI parsing", () => {
    test("decodes spaces and Unicode once, preserving literal percent sequences", () => {
        assert.deepStrictEqual(parseSwitchUri(uri("/switch/Display%20%E6%A1%8C/home%2520%25"), extensionId), {
            group: "Display 桌", definition: "home%20%",
        });
    });
    test("rejects invalid routes, slash names and unsupported URI components", () => {
        for (const path of ["/switch", "/switch/Display", "/switch//home", "/switch/Display/", "/switch/Display/home/", "/other/Display/home", "/switch/Display/a%2Fb", "/switch/Display/home?q=1", "/switch/Display/home#x"]) {
            assert.throws(() => parseSwitchUri(uri(path), extensionId), Error, path);
        }
        assert.throws(() => parseSwitchUri(vscode.Uri.parse("https://example.com/switch/Display/home"), extensionId));
        assert.throws(() => parseSwitchUri(uri("/switch/Display/home"), "other.extension"));
    });
});

suite("Preset application", () => {
    let lists: Record<string, any>;
    let values: Map<string, any>;
    let writes: Array<{ key: string; value: any; target: vscode.ConfigurationTarget }>;
    let events: string[];
    let errors: string[];
    let picked: number;
    let workspaceGroup: boolean;
    let failure: string | undefined;
    let pause: (() => Promise<void>) | undefined;
    let context: vscode.ExtensionContext;
    let restore: Array<() => void>;
    let selections: string[];

    function stub(object: object, key: string, value: unknown) {
        const descriptor = Object.getOwnPropertyDescriptor(object, key)!;
        Object.defineProperty(object, key, { ...descriptor, value });
        restore.push(() => Object.defineProperty(object, key, descriptor));
    }

    setup(() => {
        lists = { Display: { _scope: "user", home: { "editor.fontSize": 16, "window.zoomLevel": 0.5 }, office: { "editor.fontSize": 18, "window.zoomLevel": 1 } } };
        values = new Map(); writes = []; events = []; errors = []; picked = 0;
        workspaceGroup = false; failure = undefined; pause = undefined; restore = []; selections = [];
        const store = (name: string) => {
            const data = new Map<string, unknown>();
            return {
                get: (key: string) => data.get(key),
                update: async (key: string, value: unknown) => { events.push(`${name}:${value}`); data.set(key, value); },
            };
        };
        context = { extension: { id: extensionId }, globalState: store("global"), workspaceState: store("workspace") } as unknown as vscode.ExtensionContext;
        stub(vscode.workspace, "getConfiguration", () => ({
            get: (key: string) => key === "settingsSwitcher.lists" ? lists : undefined,
            inspect: (key: string) => ({
                globalValue: values.get(`1:${key}`),
                workspaceValue: key.startsWith("settingsSwitcher.lists.") && workspaceGroup ? lists.Display : values.get(`2:${key}`),
            }),
            update: async (key: string, value: any, target: vscode.ConfigurationTarget) => {
                events.push(`start:${key}`);
                if (pause) await pause();
                if (key === failure) throw new Error("write failed");
                writes.push({ key, value, target }); values.set(`${target}:${key}`, value);
                events.push(`end:${key}`);
            },
        }));
        stub(vscode.window, "showQuickPick", async (items: Array<string | vscode.QuickPickItem>) => {
            picked++;
            const label = selections.shift();
            return items.find(item => (typeof item === "string" ? item : item.label) === label);
        });
        stub(vscode.window, "showErrorMessage", async (message: string) => { errors.push(message); });
        stub(vscode.window, "showInformationMessage", async () => { events.push("success"); });
    });
    teardown(() => restore.reverse().forEach(fn => fn()));

    test("command and URI apply the same user preset", async () => {
        await switchSettings(context, { group: "Display", definition: "home" });
        const commandWrites = [...writes]; writes = [];
        await createUriHandler(context).handleUri(uri("/switch/Display/home"));
        assert.deepStrictEqual(writes, commandWrites);
        assert.ok(writes.every(write => write.target === vscode.ConfigurationTarget.Global));
        assert.strictEqual(picked, 0);
        assert.deepStrictEqual(events.slice(-6), ["start:editor.fontSize", "end:editor.fontSize", "start:window.zoomLevel", "end:window.zoomLevel", "global:home", "success"]);
    });
    test("invalid requests never pick, write, or remember a selection", async () => {
        const handler = createUriHandler(context);
        for (const path of ["/wrong", "/switch/display/home", "/switch/Display/missing", "/switch/Display/_scope", "/switch/toString/home"]) await handler.handleUri(uri(path));
        lists.Display._scope = "select";
        await handler.handleUri(uri("/switch/Display/home"));
        assert.strictEqual(errors.length, 6);
        assert.strictEqual(picked, 0); assert.deepStrictEqual(writes, []); assert.deepStrictEqual(events, []);
    });
    test("merges objects, replaces arrays and honors forceOverwrite", async () => {
        lists.Display.home = { description: "unused", "workbench.colorCustomizations": { b: "blue" }, "editor.rulers": [80] };
        values.set("1:workbench.colorCustomizations", { a: "red" });
        await applyPreset(context, "Display", "home");
        assert.deepStrictEqual(writes.map(write => write.value), [{ a: "red", b: "blue" }, [80]]);
        lists.Display._forceOverwrite = true;
        await applyPreset(context, "Display", "home");
        assert.deepStrictEqual(writes[2].value, { b: "blue" });
    });
    test("preserves workspace defaults, explicit scope aliases and state location", async () => {
        workspaceGroup = true;
        for (const scope of [undefined, "local", "workspace", "user", "global"]) {
            lists.Display._scope = scope;
            await applyPreset(context, "Display", "home");
            assert.strictEqual(writes[writes.length - 1].target, scope === "user" || scope === "global" ? 1 : 2);
        }
        assert.strictEqual(events.filter(event => event === "workspace:home").length, 5);
    });
    test("existing pickers, scope selection and cancellation still work", async () => {
        lists.Display._scope = "select";
        selections = ["Display", "home", "global"];
        await switchSettings(context, undefined);
        assert.strictEqual(picked, 3); assert.strictEqual(writes.length, 2);
        writes = []; selections = [];
        await switchSettings(context, { group: "Display", definition: "home" });
        assert.deepStrictEqual(writes, []);
    });
    test("cycles, wraps, and gives an explicit definition precedence", async () => {
        for (const expected of ["home", "office", "home"]) {
            await switchSettings(context, { group: "Display", cycler: true });
            assert.strictEqual(context.globalState.get("Display"), expected);
        }
        lists.Display._cycler = true;
        await switchSettings(context, { group: "Display", definition: "office", cycler: true });
        assert.strictEqual(context.globalState.get("Display"), "office");
        assert.strictEqual(picked, 0);
    });
    test("failed writes report failure and never claim success or update state", async () => {
        failure = "window.zoomLevel";
        await createUriHandler(context).handleUri(uri("/switch/Display/home"));
        assert.strictEqual(writes.length, 1);
        assert.strictEqual(context.globalState.get("Display"), undefined);
        assert.strictEqual(events.includes("success"), false);
        assert.match(errors[0], /write failed/);
        await switchSettings(context, { group: "Display", definition: "home" });
        assert.strictEqual(errors.length, 2);
    });
    test("URI requests wait for prior writes and the queue recovers from errors", async () => {
        let release!: () => void;
        const blocked = new Promise<void>(resolve => { release = resolve; });
        pause = () => blocked;
        const handler = createUriHandler(context);
        const first = handler.handleUri(uri("/switch/Display/home"));
        const second = handler.handleUri(uri("/switch/Display/office"));
        await Promise.resolve(); await Promise.resolve();
        assert.deepStrictEqual(events, ["start:editor.fontSize"]);
        release(); await first; await second;
        assert.deepStrictEqual(writes.map(write => write.value), [16, 0.5, 18, 1]);
        await handler.handleUri(uri("/invalid"));
        await handler.handleUri(uri("/switch/Display/home"));
        assert.strictEqual(context.globalState.get("Display"), "home");
    });
});

suite("VS Code configuration integration", () => {
    test("registered command updates user settings without workspace settings", async () => {
        const config = vscode.workspace.getConfiguration();
        const keys = ["settingsSwitcher.lists", "editor.fontSize", "window.zoomLevel"];
        const originals = keys.map(key => config.inspect(key)?.globalValue);
        try {
            await config.update("settingsSwitcher.lists", { Display: { _scope: "user", home: { "editor.fontSize": 16, "window.zoomLevel": 0.5 } } }, vscode.ConfigurationTarget.Global);
            await vscode.extensions.getExtension(extensionId)!.activate();
            await vscode.commands.executeCommand("vscode-settings-switcher.switchSettings", { group: "Display", definition: "home" });
            assert.strictEqual(vscode.workspace.getConfiguration().inspect("editor.fontSize")?.globalValue, 16);
            assert.strictEqual(vscode.workspace.getConfiguration().inspect("window.zoomLevel")?.globalValue, 0.5);
            assert.strictEqual(vscode.workspace.getConfiguration().inspect("editor.fontSize")?.workspaceValue, undefined);
        } finally {
            for (let i = 0; i < keys.length; i++) await config.update(keys[i], originals[i], vscode.ConfigurationTarget.Global);
        }
    });
});
