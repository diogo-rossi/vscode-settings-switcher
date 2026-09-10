import { QuickPickItem } from "vscode";

export type Config = {
    description: string;
    [setting: string]: any;
};

export type Setting = {
    [scenario: string]: Config;
};

export type ToggleConfig = {
    [name: string]: Setting;
};

export type RichQuickPickItem = QuickPickItem & {
    name: string;
};

export type CommandArgs = {
    group?: string;
    cycler?: boolean;
    definition?: string;
};
