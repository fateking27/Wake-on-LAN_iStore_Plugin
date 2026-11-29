# WOL Hub - LuCI application for iStoreOS / OpenWrt
#
# Build inside an OpenWrt / iStoreOS buildroot or SDK:
#   cp -a luci-app-wolhub <sdk>/feeds/luci/applications/
#   ./scripts/feeds update -a && ./scripts/feeds install -a
#   make package/luci-app-wolhub/compile V=s
#
# A standalone, architecture independent IPK can also be produced with:
#   python3 scripts/build-ipk.py
#
# This is free software, licensed under the MIT License.

include $(TOPDIR)/rules.mk

LUCI_NAME:=luci-app-wolhub
LUCI_TITLE:=WOL Hub - LAN Wake-on-LAN manager
LUCI_DESCRIPTION:=Card based LAN device manager with online detection, remote wake, SSH key/password shutdown and scheduled wake-up or shutdown.
LUCI_DEPENDS:=+luci-base +rpcd +rpcd-mod-ucode +ucode +ucode-mod-fs +ucode-mod-socket +ucode-mod-uci +procd +openssh-client +sshpass
LUCI_PKGARCH:=all
# Keep the modern CSS/JS intact; the LuCI minifiers are conservative.
LUCI_MINIFY_CSS:=0
LUCI_MINIFY_JS:=0

PKG_NAME:=luci-app-wolhub
PKG_VERSION:=1.0.2
PKG_RELEASE:=8
PKG_LICENSE:=MIT
PKG_MAINTAINER:=WOL Hub contributors
LUCI_MAINTAINER:=WOL Hub contributors

define Package/luci-app-wolhub/conffiles
/etc/config/wolhub
endef

define Package/luci-app-wolhub/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0
if ! grep -q 'option ssh_password' /etc/config/wolhub 2>/dev/null; then
	chmod 644 /etc/config/wolhub 2>/dev/null
fi
/etc/init.d/wolhub enable
/etc/init.d/wolhub restart
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd restart
rm -f /tmp/luci-indexcache.*
rm -rf /tmp/luci-modulecache
exit 0
endef

define Package/luci-app-wolhub/prerm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0
[ "$$1" = "upgrade" ] || /etc/init.d/wolhub stop
exit 0
endef

define Package/luci-app-wolhub/postrm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0
rm -rf /tmp/wolhub /var/run/wolhub.pid
rm -f /tmp/luci-indexcache.*
rm -rf /tmp/luci-modulecache
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd restart
exit 0
endef

include ../../luci.mk
