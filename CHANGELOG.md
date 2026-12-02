# Changelog

All notable changes to Herdr Discord presence are documented here.

The format is based on [Keep a Changelog 2.0.0](https://keepachangelog.com/en/2.0.0/). This project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-02

### Added

- Open Discord presence settings from Herdr App's command palette (0.1.18 or later).
- Recognize Goose, oh-my-pi, PiG, and dsh-tui harnesses by name.

### Changed

- Installation and upgrade instructions now use the settings dialog to create and collapse the RPC host pane automatically.

### Fixed

- Count live top-level agents through terminal ancestry, and recognize focused sub-agents without their own panes.
- Prevent mod validation from starting the Discord helper or writing presence state.
- Limit Git branch lookups to two seconds and discard results when focus changes during lookup.
- Improve host pane recovery, resize only the intended RPC host, distinguish closed hosts from live heartbeats, and keep settings usable if restoring focus fails.
- Retry failed bridge status writes instead of treating them as successful.
- Reject incomplete Windows mod packages before copying any files.

### Security

- Clear presence when its snapshot no longer matches the current configuration, including after Discord reconnects.
- Hide private workspace and branch information when any credible terminal owner or ancestor is private, and omit branches when borrowed-terminal ownership or directory information is uncertain.

Upgrade the host mod and Discord helper together using the [upgrade instructions](README.md#upgrade-an-existing-installation).

## [1.0.0] - 2026-11-13

### Added

- Discord Rich Presence for Herdr on Windows, displaying the current workspace, Git branch, agent harnesses, active and total agent counts, and elapsed sharing time.
- A shared Herdr Discord application with configurable application ID and presence artwork.
- Native settings with a draft preview, sharing controls, private workspace patterns, and customizable Details and State templates.
- An optional Ctrl+Alt+D keyboard shortcut to open settings.
- A Windows installer that preserves existing configuration without adding startup tasks or requiring npm dependencies.
- Controls to create, locate, and collapse the RPC host pane to zero width.
- Configurable rotation of State templates and singular/plural forms for agent counts.

### Changed

- **Breaking:** Legacy layout-owned RPC hosts without explicit host properties are inactive. Create a tab pane with `props.presenceHost=true` and show its tab once after each Herdr launch. Presence then continues across tab and layout changes. See the [upgrade instructions](https://github.com/Dolliwyx/herdr-app-rpc/blob/v1.0.0/README.md#upgrade-an-existing-installation).

### Fixed

- Prevent presence runtime files from triggering repeated mod reloads by storing them outside the mods directory.
- Preserve elapsed sharing time when activity text changes.
- Publish activity changes once per second to keep Discord presence responsive.

[Unreleased]: https://github.com/Dolliwyx/herdr-app-rpc/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/Dolliwyx/herdr-app-rpc/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Dolliwyx/herdr-app-rpc/tree/v1.0.0
