#!/usr/bin/env python3
"""Build a standalone, architecture independent OpenWrt/iStoreOS IPK.

The resulting package contains the LuCI view, rpcd backend, UCI defaults,
service scripts and the WOL Hub configuration.  It has no compiled parts,
therefore Architecture: all is correct.

Usage:
    python3 scripts/build-ipk.py [--version 1.0.2] [--release 8]
"""

from __future__ import annotations

import argparse
import gzip
import io
import os
import tarfile
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
DIST = PROJECT / "dist"

PACKAGE = "luci-app-wolhub"
MAINTAINER = "WOL Hub contributors"
LICENSE = "MIT"
DESCRIPTION = "LuCI WOL Hub - card based LAN Wake-on-LAN manager with online detection, remote wake, SSH key/password shutdown and scheduled wake-up or shutdown"
DEPENDS = "libc, luci-base, rpcd, rpcd-mod-ucode, ucode, ucode-mod-fs, ucode-mod-socket, ucode-mod-uci, procd, openssh-client, sshpass"


def add_bytes(tar: tarfile.TarFile, name: str, data: bytes, mode: int = 0o644) -> None:
    info = tarfile.TarInfo(name)
    info.size = len(data)
    info.mode = mode
    info.mtime = 0
    info.uid = 0
    info.gid = 0
    info.uname = "root"
    info.gname = "root"
    tar.addfile(info, io.BytesIO(data))


def add_dir(tar: tarfile.TarFile, name: str, mode: int = 0o755) -> None:
    info = tarfile.TarInfo(name)
    info.type = tarfile.DIRTYPE
    info.mode = mode
    info.mtime = 0
    info.uid = 0
    info.gid = 0
    info.uname = "root"
    info.gname = "root"
    tar.addfile(info)


def file_mode(rel: str) -> int:
    if rel.endswith(".sh") or rel.endswith("wake.uc"):
        return 0o755
    if rel in ("etc/init.d/wolhub", "etc/uci-defaults/90-luci-app-wolhub"):
        return 0o755
    return 0o644


def add_tree(tar: tarfile.TarFile, base: Path, prefix: str, skip: set[str] | None = None) -> int:
    total = 0
    if not base.exists():
        return total

    for path in sorted(base.rglob("*")):
        rel = path.relative_to(base).as_posix()
        name = f"./{prefix}{rel}" if prefix else f"./{rel}"

        if skip and rel in skip:
            continue

        if path.is_dir():
            add_dir(tar, name)
            continue

        if path.is_symlink():
            info = tarfile.TarInfo(name)
            info.type = tarfile.SYMTYPE
            info.linkname = os.readlink(path)
            info.mode = 0o777
            info.mtime = 0
            info.uid = 0
            info.gid = 0
            info.uname = "root"
            info.gname = "root"
            tar.addfile(info)
            continue

        data = path.read_bytes()
        add_bytes(tar, name, data, file_mode(rel))
        total += len(data)

    return total


def gzip_bytes(data: bytes) -> bytes:
    out = io.BytesIO()
    with gzip.GzipFile(fileobj=out, mode="wb", compresslevel=9, mtime=0) as gz:
        gz.write(data)
    return out.getvalue()


def make_tar_gz(files: list[tuple[str, bytes, int]]) -> bytes:
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w", format=tarfile.USTAR_FORMAT) as tar:
        for name, data, mode in files:
            add_bytes(tar, name, data, mode)
    return gzip_bytes(raw.getvalue())


def main() -> int:
    parser = argparse.ArgumentParser(description="Build luci-app-wolhub IPK")
    parser.add_argument("--version", default="1.0.2")
    parser.add_argument("--release", default="8")
    args = parser.parse_args()

    DIST.mkdir(parents=True, exist_ok=True)

    data_raw = io.BytesIO()
    installed_bytes = 0
    with tarfile.open(fileobj=data_raw, mode="w", format=tarfile.USTAR_FORMAT) as data_tar:
        add_dir(data_tar, "./")
        add_dir(data_tar, "./www")
        installed_bytes += add_tree(data_tar, PROJECT / "root", "", skip={"usr/share/wolhub/version"})
        installed_bytes += add_tree(data_tar, PROJECT / "htdocs", "www/")
        add_dir(data_tar, "./usr/share/wolhub")
        embedded_version = f"{args.version}-r{args.release}"
        add_bytes(data_tar, "./usr/share/wolhub/version", (embedded_version + "\n").encode("utf-8"))
        installed_bytes += len(embedded_version) + 1

    data_tar_gz = gzip_bytes(data_raw.getvalue())

    postinst = b"""#!/bin/sh
[ -n "$IPKG_INSTROOT" ] && exit 0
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
    prerm = b"""#!/bin/sh
[ -n "$IPKG_INSTROOT" ] && exit 0
[ "$1" = "upgrade" ] || /etc/init.d/wolhub stop
exit 0
"""
    postrm = b"""#!/bin/sh
[ -n "$IPKG_INSTROOT" ] && exit 0
rm -rf /tmp/wolhub /var/run/wolhub.pid
rm -f /tmp/luci-indexcache.*
rm -rf /tmp/luci-modulecache
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd restart
exit 0
"""
    conffiles = b"/etc/config/wolhub\n"

    control = (
        f"Package: {PACKAGE}\n"
        f"Version: {args.version}-r{args.release}\n"
        f"Depends: {DEPENDS}\n"
        f"Source: {PACKAGE}\n"
        f"SourceName: {PACKAGE}\n"
        f"License: {LICENSE}\n"
        "Section: luci\n"
        "Architecture: all\n"
        f"Installed-Size: {max(1, round(installed_bytes / 1024))}\n"
        f"Maintainer: {MAINTAINER}\n"
        f"Description: {DESCRIPTION}\n"
    ).encode("utf-8")

    control_tar_gz = make_tar_gz([
        ("./control", control, 0o644),
        ("./postinst", postinst, 0o755),
        ("./prerm", prerm, 0o755),
        ("./postrm", postrm, 0o755),
        ("./conffiles", conffiles, 0o644),
    ])

    outer_raw = io.BytesIO()
    with tarfile.open(fileobj=outer_raw, mode="w", format=tarfile.USTAR_FORMAT) as outer:
        add_bytes(outer, "./debian-binary", b"2.0\n", 0o644)
        add_bytes(outer, "./data.tar.gz", data_tar_gz, 0o644)
        add_bytes(outer, "./control.tar.gz", control_tar_gz, 0o644)

    filename = f"{PACKAGE}_{args.version}-r{args.release}_all.ipk"
    target = DIST / filename
    target.write_bytes(gzip_bytes(outer_raw.getvalue()))

    print(f"built {target}")
    print(f"  version: {args.version}-r{args.release}")
    print(f"  installed size: {max(1, round(installed_bytes / 1024))} KiB")
    print(f"  data.tar.gz: {len(data_tar_gz)} bytes")
    print(f"  control.tar.gz: {len(control_tar_gz)} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
