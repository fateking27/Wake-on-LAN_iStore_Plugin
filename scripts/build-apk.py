#!/usr/bin/env python3
"""Build an OpenWrt 25.12+ / iStoreOS apk package for WOL Hub.

OpenWrt 25.12 uses apk-tools v3 and no longer accepts .ipk files.  This script
stages the installed filesystem and drives the official `apk mkpkg` applet,
the same tool OpenWrt's include/package-pack.mk uses.

Requirements:
    * Python 3.10+
    * apk-tools v3 (`apk` with the mkpkg applet) on PATH, or set APK_BIN
    * root/fakeroot is recommended so packaged files are owned by root

Usage:
    APK_BIN=/path/to/apk/src/apk python3 scripts/build-apk.py
"""

from __future__ import annotations

import hashlib
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
DIST = PROJECT / "dist"
PACKAGE = "luci-app-wolhub"
VERSION = "1.0.2-r8"
ARCH = "noarch"
DESCRIPTION = "LuCI WOL Hub - card based LAN Wake-on-LAN manager with online detection, remote wake, SSH key/password shutdown and scheduled wake-up or shutdown"
DEPENDS = "libc luci-base rpcd rpcd-mod-ucode ucode ucode-mod-fs ucode-mod-socket ucode-mod-uci procd openssh-client sshpass"
MAINTAINER = "WOL Hub contributors"
LICENSE = "MIT"
ORIGIN = PACKAGE
URL = "https://github.com/istoreos/istoreos"


def executable(rel: str) -> bool:
    return (
        rel.endswith(".sh")
        or rel.endswith("wake.uc")
        or rel in ("etc/init.d/wolhub", "etc/uci-defaults/90-luci-app-wolhub")
    )


def copy_tree(source: Path, target: Path) -> list[str]:
    files: list[str] = []

    for path in sorted(source.rglob("*")):
        rel = path.relative_to(source).as_posix()
        out = target / rel

        if path.is_dir():
            out.mkdir(parents=True, exist_ok=True)
            continue

        out.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, out)
        out.chmod(0o755 if executable(rel) else 0o644)
        files.append("/" + rel)

    return files


def script(path: Path, body: str) -> None:
    path.write_text(body, encoding="utf-8", newline="\n")
    path.chmod(0o755)


def main() -> int:
    apk_bin = os.environ.get("APK_BIN") or shutil.which("apk")

    if not apk_bin:
        print("error: apk-tools v3 binary not found; set APK_BIN", file=sys.stderr)
        return 1

    DIST.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="wolhub-apk-") as temp:
        root = Path(temp) / "root"
        scripts = Path(temp) / "scripts"
        root.mkdir()
        scripts.mkdir()

        payload = copy_tree(PROJECT / "root", root)
        payload += copy_tree(PROJECT / "htdocs", root / "www")

        # Keep the embedded version in sync with the package metadata.
        version_file = root / "usr/share/wolhub/version"
        version_file.parent.mkdir(parents=True, exist_ok=True)
        version_file.write_text("1.0.2-r8\n", encoding="utf-8", newline="\n")
        version_file.chmod(0o644)
        payload.append("/usr/share/wolhub/version")

        # apk conffile metadata, following OpenWrt's package-pack.mk layout.
        apk_meta = root / "lib/apk/packages"
        apk_meta.mkdir(parents=True, exist_ok=True)
        conffile = "/etc/config/wolhub"
        conffile_hash = hashlib.sha256((root / "etc/config/wolhub").read_bytes()).hexdigest()
        (apk_meta / f"{PACKAGE}.conffiles").write_text(conffile + "\n", encoding="utf-8")
        (apk_meta / f"{PACKAGE}.conffiles_static").write_text(
            f"{conffile} {conffile_hash}\n", encoding="utf-8"
        )
        (apk_meta / f"{PACKAGE}.list").write_text(
            "\n".join(sorted(set(payload))) + "\n", encoding="utf-8"
        )

        # Lifecycle scripts.  apk runs these outside the payload tree.
        common = """#!/bin/sh
[ -n "$IPKG_INSTROOT" ] && exit 0
if [ -x /etc/uci-defaults/90-luci-app-wolhub ]; then
    /etc/uci-defaults/90-luci-app-wolhub >/dev/null 2>&1 || true
    rm -f /etc/uci-defaults/90-luci-app-wolhub
fi
if ! grep -q 'option ssh_password' /etc/config/wolhub 2>/dev/null; then
    chmod 644 /etc/config/wolhub 2>/dev/null
fi
/etc/init.d/wolhub enable
/etc/init.d/wolhub restart
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd restart
rm -f /tmp/luci-indexcache.*
rm -rf /tmp/luci-modulecache
exit 0
"""
        script(scripts / "post-install", common)
        script(scripts / "post-upgrade", common)

        script(scripts / "pre-upgrade", """#!/bin/sh
[ -n "$IPKG_INSTROOT" ] && exit 0
/etc/init.d/wolhub stop 2>/dev/null || true
exit 0
""")
        script(scripts / "pre-deinstall", """#!/bin/sh
[ -n "$IPKG_INSTROOT" ] && exit 0
/etc/init.d/wolhub stop 2>/dev/null || true
/etc/init.d/wolhub disable 2>/dev/null || true
exit 0
""")
        script(scripts / "post-deinstall", """#!/bin/sh
[ -n "$IPKG_INSTROOT" ] && exit 0
rm -rf /tmp/wolhub /var/run/wolhub.pid
rm -f /tmp/luci-indexcache.*
rm -rf /tmp/luci-modulecache
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd restart
exit 0
""")

        output = DIST / f"{PACKAGE}-{VERSION}.apk"

        command = [
            apk_bin, "mkpkg",
            "--info", f"name:{PACKAGE}",
            "--info", f"version:{VERSION}",
            "--info", f"description:{DESCRIPTION}",
            "--info", f"arch:{ARCH}",
            "--info", f"license:{LICENSE}",
            "--info", f"origin:{ORIGIN}",
            "--info", f"url:{URL}",
            "--info", f"maintainer:{MAINTAINER}",
            "--info", f"depends:{DEPENDS}",
            "--script", f"post-install:{scripts / 'post-install'}",
            "--script", f"post-upgrade:{scripts / 'post-upgrade'}",
            "--script", f"pre-upgrade:{scripts / 'pre-upgrade'}",
            "--script", f"pre-deinstall:{scripts / 'pre-deinstall'}",
            "--script", f"post-deinstall:{scripts / 'post-deinstall'}",
            "--files", str(root),
            "--output", str(output),
        ]

        print("running:", " ".join(command))
        subprocess.run(command, check=True)
        print(f"built {output}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
