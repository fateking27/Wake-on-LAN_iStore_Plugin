# WOL 设备管家 · iStoreOS / OpenWrt 插件

一个面向 iStoreOS / OpenWrt 的局域网 Wake-on-LAN 图形化管理插件。用卡片方式管理电脑、NAS、电视、服务器等设备，实时显示在线状态，一键发送魔术包，并支持每天 / 每周 / 一次性的定时唤醒或远程关机。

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

## 使用说明

### 添加设备

点击右上角或空状态中的 **添加设备**，填写：

| 字段 | 说明 |
| --- | --- |
| 设备名称 | 卡片标题，必填 |
| MAC 地址 | 网卡物理地址，必填，例如 `AA:BB:CC:DD:EE:FF` |
| IP 地址 | 可选。不填时通过 ARP 表按 MAC 匹配 |
| 在线检测方式 | 自动 / Ping / TCP / ARP |
| TCP 检测端口 | 仅 TCP 或自动模式使用，例如 `3389`、`22`、`80` |
| WOL 端口 | 默认 `9`，少数设备需要 `7` |
| 广播地址 | 可选。留空时根据 IP 或接口自动推导 |
| 网络接口 | 可选。留空时自动选择，通常为 `br-lan` |
| 设备图标 | 台式机、笔记本、电视、NAS、服务器、手机、打印机、路由器、游戏机、其他 |
| 远程关机 | 可选，开启后卡片显示 SSH 关机按钮，也允许创建定时关机任务 |
| SSH 认证方式 | 密钥 / SSH Agent（推荐）或密码登录 |
| SSH 用户 / 端口 | 目标 Linux 的登录用户和端口 |
| SSH 私钥 | 密钥认证时使用；留空时使用默认密钥或 agent |
| SSH 密码 | 密码认证时使用；编辑时留空表示保留已保存密码 |
| 关机命令 | 默认 `systemctl poweroff`，可改为 `shutdown -h now` 等 |
| 备注 | 可选，最多 200 字 |

保存后卡片立即出现。页面会自动执行一次在线检测。

### 在线检测逻辑

- **自动（推荐）**：先试配置的 TCP 端口，再 Ping；两者都失败时，只接受内核邻居表中状态为 `REACHABLE` / `DELAY` / `PROBE` 的新鲜 ARP 记录。`STALE` 旧记录不再当作在线，避免设备关机后一直显示在线。
- **Ping**：只认 ICMP 响应；适合允许 Ping 的设备，速度最快。
- **TCP**：只认 TCP 端口连接成功；适合开启 SSH / RDP / Web 服务的设备，也适合屏蔽 ICMP 的 Windows 主机。
- **ARP**：显式匹配 ARP / 邻居表；适合完全屏蔽探测、但仍在同一广播域的设备。此模式可能包含旧记录，精度低于自动模式。

检测默认 1 秒超时，所有设备并行探测，通常 1-2 秒返回。状态缓存 2 秒，页面每 5 秒轮询一次，并按设置的刷新间隔真正执行检测。

### 远程唤醒

点击卡片上的 **唤醒**：

- 生成标准魔术包：6 个 `0xFF` + 16 次 MAC。
- 同时尝试定向广播地址和 `255.255.255.255`，并尝试配置端口与 `9` 端口。
- 未指定接口时优先使用 `br-lan`，同时把路由查询得到的接口作为备选，避免填了 IP 后被错误路由到 WAN/VPN 接口；显式填写接口时只使用该接口。
- 优先通过 `ucode-mod-socket` 绑定 LAN 接口发送 UDP；若发送失败，会尝试 `etherwake`（如果已安装）。
- 每轮发送两次，以提升唤醒成功率。
- 成功后更新上次唤醒时间、唤醒次数，并写入活动日志。

> WOL 需要目标设备在同一二层网络内。跨网段 / VPN 场景需要在目标网段有 WOL 中继，或从该网段内的设备发送。

### 远程关机（SSH + systemd）

远程关机通过在路由器上执行 SSH 命令完成，例如：

```sh
ssh -i /root/.ssh/id_ed25519 root@192.168.1.20 'systemctl poweroff'
```

支持两种认证方式：

#### 方式 A：密钥 / SSH Agent（推荐）

1. 目标 Linux 已开启 SSH，并确认使用 systemd（`systemctl` 可用）。
2. 在路由器上准备密钥（如果还没有）：

```sh
mkdir -p /root/.ssh
ssh-keygen -t ed25519 -N '' -f /root/.ssh/id_ed25519
cat /root/.ssh/id_ed25519.pub
```

3. 把公钥追加到目标机的 `~/.ssh/authorized_keys`，并确认权限：

```sh
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys
```

4. 在设备编辑页的「远程关机」中勾选启用，认证方式选择「密钥 / SSH Agent」，填写 SSH 用户、端口、私钥路径和关机命令。私钥路径留空时使用 SSH 默认密钥或 agent。

#### 方式 B：密码登录

1. 目标 Linux 已开启 SSH，并允许密码登录（`PasswordAuthentication yes`，部分发行版还需要允许 keyboard-interactive）。
2. 在设备编辑页的「远程关机」中勾选启用，认证方式选择「密码登录」。
3. 填写 SSH 用户、端口、目标机登录密码和关机命令。

密码方式的说明：

- 密码通过 `sshpass` 传入，`sshpass` 会作为插件依赖自动安装。
- 密码不会出现在 `ssh` 命令行或进程参数中，而是写入本次运行专用的临时文件（权限 `600`），命令结束后删除。
- 密码保存在 `/etc/config/wolhub` 中，此时文件会被设置为 `600`（仅 root 可读）；未保存密码时保持 `644`。这仍然是明文存储：拥有路由器 root 权限、配置备份或固件快照的人可以读到密码。建议为远程关机使用专用低权限账号，或优先使用密钥。
- 目标用户使用 `sudo systemctl poweroff` 时，需要配置 `NOPASSWD`，否则非交互执行会失败。

#### 共同说明

- 卡片右上角出现电源按钮，点击并确认即可关机。
- 普通用户执行 `sudo systemctl poweroff` 时，需要为目标用户配置免密 sudo。
- 私钥文件权限建议 `600`。
- `openssh-client` 和 `sshpass` 会作为插件依赖自动安装；也可以手动执行 `apk add openssh-client sshpass` 或 `opkg install openssh-client sshpass`。
- 关机命令会通过 SSH 传到目标机执行，请只填写你信任的命令。

### 定时唤醒与定时关机

在卡片上点击 **定时**，或使用 **定时任务 → 新建定时**：

- **执行操作**：每个任务可选择「唤醒设备」或「远程关机」。
- **每天**：每天固定时间执行。
- **每周**：选择星期（可多选），例如工作日、周末。
- **一次性**：指定日期和时间，执行成功后自动停用。
- 定时关机使用设备「远程关机」中保存的 IP、SSH 认证方式和关机命令；需要先在设备设置中开启远程关机。
- 支持任务名称、启用 / 暂停、编辑、删除。
- 后台 `wolhub` 服务每 15 秒检查一次 UCI 配置，同一分钟内通过 `/tmp/wolhub/fired_<id>` 去重。
- 一次性任务执行成功后由唤醒 / 关机程序写回 `last_run` 并设置 `enabled=0`。

定时任务服务状态在页面底部「设置与状态」中显示。若服务未运行，可点击 **重启后台服务**，或 SSH 执行：

```sh
/etc/init.d/wolhub enable
/etc/init.d/wolhub restart
ps | grep scheduler
logread -e wolhub
```

## 目标设备前置条件

远程唤醒不是路由器单方面能完成的事情，请确认：

1. 主板 BIOS/UEFI 已开启 **Wake on LAN / PCI-E Wake**。
2. 网卡属性中启用了 **Wake on Magic Packet**（Windows：设备管理器 → 网卡 → 电源管理 / 高级）。
3. 使用有线网卡；大多数无线网卡不支持 WOL。
4. Windows **快速启动** 可能让网卡进入不支持魔术包的状态，可关闭快速启动测试。
5. 目标设备与路由器在同一 VLAN / 广播域；跨 VLAN 需要 WOL 中继。
6. 建议在 DHCP 中为设备保留固定 IP，避免 IP 变化导致 Ping / TCP 检测失效（ARP 模式仍可按 MAC 工作）。

## 故障排查

### 设备在线但显示离线

- 设备可能屏蔽了 ICMP。把检测方式改为 **TCP**，填写一个确实开放的端口（如 `22`、`3389`、`80`），或改为 **ARP**。
- 检查填写的 IP 是否与当前 DHCP 地址一致。
- 在 SSH 中测试：

```sh
ping -c 1 -W 1 192.168.1.100
nc -w 1 192.168.1.100 22 </dev/null; echo $?
ip neigh show
cat /proc/net/arp
```

### 设备已关机但仍显示在线

- 旧版本会把 `/proc/net/arp` 中未过期的完整 ARP 记录当作在线；新版本自动模式只接受邻居表状态为 `REACHABLE` / `DELAY` / `PROBE` 的新鲜记录，`STALE` 不再判为在线。
- 如果仍显示在线，检查：

```sh
ip neigh show
```

  如果目标 MAC 的状态是 `REACHABLE`，说明内核最近还收到过它的 ARP 响应；等待邻居超时（通常几十秒）后会转为 `STALE` 或 `FAILED`，页面随后会变为离线。
- 需要更严格判定时，把检测方式改为 **Ping** 或 **TCP**。
- **ARP** 模式为显式选择，可能包含旧记录，不建议用于关机检测。

### 填写 IP 后唤醒失败

- 新版本在未指定接口时优先使用 `br-lan`，并同时尝试 IP 路由得到的接口，避免误走 WAN/VPN。
- 仍失败时，在设备「高级选项」中显式指定 `br-lan`（或实际 LAN 接口）和广播地址 `192.168.1.255`。
- 如果设备在 VLAN / 访客网络，必须填写对应的接口和广播地址。

### 点击唤醒没有反应

1. 确认 `ucode-mod-socket` 已安装：

```sh
opkg list-installed | grep ucode-mod-socket
```

2. 手动触发并查看日志：

```sh
/usr/bin/ucode /usr/libexec/wolhub/wake.uc <设备 section> manual
cat /tmp/wolhub/activity.log
```

3. 在「高级选项」中显式指定网络接口（例如 `br-lan`）和广播地址（例如 `192.168.1.255`）。
4. 检查目标设备的 WOL 设置和电源状态；关机后网卡指示灯应仍然亮起。
5. 如果 UDP 发送被防火墙拦截，可安装 `etherwake` 作为兜底：

```sh
opkg update && opkg install etherwake
```

### 远程关机失败

先在路由器上手动验证 SSH。

密钥认证：

```sh
ssh -v -o BatchMode=yes -o ConnectTimeout=6 root@192.168.1.20 'systemctl poweroff'
```

密码认证（交互输入密码）：

```sh
ssh -v -o PubkeyAuthentication=no -o PreferredAuthentications=password \
  -o ConnectTimeout=6 root@192.168.1.20 'systemctl poweroff'
```

常见原因：

- 目标机未开启 SSH，或 IP / 端口填写错误。
- 密钥认证：路由器公钥没有加入目标机 `~/.ssh/authorized_keys`，或目录 / 文件权限不正确。
- 密钥认证：私钥路径错误或权限过宽（建议 `chmod 600`）。
- 密码认证：目标 sshd 禁止密码登录，或密码错误。
- 密码认证：未安装 `sshpass`，插件会提示「未安装 sshpass」。
- 目标用户没有执行 `systemctl poweroff` 的权限；使用 `sudo systemctl poweroff` 时需要配置免密 sudo。
- 未安装 SSH 客户端或密码辅助工具：

```sh
apk add openssh-client sshpass
# 或
opkg update && opkg install openssh-client sshpass
```

还可以直接查看插件活动日志，里面记录了 SSH 返回的错误：

```sh
cat /tmp/wolhub/activity.log
```

### 升级后添加设备 / 保存 / 新建定时失败

最常见原因是浏览器缓存了旧版 `overview.js`。旧版和新版的 RPC 参数顺序不同，旧脚本会触发「SSH 用户名格式不正确」「时间格式不正确」或「保存失败」。v1.0.2-r8 已改用新的 `overview-r4.js` 地址，绕过旧缓存。

1. 在 LuCI 页面按 `Ctrl+F5`（macOS 为 `Cmd+Shift+R`），或使用无痕窗口重新打开。v1.0.2-r8 在新增设备后会自动切回「全部」并清空搜索框，避免新设备被当前筛选条件隐藏。
2. 仍不生效时，退出 LuCI 后重新登录，或清理浏览器缓存。
3. v1.0.2-r8 后端已经兼容 1.0.1 的旧参数顺序，因此即使旧页面未刷新，添加和保存也应能成功；但密码登录、定时关机等新控件必须刷新后才会出现。
4. 从 r6 起不再为密钥认证写入空的 `ssh_password`。libuci 把空字符串视为“删除 option”，对不存在的 option 写空值可能留下失败的删除 delta，导致后续 `commit` 不落盘；这是 1.0.2 早期版本新增设备失败的原因。
5. r7 取消按匿名 section ID 二次读取校验。匿名 section 的 `cfgXXXXXX` 名称在重新加载时可能变化，二次校验会把已经成功写入的设备误判为失败。
6. r8 修正 ubus 参数类型：前端提交的 `shutdown` / `enabled` 是布尔值，但 rpcd ucode 的 `args` 声明把它们写成了字符串类型，导致 ubus 在进入后端前就返回 `Invalid argument`。这也是 1.0.2 早期版本无法添加设备、无法保存设备和无法新建定时任务的根因。

如果强制刷新后仍然失败，请提供页面上的完整红色错误，并检查：

```sh
uci show wolhub
cat /tmp/wolhub/activity.log
logread -e rpcd | tail -50
```

### 定时任务不执行

```sh
uci show wolhub
cat /tmp/wolhub/scheduler.log
cat /tmp/wolhub/activity.log
/etc/init.d/wolhub restart
```

确认任务 `enabled=1`、时间格式为 `HH:MM`、星期设置为 `0-6`（0 为周日）。路由器的系统时间必须正确；可在 LuCI 的「系统 → 系统」中检查 NTP 同步。

### 菜单不显示 / 页面 404

```sh
ls /usr/share/luci/menu.d/luci-app-wolhub.json
ls /www/luci-static/resources/view/wolhub/overview-r4.js
/etc/init.d/rpcd restart
/etc/init.d/uhttpd restart
```

并确认当前 LuCI 用户拥有 `luci-app-wolhub` ACL 权限（root 默认拥有全部权限）。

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
