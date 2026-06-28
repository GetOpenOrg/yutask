# 项目任务追踪 — YuTask

> 所有条目均同步写入应用数据库（`tasks.db`），可在 App 内直接查看和管理。
> 本文档作为离线可读的快照，状态与数据库保持一致。

---

## 图例

| 标记 | 含义 |
|------|------|
| ✅ | 已完成 |
| 🔄 | 进行中 |
| 🐛 | Bug（待修复） |
| 📋 | 待开发 |
| 💡 | 规划中（低优先级） |

---

## 一、项目基础建设

| 状态 | 任务 | 优先级 |
|------|------|--------|
| ✅ | 初始化 Tauri v2 项目 | 高 |
| ✅ | 设计数据库 Schema | 高 |
| ✅ | 实现 Rust CRUD 命令 | 高 |
| ✅ | 配置 Tailwind CSS v4 | 中 |
| ✅ | 实现 i18n 中英文切换 | 中 |
| ✅ | 实现明暗主题切换 | 中 |
| ✅ | 实现 TaskTable 组件 | 高 |
| ✅ | 实现 TaskToolbar 组件 | 中 |
| ✅ | 实现分页组件 | 低 |
| ✅ | 集成 tauri-plugin-window-state | 低 |

---

## 二、UI 优化

| 状态 | 任务 | 说明 |
|------|------|------|
| ✅ | 修复 Strings 类型过窄问题 | `MapToString<T>` 辅助类型，允许 zh.ts 覆写字面量类型 |
| ✅ | 代码审查：修复六个问题 | 见 commit 记录 |
| ✅ | 添加 Phosphor Icons | 全组件统一图标库，`weight="fill"` 表示激活态 |
| ✅ | 优化筛选条件颜色 | 状态/优先级 chip 采用语义颜色；灰色系单独处理 |
| ✅ | 按钮迁移至标题栏 | 主题、语言、新建任务移至 Header 右侧（后续进一步拆分） |
| ✅ | 表单下拉改为分段直选 | 状态/优先级 `<select>` → segmented button group |
| ✅ | 分页条数改为直选按钮 | 20 / 50 / 100 三档直选，去掉 `<select>` |
| ✅ | 待办/低优先级选中态强化 | 深背景+加深边框+主色文字，与未激活明显区分 |
| ✅ | 任务详情侧边栏 | 点击行展开右侧面板，显示完整描述/状态/标签/逾期警告，编辑/删除操作 |
| ✅ | 自定义标题栏（Overlay） | `titleBarStyle: "Overlay"` 去除系统标题文字，保留 macOS 交通灯，`data-tauri-drag-region` 拖动 |
| ✅ | 标题栏细节优化 | 高度 48px→36px；标题绝对定位居中；主题/语言按钮缩至 24×22px |
| ✅ | 主题切换单图标循环按钮 | 3 个分段按钮合并为 1 个，点击循环 light→dark→system，tooltip 提示下一状态 |
| ✅ | Toolbar 合并为单行布局 | 搜索框 + 状态 chip + 优先级 chip + 新建任务按钮同一行；有选中时换为批量删除 |
| ✅ | 分页栏显示总条数 | 左侧显示「共 N 条」/「N items」，新增 `totalCount` i18n key |
| ✅ | 筛选 Chip 显示各维度数量 | 新增 `get_task_counts` Rust 命令（按 search 做 GROUP BY），Chip 上实时显示小数字 |
| ✅ | 描述列 2 行截断 | 改用 CSS line-clamp-2，超出第 2 行显示省略号，break-words 防止长词撑破列宽 |
| ✅ | 复选框表头对齐修复 | th 默认 text-align:center 导致错位，添加 text-left + align-middle 修正 |
| ✅ | 可调宽度列 | title/description/tags 支持拖拽调整，mouseup 后写入 localStorage |
| ✅ | UI 状态持久化 | 列宽、排序列、排序方向、分页大小跨重启保留，读取时有 try/catch 保护 |
| ✅ | ID 列 + ID 排序 | 表格第一列显示任务 ID，支持按 ID 升降序排列 |
| ✅ | 固定列宽 | id/status/priority/due_date/created_at/actions 固定不可拖拽；title/description/tags 可拖拽 |
| 🔄 | UI 走查与细节打磨 | 持续迭代中 |

---

## 三、Bug 追踪

| 状态 | Bug | 优先级 | 修复方案 |
|------|-----|--------|---------|
| ✅ | priority 排序语义错误 | **高** | `CASE priority WHEN 'high' THEN 1 ...` 替换字符串排序 |
| ✅ | LIKE 搜索未转义元字符 | **高** | `escape_like()` 函数 + SQL `ESCAPE '\\'` 子句 |
| ✅ | Tags 逗号分隔存储缺陷 | 中 | 改用 JSON 数组 `["tag1","tag2"]` + serde_json；启动时自动迁移旧数据 |

---

## 四、UX 体验优化

| 状态 | 任务 | 优先级 | 说明 |
|------|------|--------|------|
| ✅ | 错误反馈改为 Toast | **高** | ToastProvider + useToast hook，3s 自动消失，替换所有 alert() |
| ✅ | 截止日期逾期高亮（表格列）| 中 | 逾期红色加粗、今天橙色加粗，使用本地日期计算 |
| ✅ | 搜索框防抖 300ms | 中 | 输入即时响应，300ms 后触发请求；外部重置自动同步 |
| ✅ | 删除可撤销（10秒 Toast）| 中 | 确认删除后隐藏任务，10秒内可撤销；超时后真正调用 API 删除 |
| ✅ | 键盘快捷键 | 中 | N 新建 / `/` 搜索 / Esc 关闭 / Cmd+Enter 提交 |
| 📋 | 空状态引导新建任务 | 低 | 空列表时显示「创建第一个任务」按钮 |

---

## 五、性能优化

| 状态 | 任务 | 优先级 | 说明 |
|------|------|--------|------|
| ✅ | SQLite 索引缺失 | 高 | 已添加 status/priority/due_date/created_at 索引 |
| ✅ | 开启 SQLite WAL 模式 | 中 | 建连后执行 PRAGMA journal_mode=WAL; synchronous=NORMAL |
| ✅ | 搜索关键词高亮 | 中 | 前端正则高亮标题和描述列匹配词，橙色背景 mark 标签 |
| 💡 | 搜索升级为 FTS5 全文索引 | 低 | SQLite 内置，数据量大时性能显著提升 |
| 💡 | 性能优化：虚拟列表 | 低 | 数万条数据时用 @tanstack/virtual 虚拟滚动 |

---

## 六、代码质量

| 状态 | 任务 | 优先级 | 说明 |
|------|------|--------|------|
| ✅ | Rust 枚举约束 status/priority | 中 | `Status`/`Priority` enum + serde，非法值反序列化时直接拒绝，编译期安全 |
| ✅ | 结构化 AppError 替代 String | 中 | `AppError { code, message }`，前端 `getErrorMessage()` 提取 message 显示 |
| 💡 | sqlx 正式迁移版本管理 | 低 | 切换为 `sqlx::migrate!()` + `migrations/` 目录方案（当前 schema 已稳定，暂缓） |
| 📋 | 单元测试：Rust 命令 | 中 | 用 sqlx test + in-memory SQLite 覆盖 CRUD 命令 |

---

## 七、开发体验

| 状态 | 任务 | 优先级 | 说明 |
|------|------|--------|------|
| ✅ | 随机端口开发启动脚本 | 低 | `pnpm start` 自动找空闲端口，`VITE_PORT` 注入 Vite，`--config` 覆盖 Tauri devUrl |

---

## 八、新功能规划

| 状态 | 任务 | 优先级 | 说明 |
|------|------|--------|------|
| ✅ | 标签搜索 & 筛选 | 中 | 搜索覆盖 tags 列；点击 chip 精确筛选；Toolbar 显示已选标签可移除 |
| 📋 | 标签自动补全下拉 | 低 | Toolbar 下拉选择已有标签（已评估：当前实现已覆盖主要场景，暂缓） |
| ✅ | 批量修改任务状态 | 中 | 多选后操作行显示状态 chip，点击批量设为待办/进行中/已完成 |
| ✅ | 任务归档 | 中 | 已完成任务归档，默认不显示，详情面板可归档/取消归档，工具栏可切换查看 |
| ✅ | 已归档任务降调显示 | 中 | 列表中归档行 50% opacity + 斜体标题 + 灰色「已归档」角标 |
| ✅ | 批量归档与取消归档 | 中 | 操作行「归档」按钮批量归档；显示归档模式下自动切换为「取消归档」|
| ✅ | 显示已归档数量 | 低 | 工具栏「显示已归档」按钮旁显示归档总数 |
| ✅ | 工具栏两行布局 | 中 | 第一行筛选区常驻；第二行多选时滑入，200ms 过渡动画，筛选与操作明确分离 |
| ✅ | 截止日期排序二级键 | 低 | `due_date ASC NULLS LAST, created_at DESC`，无截止日期任务沉底 |
| ✅ | 系统托盘快速新建 | 低 | 托盘左键/菜单「新建任务」展示窗口并打开新建弹窗，`tray-new-task` 事件通信 |
| ✅ | 系统托盘全面优化 | 中 | 菜单显示任务数量统计 + 逾期角标 `(N)` + 左键切换显示/隐藏 + 「显示主窗口」菜单项 + 关闭最小化到托盘 + 任务变更后 syncTray 实时同步 |
| ✅ | macOS 原生菜单栏 | 中 | YuTask / 文件 / 窗口 三级菜单；⌘N 新建、⌘, 设置、⌘W 隐藏到托盘、⌘Q 退出 |
| ✅ | 关于窗口 | 低 | 独立小窗口，展示图标 + 版本号 + 描述 + 版权；菜单「关于 YuTask」触发 |
| ✅ | 设置面板 | 高 | 右侧抽屉，⌘, 或菜单打开；外观/通知/启动三组，`tauri-plugin-store` 持久化 |
| ✅ | 截止日期系统通知 | 低 | 前端读取通知设置后触发，可配置提前天数（当天/1天/2天/3天） |
| 📋 | 新建/编辑弹窗合并到抽屉 | 中 | 详情面板增加「编辑模式」，弹窗改为抽屉内联表单，省去模态遮罩；见分析文档 |
| 📋 | 行内编辑 | 低 | 双击 title 列直接编辑，不弹弹窗（低优先级，弹窗合并后可能不再需要） |
| 📋 | 空状态引导新建任务 | 低 | 空列表时显示「创建第一个任务」引导按钮 |
| 💡 | 子任务 | 低 | 任务下挂子任务列表，显示完成进度（如 2/5）|
| 💡 | 数据导出 CSV | 低 | 将当前筛选结果导出为 UTF-8 CSV |
| 💡 | 多窗口支持 | 低 | 多窗口/多任务并行查看 |

---

## 九、品牌与工程化

| 状态 | 任务 | 优先级 | 说明 |
|------|------|--------|------|
| ✅ | 应用重命名为 YuTask | 高 | productName、Cargo.toml name、窗口标题、crate name 全部更新 |
| ✅ | 应用图标 | 高 | AI 生成 Y 字母蓝色图标，`pnpm tauri icon` 生成全套尺寸 |
| 📋 | Bundle ID 改为 GitHub 格式 | 高 | `com.yuwei.yutask` → `io.github.maxwellyu1024.yutask`；数据目录路径随之变更，需提示用户迁移 |
| 📋 | MIT 开源协议 | 高 | 根目录添加 `LICENSE`（MIT），`Cargo.toml` + `package.json` 补充 `license` 字段 |
| 📋 | README.md | 高 | 功能截图、安装方式、构建说明、贡献指南，中英双语 |
| 📋 | localStorage 全量迁移到 tauri-plugin-store | 中 | 剩余 4 处：排序偏好/分页大小（App.tsx）、主题（ThemeContext）、语言（i18n）、列宽（TaskTable）；统一写入 `ui.json` |
| 📋 | SQLite 路径自定义 | 中 | 设置面板新增「数据文件位置」，支持用户指定路径（iCloud/Dropbox 同步场景）；用 `tauri-plugin-dialog` 选择目录；重启生效 |
| 💡 | 跨平台 titleBarStyle 适配 | 中 | `titleBarStyle: Overlay` 仅 macOS 有效；Windows/Linux 需条件判断，使用默认标题栏或自定义拖拽区 |
| 💡 | 跨平台字体 fallback | 低 | CSS font-family 补充 Segoe UI（Windows）、系统 sans-serif（Linux）fallback |
| 📋 | 单元测试：Rust 命令 | 低 | sqlx test + in-memory SQLite 覆盖 CRUD 命令 |

---

## 十、发布与分发

### 10.1 构建基础设施

| 状态 | 任务 | 优先级 | 说明 |
|------|------|--------|------|
| 📋 | GitHub Actions 三端自动打包 | 高 | 推送 `v*` tag 触发；matrix: macos-latest / windows-latest / ubuntu-22.04；产物上传到 GitHub Releases |
| 📋 | tauri-plugin-updater 自动更新 | 高 | 启动时检查新版本，弹提示后下载安装；更新端点指向 GitHub Releases `latest.json` |
| 📋 | macOS 代码签名 | 高 | `APPLE_CERTIFICATE` + `APPLE_ID` + `APPLE_PASSWORD` 写入 GitHub Secrets；Notarization 公证后用户无安全警告 |
| 📋 | Windows 代码签名 | 中 | 购买 EV 代码签名证书（约 $200-400/年）消除 SmartScreen 警告；或用自签名供个人测试 |

### 发布产物规划

| 平台 | 产物文件 |
|------|---------|
| macOS (Apple Silicon) | `YuTask_x.x.x_aarch64.dmg` |
| macOS (Intel) | `YuTask_x.x.x_x64.dmg` |
| Windows x64 | `YuTask_x.x.x_x64-setup.exe` + `.msi` |
| Linux x64 | `YuTask_x.x.x_amd64.deb` + `.AppImage` + `.rpm` |

---

### 10.2 分发渠道（按限制从少到多排序）

| 顺序 | 状态 | 渠道 | 平台 | 限制 | 前提条件 | 说明 |
|------|------|------|------|------|---------|------|
| 1 | 📋 | **GitHub Releases** | 全平台 | 无 | GitHub Actions 配置好 | 主渠道，所有其他渠道的产物来源；`latest.json` 驱动自动更新 |
| 2 | 📋 | **Winget** | Windows | 无签名、无审核、无费用 | `.exe`/`.msi` 上传到 Releases | 向 `winget-pkgs` 提交一个 YAML manifest PR，PR 合并即生效；`winget install YuTask` |
| 3 | 📋 | **AUR** | Linux (Arch) | 无签名、无审核、无费用 | `.AppImage` 上传到 Releases | 写 PKGBUILD 直接打包 AppImage 为 `yutask-bin`，发布到 AUR；`yay -S yutask-bin` |
| 4 | 📋 | **Microsoft Store** | Windows | $19 一次性账号 + Store 审核（1-3 天）、无沙盒限制 | MSIX 打包（Tauri 原生支持） | `tauri.conf.json` 加 `"msix"` target 即可构建；配置 `publisherDisplayName`；无需代码签名证书 |
| 5 | 📋 | **Homebrew Cask** | macOS | macOS 签名 + 公证（$99/年 Apple 开发者账号）+ PR 审核 | macOS 代码签名完成 | 向 `homebrew/homebrew-cask` 提 PR；`brew install --cask yutask`；`sha256` 必须与 Release 产物一致 |
| 6 | 📋 | **Flathub** | Linux (全发行版) | Flatpak 沙盒配置 + Flathub 审核（1-2 周）+ 各权限申请 | SQLite 路径自定义完成 | 申请 `io.github.maxwellyu1024.YuTask`；为 DB 路径、通知、自启动分别申请 Flatpak 权限；覆盖 Ubuntu/Fedora/Debian |
| 7 | 📋 | **Mac App Store** | macOS | 最严格沙盒 + $99/年账号 + 大量代码改造 + 审核 1-3 天 | 沙盒适配完成 | App Sandbox + Security-Scoped Bookmarks（自定义路径）+ SMAppService（自启动）+ Entitlements；改造量最大 |

### 各渠道注意事项

**Winget**
- 每个版本都需提一次 manifest PR；社区机器人（WingetBot）可半自动检测新 Release 并创建 PR

**AUR**
- `yutask-bin` 直接打包 AppImage，无需从源码构建；维护成本极低
- 更新版本只需修改 PKGBUILD 中的 `pkgver` 和 `sha256sums`

**Microsoft Store**
- Tauri 目标加 `"msix"` 即可，无需额外工具
- MSIX 安装到虚拟化目录，卸载时数据保留在 `%LOCALAPPDATA%\Packages\`

**Homebrew Cask**
- `sha256` 哈希和下载 URL 必须精确对应 GitHub Release 产物
- 新版本可用 Homebrew autobump bot 自动提 PR

**Flathub**
- SQLite 文件默认只能存在 `$XDG_DATA_HOME/io.github.maxwellyu1024.YuTask/` 下，需先完成「SQLite 路径自定义」
- 通知权限：`--talk-name=org.freedesktop.Notifications`
- 自启动权限：`--filesystem=~/.config/autostart:create`

**Mac App Store**
- 沙盒限制最严：自定义 DB 路径需用 `NSOpenPanel` + Security-Scoped Bookmarks
- 不允许 `LaunchAgent` 自启动，需改用 `SMAppService`（macOS 13+）

---

## 近期优先级（建议顺序）

### 阶段一：基础设施（发布前提）

| 顺序 | 任务 | 说明 |
|------|------|------|
| 1 | Bundle ID → `io.github.maxwellyu1024.yutask` | 有用户数据后难改，必须先于任何发布 |
| 2 | MIT LICENSE + README | 开源仓库门面，上 GitHub 前必备 |
| 3 | localStorage → tauri-plugin-store 全量迁移 | v1.0.0 前做掉，避免上线后处理存量用户迁移；4 处：排序/分页（App.tsx）、主题（ThemeContext）、语言（i18n）、列宽（TaskTable） |
| 4 | GitHub Actions 三端自动打包 | 所有分发渠道的产物来源，是一切的前提 |
| 5 | tauri-plugin-updater 自动更新 | 一旦发布就需要更新通道 |

### 阶段二：无门槛 / 低门槛渠道（无需审核、无需付费账号）

| 顺序 | 渠道/任务 | 前提 | 说明 |
|------|---------|------|------|
| 6 | **GitHub Releases** 正式发布 v1.0.0 | 阶段一完成 | 主渠道，其余渠道都依赖它的产物 |
| 7 | **新建/编辑弹窗合并到抽屉** | 无 | 纯 UI 工作，零外部依赖；第一版发布时做好，用户体验更完整，不留历史包袱 |
| 8 | **Winget**（Windows）| `.exe`/`.msi` 上传到 Releases | 只需向 `winget-pkgs` 提交一个 YAML manifest PR，无需账号，无需签名 |
| 9 | **AUR**（Linux Arch）| `.AppImage` 上传到 Releases | 写 PKGBUILD 打包 AppImage 为 `yutask-bin`，发布到 AUR，无需审核，无需签名 |

### 阶段三：低门槛渠道（一次性费用或仅需审核，无沙盒限制）

| 顺序 | 渠道 | 前提 | 说明 |
|------|------|------|------|
| 8 | **Microsoft Store**（Windows）| MSIX 打包（Tauri 原生支持）+ $19 一次性账号 | 无沙盒限制，无需代码签名，Tauri 直接生成 MSIX，Store 审核 1-3 天 |
| 9 | macOS 代码签名 + 公证 | Apple 开发者账号（$99/年）| Homebrew Cask 的前置；签名后 macOS 用户无 Gatekeeper 拦截 |
| 10 | **Homebrew Cask**（macOS）| macOS 签名完成 | 向 `homebrew-cask` 提 PR，`brew install --cask yutask` |
| 11 | Windows 代码签名（可选）| 代码签名证书（约 $200-400/年）| 消除 SmartScreen 警告；通过 Microsoft Store 分发时可不需要 |

### 阶段四：功能完善（Flathub 上架前提）

| 顺序 | 任务 | 说明 |
|------|------|------|
| 14 | SQLite 路径自定义 | 云同步场景；Flathub 沙盒路径限制的前置条件，上架前必须完成 |

### 阶段五：高门槛渠道（有沙盒限制，需额外适配）

| 顺序 | 渠道 | 前提 | 说明 |
|------|------|------|------|
| 15 | **Flathub**（Linux 全发行版）| SQLite 路径自定义完成 + Flatpak 沙盒配置 | 需为 DB 路径、通知、自启动分别申请 Flatpak 权限；Flathub 审核约 1-2 周；覆盖 Ubuntu/Fedora/Debian 等主流 Linux |
| 16 | **Mac App Store**（macOS）| 沙盒改造完成 | 改造量最大：App Sandbox + Security-Scoped Bookmarks（自定义路径）+ SMAppService（自启动）+ Entitlements；Apple 审核 1-3 天；覆盖面最广 |

---

*最后同步时间：2026-06-28（本轮）*
