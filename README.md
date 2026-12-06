<div align="center">

# WOL 设备管家 · iStoreOS / OpenWrt 插件

一个面向 iStoreOS / OpenWrt 的局域网 Wake-on-LAN 图形化管理插件。用卡片方式管理电脑、NAS、电视、服务器等设备，实时显示在线状态，一键发送魔术包，并支持每天 / 每周 / 一次性的定时唤醒或远程关机。
   
[![GitHub](https://img.shields.io/badge/-GitHub-181717?logo=github)](https://github.com/fateking27/Wake-on-LAN_iStore_Plugin)
![GitHub License](https://img.shields.io/github/license/fateking27/Wake-on-LAN_iStore_Plugin)
![GitHub all releases](https://img.shields.io/github/downloads/fateking27/Wake-on-LAN_iStore_Plugin/total?color=blue&label=github%20downloads)
[![GitHub releases](https://img.shields.io/github/v/release/fateking27/Wake-on-LAN_iStore_Plugin?color=blue&label=download&sort=semver)](https://github.com/fateking27/Wake-on-LAN_iStore_Plugin/releases/latest)

</div>

![WOL 设备管家预览](preview/screenshot.png)

## 功能

- **设备卡片**：名称、备注、MAC、IP、设备图标、上次在线、响应延迟、上次唤醒次数。
- **在线检测**：自动 / Ping / TCP 端口 / ARP 四种模式；自动模式按 TCP → Ping → 新鲜 ARP 记录探测，兼容屏蔽 ICMP 的设备，同时避免旧 ARP 记录造成“关机仍在线”。
- **状态展示**：在线、离线、待检测；页面打开时自动刷新，刷新间隔可配置。
- **远程唤醒**：UDP 魔术包，支持自定义端口、广播地址和网络接口；自动推导 LAN 接口和定向广播地址。
- **远程关机**：通过 SSH 在目标 Linux 上执行 `systemctl poweroff`（命令可自定义），支持密钥或密码认证，卡片上提供带确认的关机按钮。
- **定时任务**：每天、每周（可多选星期）、一次性；每个任务可选择「唤醒」或「远程关机」，支持暂停 / 启用、下次执行时间、活动记录。
- **多设备管理**：搜索、按状态筛选、编辑、删除；删除设备会级联删除其定时任务。
- **中文界面**：针对 iStoreOS 的 LuCI 界面设计，适配桌面和手机宽度。
- **配置持久化**：设备与定时任务保存在 `/etc/config/wolhub`，重启和固件升级不丢失。
- **无数据库、无外部服务**：依赖 OpenWrt 自带的 `rpcd`、`uci`、`ucode`、BusyBox，以及用于远程关机的 `openssh-client` 和密码认证所需的 `sshpass`。

## 兼容性

| 系统 | 包管理器 | 安装包 |
| --- | --- | --- |
| iStoreOS 24.10 / OpenWrt 24.10 | `opkg` | `.ipk` |
| iStoreOS 25.12+ / OpenWrt 25.12+ | `apk` | `.apk` |
| LuCI | LuCI JS | 两种系统都支持 |
| 运行时 | `ucode`、`ucode-mod-fs`、`ucode-mod-uci`、`ucode-mod-socket`、`rpcd-mod-ucode`、`openssh-client`、`sshpass` | 由包管理器自动安装 |
| 架构 | `all` / `noarch`（纯脚本与前端资源，无编译二进制） | 两种包都是架构无关 |

> **重要：** 如果安装时报 `v2 package format error`，说明系统使用 apk（iStoreOS 25.12+），不能安装 `.ipk`，请改用 `dist/luci-app-wolhub-1.0.2-r8.apk`。
>
> `ucode-mod-socket` 是 OpenWrt 24.10 才进入 base 的模块。23.05 及更早版本没有该模块，因此本版本不宣称支持 23.05。如果需要在 23.05 上使用，可把唤醒方式替换为 `etherwake`，但会失去自定义广播地址和端口能力。

## 安装

### 方式一：iStoreOS 24.10 / opkg 系统（.ipk）

1. 从 `dist/` 取出 `luci-app-wolhub_1.0.2-r8_all.ipk`。
2. 进入 iStoreOS 后台：**系统 → 软件包 → 上传软件包**，或使用 **文件传输** 上传到 `/tmp`。
3. 在 SSH 中执行：

```sh
opkg update
opkg install /tmp/luci-app-wolhub_1.0.2-r8_all.ipk
```

4. 打开 LuCI：**服务 → WOL 设备管家**。
   如果菜单没有立即出现，退出重新登录，或执行：

```sh
/etc/init.d/rpcd restart
/etc/init.d/uhttpd restart
```

安装脚本会自动启用并启动 `wolhub` 定时服务。配置位于 `/etc/config/wolhub`。

> 升级安装后请在 LuCI 页面执行一次 **强制刷新**（Windows：`Ctrl+F5`；macOS：`Cmd+Shift+R`）。浏览器可能缓存旧版 `overview.js`，旧脚本的参数顺序与新后端不同，会导致“保存失败”或“时间格式不正确”。v1.0.2-r8 后端已兼容旧参数，但新功能仍需要刷新后才会出现。页面底部版本应显示为 **WOL Hub v1.0.2-r8**。

### 方式二：iStoreOS 25.12+ / apk 系统（.apk）

1. 从 `dist/` 取出 `luci-app-wolhub-1.0.2-r8.apk`。
2. 把文件上传到 `/tmp`，在 SSH 中执行：

```sh
apk update
apk add --allow-untrusted /tmp/luci-app-wolhub-1.0.2-r8.apk
```

3. 打开 LuCI：**服务 → WOL 设备管家**。

如果提示缺少依赖，先安装：

```sh
apk add luci-base rpcd rpcd-mod-ucode ucode ucode-mod-fs ucode-mod-socket ucode-mod-uci procd openssh-client sshpass
```

> `.ipk` 与 `.apk` 不能互相改名使用。`v2 package format error` 就是 apk 在读取 `.ipk` 时给出的错误；请改用 `.apk`。

### 方式三：在 iStoreOS / OpenWrt SDK 中编译

把整个目录复制到 SDK 的 LuCI applications 目录下：

```sh
cp -a Wake-on-LAN_iStore_Plugin <sdk>/feeds/luci/applications/luci-app-wolhub
cd <sdk>
./scripts/feeds update -a
./scripts/feeds install -a
make menuconfig
# LuCI → Applications → luci-app-wolhub
make package/luci-app-wolhub/compile V=s
```

SDK 使用 opkg 时生成 IPK，使用 apk 时生成 APK，位置分别在 `bin/packages/<arch>/luci/` 或对应的 apk 目录。

> `Makefile` 使用标准的 `include ../../luci.mk`，所以目录需要位于 LuCI feed 的 `applications/` 层级中。直接放到 `<sdk>/package/` 会找不到 `luci.mk`，除非额外调整 include 路径或使用自定义 feed。

### 方式四：不依赖 SDK 直接打包

```sh
# OpenWrt 24.10 / iStoreOS 24.10（opkg）
python3 scripts/build-ipk.py
# 或指定版本
python3 scripts/build-ipk.py --version 1.0.2 --release 8

# OpenWrt 25.12+ / iStoreOS 25.12+（apk）
# 需要一个带 mkpkg 的 apk-tools v3 二进制
APK_BIN=/path/to/apk python3 scripts/build-apk.py
```

输出：

- `dist/luci-app-wolhub_<version>-r<release>_all.ipk`
- `dist/luci-app-wolhub-<version>-r<release>.apk`

`build-apk.py` 使用 OpenWrt 25.12 同款的 apk-tools **3.0.5** `apk mkpkg` 生成 v3 ADB 包；生成的包已经通过 `apk verify`。如果没有 v3 版 `apk`，可以使用 OpenWrt SDK 中的 `staging_dir/host/bin/apk`，或按 apk-tools 3.0.5 源码构建。

## 文件结构

```text
luci-app-wolhub/
├── Makefile                                  # OpenWrt / LuCI SDK 构建入口
├── htdocs/luci-static/resources/view/wolhub/
│   ├── overview-r4.js                        # 卡片式 LuCI 页面（带缓存版本）
│   └── style.css                             # 页面样式
├── root/
│   ├── etc/config/wolhub                     # UCI 默认配置
│   ├── etc/init.d/wolhub                     # procd 服务
│   ├── etc/uci-defaults/90-luci-app-wolhub   # 首次安装初始化
│   ├── usr/libexec/wolhub/
│   │   ├── scheduler.sh                      # 定时调度器（唤醒 / 关机）
│   │   ├── shutdown.sh                       # SSH 关机执行器（密钥 / 密码）
│   │   ├── status.sh                         # 并行在线检测
│   │   └── wake.uc                           # 魔术包发送器
│   └── usr/share/
│       ├── luci/menu.d/luci-app-wolhub.json  # 菜单
│       └── rpcd/
│           ├── acl.d/luci-app-wolhub.json    # ACL
│           └── ucode/wolhub.uc               # rpcd 后端 API
├── scripts/build-ipk.py                      # OpenWrt 24.10 / opkg 打包
├── scripts/build-apk.py                      # OpenWrt 25.12+ / apk 打包
├── scripts/build-preview.py                  # 浏览器预览生成器（开发用）
├── preview/                                  # 预览页面与截图
└── dist/                                     # 构建产物（.ipk 与 .apk）
```

## 后端 API

rpcd 对象：`luci.wolhub`。前端通过 LuCI JSON-RPC 调用。

| 方法 | 权限 | 说明 |
| --- | --- | --- |
| `overview` | read | 设备、定时任务、设置、统计、活动、服务状态 |
| `refresh` | read | 执行在线检测并返回最新状态 |
| `wake` | write | 立即唤醒指定设备 |
| `shutdown` | write | 通过 SSH 执行目标 Linux 的关机命令（密钥或密码） |
| `device_add` / `device_update` / `device_delete` | write | 设备 CRUD，包含 SSH 认证与关机设置 |
| `schedule_add` / `schedule_update` / `schedule_delete` / `schedule_toggle` | write | 定时任务 CRUD，`action` 为 `wake` 或 `shutdown` |
| `settings_set` | write | 保存全局设置 |
| `service_restart` | write | 重启后台调度服务 |
| `activity_clear` | write | 清空活动记录 |

## 数据与日志

- 配置：`/etc/config/wolhub`（UCI，作为 conffile 参与升级保留；含 SSH 密码时为 `600` 权限）
- 运行时状态：`/tmp/wolhub/state.json`（上次在线时间等，重启后重建）
- 状态缓存：`/tmp/wolhub/status.tsv`
- 活动日志：`/tmp/wolhub/activity.log`
- 调度日志：`/tmp/wolhub/scheduler.log`
- 服务 PID：`/var/run/wolhub.pid`

`/tmp` 在 OpenWrt 上通常是 tmpfs，重启后清空；设备与定时任务本身保存在 UCI 中，不会丢失。

## 安全说明

- 所有写操作只能通过 rpcd 的 `luci.wolhub` 对象进行，ACL 将读、写方法分开授权。
- 后端对 MAC、IPv4、端口、接口名、时间、日期、星期和文本长度做校验。
- 命令执行使用固定路径和经过校验的参数；设备 ID、SSH 用户、私钥路径和关机命令通过 shell 引用传入，避免本地 shell 注入。
- 远程关机命令会由目标 Linux 的 shell 执行；请只填写可信命令，并使用最小权限的 SSH 用户。
- 密码认证密码保存在 `/etc/config/wolhub`（权限 `600`），不会通过 RPC 返回给浏览器；但配置备份 / 固件快照仍可能包含明文密码，建议优先使用密钥。
- 密码通过临时文件传给 `sshpass`，不出现在 SSH 命令行或进程参数中；临时文件在命令结束后删除。
- 本插件不开放任何网络监听端口，只主动发送 UDP 魔术包和发起 SSH 客户端连接。
- 建议不要给不可信 LuCI 用户授予 `write` 权限。

## 开发与验证

```sh
# 前端语法
node --check htdocs/luci-static/resources/view/wolhub/overview-r4.js

# 生成浏览器预览（无需路由器）
python3 scripts/build-preview.py
# 用 Chrome 打开 preview/mock.html

# 重新打包
python3 scripts/build-ipk.py
APK_BIN=/path/to/apk python3 scripts/build-apk.py

# 验证 apk
apk verify --allow-untrusted dist/luci-app-wolhub-1.0.2-r8.apk
```

本仓库中的预览由真实 `overview-r4.js` + mock rpcd 数据渲染，便于快速检查布局和交互。后端已在 ucode / BusyBox 环境下做过语法检查和模拟 UCI 的功能测试；魔术包字节和 UDP 发送已验证为 102 字节的标准格式。

> 当前验证覆盖脚本语法、模拟 UCI CRUD、魔术包抓包和浏览器渲染，未在真实路由器硬件上执行最终的网卡唤醒。实际能否唤醒还取决于目标设备的 BIOS / 网卡 / 交换机配置；建议安装后先用一台设备完成手动唤醒测试，再启用定时任务。

## 许可证

MIT。详见 [LICENSE](LICENSE)。
