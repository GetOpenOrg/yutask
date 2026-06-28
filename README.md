# YuTask

A cross-platform desktop task manager built with Tauri v2, Rust, SQLite, and React 19.

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey)

## Features

**Task Management**
- Create, read, update, and delete tasks with title, description, priority, status, due date, and tags
- Status: To Do / In Progress / Done
- Priority: Low / Medium / High / Urgent
- Multi-select tags with tag-based filtering
- Task archiving and bulk operations (bulk status change, bulk archive/delete)
- Task detail sidebar with inline editing

**Search & Filter**
- Full-text search across title, description, and tags
- Multi-dimensional filtering by status, priority, and tags
- Multi-column sorting with toggle between ascending and descending order
- Configurable pagination

**Notifications & System Integration**
- Due date overdue highlighting
- System notifications for due dates
- System tray with task count badge, quick-create, and show/hide window toggle
- macOS native menu bar
- Launch at login (auto-start)
- Restore window state on startup

**Preferences**
- Light / dark theme and follow-system mode
- English and Chinese (Simplified) interface
- Preferences window (theme, language, notifications, auto-start, close behavior)
- About window

## Tech Stack

- [Tauri v2](https://tauri.app) — cross-platform desktop shell
- Rust + [sqlx](https://github.com/launchbadge/sqlx) — backend logic and SQLite persistence
- React 19 + TypeScript — UI
- Vite + Tailwind CSS v4 — build tooling and styling
- tauri-plugin-store — settings persistence
- tauri-plugin-notification — system notifications
- tauri-plugin-autostart — launch at login
- tauri-plugin-updater — auto-update

## Installation

Download the latest release from [GitHub Releases](https://github.com/GetOpenOrg/yutask/releases).

## Build from Source

**Prerequisites:** Rust stable, Node.js 20+, pnpm

```bash
git clone https://github.com/GetOpenOrg/yutask.git
cd yutask
pnpm install
pnpm tauri dev     # development mode
pnpm tauri build   # build release package
```

## Contributing

Contributions are welcome. Please open an issue to discuss what you would like to change before submitting a pull request.

## License

[MIT](./LICENSE) © [GetOpen](https://getopen.org)

---

## 中文说明

YuTask 是一个基于 Tauri v2、Rust、SQLite 和 React 19 构建的跨平台桌面任务管理器。

### 功能特性

**任务管理**
- 任务 CRUD，支持标题、描述、优先级、状态、截止日期和标签
- 状态：待办 / 进行中 / 已完成
- 优先级：低 / 中 / 高 / 紧急
- 标签多选与标签筛选
- 任务归档与批量操作（批量改状态、批量归档/删除）
- 任务详情侧边栏，支持内联编辑

**搜索与筛选**
- 全文搜索（支持标题、描述、标签）
- 多维度筛选（状态、优先级、标签）
- 多列排序，可切换升降序
- 可配置分页条数

**通知与系统集成**
- 截止日期逾期高亮
- 截止日期系统通知
- 系统托盘（任务数量角标、快速新建、显示/隐藏主窗口）
- macOS 原生菜单栏
- 开机自启动
- 启动时恢复窗口状态

**偏好设置**
- 明暗主题及跟随系统
- 中英双语界面
- 偏好设置窗口（主题/语言/通知/自启动/关闭行为）
- 关于窗口

### 技术栈

- Tauri v2 — 跨平台桌面运行时
- Rust + sqlx — 后端逻辑与 SQLite 持久化
- React 19 + TypeScript — 前端界面
- Vite + Tailwind CSS v4 — 构建工具与样式
- tauri-plugin-store — 配置持久化
- tauri-plugin-notification — 系统通知
- tauri-plugin-autostart — 开机自启动
- tauri-plugin-updater — 自动更新

### 安装

从 [GitHub Releases](https://github.com/GetOpenOrg/yutask/releases) 下载最新版本。

### 从源码构建

**前提条件**：Rust stable、Node.js 20+、pnpm

```bash
git clone https://github.com/GetOpenOrg/yutask.git
cd yutask
pnpm install
pnpm tauri dev     # 开发模式
pnpm tauri build   # 构建发布包
```

### 贡献

欢迎提交 Issue 和 Pull Request。建议在提交 PR 前先开 Issue 讨论你的想法。

### 许可证

[MIT](./LICENSE) © [GetOpen](https://getopen.org)
