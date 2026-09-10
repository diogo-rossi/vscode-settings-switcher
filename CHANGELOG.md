# Change Log

All notable changes to the "vscode-settings-switcher" extension will be
documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how
to structure this file.

## [Unreleased]

-   Switch presets from the command line using a VS Code URI. This makes it easy
    to apply display presets from shell scripts or terminal shortcuts, reusing
    the existing preset logic and scope rules. For example, switch to `home`
    in the `Display` group on macOS:

    ```sh
    open "vscode://rossidiogo.vscode-settings-switcher/switch/Display/home"
    ```

    Or switch to `office` from PowerShell:

    ```powershell
    Start-Process "vscode://rossidiogo.vscode-settings-switcher/switch/Display/office"
    ```

    The [README](README.md#switch-from-a-shell-with-a-uri) includes preset
    configuration and shell functions for shorter calls such as
    `vscode-settings-switcher home` and `Set-VSCodeDisplay office`.
    URI requests are queued and reject invalid presets or `_scope: "select"`
    without opening a picker.
-   Wait for settings writes to complete before remembering the selected preset
    and reporting success. Report write failures and cancel switching when the
    scope picker is dismissed.
-   Document macOS/zsh and PowerShell usage, display presets, and window/profile
    routing limitations.
-   Add tests for URI parsing, preset application, command compatibility, and
    failures, with isolated VS Code test settings.

## [0.12.0] - 2025-06-06

-   ✨ feat: add `"_forceOverwrite"` property option to decide whether to
    overwrite (`true`) or merge (`false`, by default) settings that are objects.

## [0.11.0] - 2024-11-20

-   ✨ feat: add `"select"` as possible value for `"_scope"`.

## [0.10.2] - 2024-11-17

-   🚀 release: update change log

## [0.10.1] - 2024-11-17

-   🐞 fix: problem with nested proxy objects

## [0.10.0] - 2023-12-03

-   ✨ feat: adds boolean settings to show information.

## [0.9.0] - 2023-12-03

-   ✨ feat: adds `"_cycler"` property option to define which group has the
    _cycling behavior_ in the `settings.json` file.

## [0.8.1] - 2023-12-02

-   📄 Correct docs in marketplace.

## [0.8.0] - 2023-12-02

-   ✨ feat: add arguments to main command, to provide feature of issue #1
    (Keybindings)

## [0.7.0] - 2023-11-20

-   ✨ feat: add `"local"` and `"user"`as possible values for `"_scope"`.
-   Update documentation

## [0.6.1] - 2023-11-20

-   Update documentation

## [0.6.0] - 2023-11-20

-   ✨ feat: adds `"_scope"` option to define where to apply the settings.

## [0.5.0] - 2023-08-08

-   📄 Correct and update documentation.

## [0.4.4] - 2023-07-30

-   🐞 fix: correct bug when merging objects settings

## [0.4.3] - 2022-09-05

-   Update documentation

## [0.4.2] - 2022-09-04

-   Adds `contributes.configuration`

## [0.4.1] - 2022-09-04

-   Update documentation

## [0.4.0] - 2022-09-04

-   Update documentation

## [0.3.0] - 2022-09-04

-   Correct description definition
-   Correct current state definition
-   Add documentation

## [0.2.0] - 2022-09-04

-   Initial release

## [0.1.0] - 2022-09-02

-   Initial commit, development version
