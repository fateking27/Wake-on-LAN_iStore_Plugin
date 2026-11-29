#!/usr/bin/env python3
"""Generate a standalone preview/mock.html for visual development.

LuCI parses the `'require ...';` directives and provides E(), L, rpc, view and
poll.  This script supplies small browser-side mocks so the real view code can
be rendered in a normal Chrome window without a router.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
VIEW = PROJECT / "htdocs/luci-static/resources/view/wolhub/overview-r4.js"
OUT = PROJECT / "preview/mock.html"


def view_source() -> str:
    source = VIEW.read_text(encoding="utf-8")
    source = re.sub(r"^'require [^']+';$", "", source, flags=re.M)
    source = source.replace("return view.extend({", "const WOLHUB_VIEW = view.extend({", 1)
    source = re.sub(r"\}\);\s*$", "});\nwindow.WOLHUB_VIEW = WOLHUB_VIEW;\n", source)
    return source


def sample_data() -> dict:
    import time

    now = int(time.time())
    devices = [
        {
            "id": "cfg000001", "name": "书房主机", "mac": "AA:BB:CC:11:22:33",
            "ip": "192.168.1.20", "broadcast": "", "port": 9, "interface": "br-lan",
            "detect": "auto", "tcp_port": "3389", "icon": "desktop", "notes": "Windows 11 · RTX 4070",
            "last_wake": now - 3600, "wake_count": 12, "created": 1, "last_seen": now - 5,
            "shutdown": True, "ssh_auth": "password", "ssh_user": "root", "ssh_port": 22,
            "ssh_key": "", "ssh_password_set": True, "shutdown_cmd": "systemctl poweroff",
            "status": {"state": "online", "method": "ping", "ip": "192.168.1.20", "latency": "2.4", "seen": now - 5}
        },
        {
            "id": "cfg000002", "name": "客厅电视", "mac": "AA:BB:CC:22:33:44",
            "ip": "192.168.1.31", "broadcast": "", "port": 9, "interface": "br-lan",
            "detect": "auto", "tcp_port": "", "icon": "tv", "notes": "Sony Bravia · Android TV",
            "last_wake": 0, "wake_count": 0, "created": 2, "last_seen": now - 7200,
            "status": {"state": "offline", "method": "", "ip": "192.168.1.31", "latency": "", "seen": 0}
        },
        {
            "id": "cfg000003", "name": "家庭 NAS", "mac": "AA:BB:CC:33:44:55",
            "ip": "192.168.1.10", "broadcast": "", "port": 9, "interface": "br-lan",
            "detect": "auto", "tcp_port": "5000", "icon": "nas", "notes": "4 × 8TB · RAID 5",
            "last_wake": now - 86400, "wake_count": 3, "created": 3, "last_seen": now - 42,
            "shutdown": True, "ssh_auth": "key", "ssh_user": "root", "ssh_port": 22,
            "ssh_key": "/root/.ssh/id_ed25519", "ssh_password_set": False, "shutdown_cmd": "systemctl poweroff",
            "status": {"state": "online", "method": "arp", "ip": "192.168.1.10", "latency": "", "seen": now - 42}
        },
        {
            "id": "cfg000004", "name": "地下室打印机", "mac": "AA:BB:CC:44:55:66",
            "ip": "192.168.1.51", "broadcast": "", "port": 9, "interface": "br-lan",
            "detect": "ping", "tcp_port": "", "icon": "printer", "notes": "HP LaserJet",
            "last_wake": 0, "wake_count": 0, "created": 4, "last_seen": 0,
            "status": {"state": "unknown", "method": "", "ip": "192.168.1.51", "latency": "", "seen": 0}
        },
        {
            "id": "cfg000005", "name": "卧室笔记本", "mac": "AA:BB:CC:55:66:77",
            "ip": "192.168.1.42", "broadcast": "", "port": 9, "interface": "br-lan",
            "detect": "tcp", "tcp_port": "22", "icon": "laptop", "notes": "Ubuntu · SSH",
            "last_wake": now - 1800, "wake_count": 8, "created": 5, "last_seen": now - 12,
            "status": {"state": "online", "method": "tcp", "ip": "192.168.1.42", "latency": "", "seen": now - 12}
        },
        {
            "id": "cfg000006", "name": "客厅游戏机", "mac": "AA:BB:CC:66:77:88",
            "ip": "192.168.1.60", "broadcast": "", "port": 9, "interface": "br-lan",
            "detect": "auto", "tcp_port": "", "icon": "game", "notes": "PlayStation 5",
            "last_wake": now - 172800, "wake_count": 2, "created": 6, "last_seen": now - 172800,
            "status": {"state": "offline", "method": "", "ip": "192.168.1.60", "latency": "", "seen": 0}
        },
    ]
    schedules = [
        {
            "id": "sched1", "device": "cfg000001", "name": "工作日开机", "action": "wake", "type": "weekly",
            "time": "07:30", "days": "1,2,3,4,5", "date": "", "enabled": True,
            "last_run": now - 86400, "created": 1, "device_name": "书房主机",
            "device_mac": "AA:BB:CC:11:22:33", "device_icon": "desktop"
        },
        {
            "id": "sched2", "device": "cfg000003", "name": "NAS 夜间关机", "action": "shutdown", "type": "daily",
            "time": "23:30", "days": "", "date": "", "enabled": True,
            "last_run": now - 3600, "created": 2, "device_name": "家庭 NAS",
            "device_mac": "AA:BB:CC:33:44:55", "device_icon": "nas"
        },
        {
            "id": "sched3", "device": "cfg000002", "name": "周末影院", "action": "wake", "type": "once",
            "time": "19:30", "days": "", "date": "2026-12-05", "enabled": False,
            "last_run": 0, "created": 3, "device_name": "客厅电视",
            "device_mac": "AA:BB:CC:22:33:44", "device_icon": "tv"
        },
    ]
    activity = [
        {"ts": now - 60, "level": "success", "device": "cfg000001", "name": "书房主机", "source": "manual", "message": "已发送 8 个魔术包 (udp)"},
        {"ts": now - 3600, "level": "success", "device": "cfg000003", "name": "家庭 NAS", "source": "schedule", "message": "远程关机命令已执行"},
        {"ts": now - 7200, "level": "error", "device": "cfg000002", "name": "客厅电视", "source": "schedule", "message": "发送失败：Network is unreachable"},
    ]
    return {
        "ok": True,
        "version": "1.0.2-r8",
        "devices": devices,
        "schedules": schedules,
        "settings": {"refresh_interval": 10, "default_port": 9, "default_broadcast": "255.255.255.255", "default_interface": ""},
        "stats": {"total": 6, "online": 3, "offline": 2, "unknown": 1, "schedules": 3, "active_schedules": 2, "wakes_today": 1},
        "service": {"running": True, "enabled": True, "pid": 1234},
        "activity": activity,
        "last_refresh": now - 10,
        "server_time": now,
        "needs_refresh": False,
    }


HTML = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>WOL 设备管家 · 预览</title>
<link rel="stylesheet" href="../htdocs/luci-static/resources/view/wolhub/style.css">
<style>
  body { margin: 0; background: #eef3fa; }
  #app { min-height: 100vh; }
</style>
</head>
<body>
<div id="app"></div>
<script>
const MOCK = __MOCK__;

function E(tag, attrs, children) {
  if (Array.isArray(tag)) {
    const frag = document.createDocumentFragment();
    tag.forEach(function(node) { if (node) frag.appendChild(node); });
    return frag;
  }
  const el = document.createElement(tag);
  if (attrs) {
    Object.keys(attrs).forEach(function(key) {
      const value = attrs[key];
      if (value == null) return;
      if (key === 'class') el.className = value;
      else if (key === 'style') el.style.cssText = value;
      else if (key === 'click' || key === 'input' || key === 'submit' || key === 'change') el.addEventListener(key, value);
      else if (key === 'checked' || key === 'selected' || key === 'disabled') el[key] = value;
      else if (key === 'value') el.value = value;
      else el.setAttribute(key, value);
    });
  }
  (function append(child) {
    if (child == null) return;
    if (Array.isArray(child)) { child.forEach(append); return; }
    el.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
  })(children);
  return el;
}

const _ = function(value) { return value; };
const L = {
  bind: function(fn, ctx) { return fn.bind(ctx); },
  resource: function(path) { return '../htdocs/luci-static/resources/' + path; },
  resolveDefault: function(promise, fallback) { return promise.catch(function() { return fallback; }); }
};
const view = { extend: function(definition) { return definition; } };
const poll = { add: function() {} };
const ui = {
  showModal: function(title, children) {
    const overlay = document.createElement('div');
    overlay.id = 'preview-modal';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9000;display:flex;align-items:flex-start;justify-content:center;padding:60px 20px;overflow:auto';
    const box = document.createElement('div');
    box.style.cssText = 'background:#fff;border-radius:18px;padding:22px;max-width:860px;width:100%;box-shadow:0 30px 80px rgba(15,23,42,.3)';
    const heading = document.createElement('h2');
    heading.textContent = title;
    heading.style.cssText = 'margin:0 0 18px;font-size:18px';
    box.appendChild(heading);
    (Array.isArray(children) ? children : [children]).forEach(function(child) { if (child) box.appendChild(child); });
    overlay.appendChild(box);
    overlay.addEventListener('click', function(ev) { if (ev.target === overlay) overlay.remove(); });
    document.body.appendChild(overlay);
  },
  hideModal: function() { const modal = document.getElementById('preview-modal'); if (modal) modal.remove(); },
  addNotification: function(title, content, type) { console.log('notification', title, content, type); }
};

const MOCK_RPC = {
  overview: function() { return Promise.resolve(MOCK); },
  refresh: function() { return Promise.resolve(Object.assign({}, MOCK, { last_refresh: Math.floor(Date.now()/1000) })); },
  wake: function() { return Promise.resolve({ ok: true }); },
  shutdown: function() { return Promise.resolve({ ok: true }); },
  device_add: function() { return Promise.resolve({ ok: true }); },
  device_update: function() { return Promise.resolve({ ok: true }); },
  device_delete: function() { return Promise.resolve({ ok: true }); },
  schedule_add: function() { return Promise.resolve({ ok: true }); },
  schedule_update: function() { return Promise.resolve({ ok: true }); },
  schedule_delete: function() { return Promise.resolve({ ok: true }); },
  schedule_toggle: function() { return Promise.resolve({ ok: true }); },
  settings_set: function() { return Promise.resolve({ ok: true }); },
  service_restart: function() { return Promise.resolve({ ok: true, service: MOCK.service }); },
  activity_clear: function() { return Promise.resolve({ ok: true }); }
};
const rpc = {
  declare: function(spec) {
    return function() {
      const args = Array.prototype.slice.call(arguments);
      if (MOCK_RPC[spec.method]) return MOCK_RPC[spec.method].apply(null, args);
      return Promise.resolve({ ok: true });
    };
  }
};

__VIEW__

const instance = WOLHUB_VIEW;
instance.load().then(function(data) {
  const root = instance.render(data);
  document.getElementById('app').appendChild(root);
  window.__WOLHUB_READY__ = true;

  const params = new URLSearchParams(location.search);
  const modal = params.get('modal');
  if (modal === 'device') {
    instance.openDeviceModal(null);
    if (params.get('advanced')) document.querySelectorAll('details').forEach(function(item) { item.open = true; });
  }
  if (modal === 'schedule') instance.openScheduleModal(null, MOCK.devices[0].id);
  if (modal === 'delete') instance.handleDeleteDevice(MOCK.devices[0]);

  if (params.get('selftest')) {
    (async function() {
      try {
        instance.openDeviceModal(null);
        let modalBox = document.querySelector('#preview-modal');
        let form = modalBox.querySelector('form');
        form.querySelector('input[placeholder="例如：书房电脑"]').value = 'Selftest PC';
        form.querySelector('input[placeholder="AA:BB:CC:DD:EE:FF"]').value = 'AA:BB:CC:00:11:22';
        const authSelect = Array.from(form.querySelectorAll('select')).find(function(select) {
          return Array.from(select.options).some(function(opt) { return opt.value === 'password'; });
        });
        authSelect.value = 'password';
        authSelect.dispatchEvent(new Event('change', { bubbles: true }));
        const passwordInput = form.querySelector('input[type="password"]');
        if (!passwordInput || passwordInput.offsetParent === null) throw new Error('password field not visible');
        passwordInput.value = 'selftest-secret';
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        await new Promise(function(resolve) { setTimeout(resolve, 400); });
        if (document.querySelector('#preview-modal')) throw new Error('device modal did not close');

        instance.openScheduleModal(null, MOCK.devices[0].id);
        modalBox = document.querySelector('#preview-modal');
        form = modalBox.querySelector('form');
        const actionSelect = Array.from(form.querySelectorAll('select')).find(function(select) {
          return Array.from(select.options).some(function(opt) { return opt.value === 'shutdown'; });
        });
        actionSelect.value = 'shutdown';
        actionSelect.dispatchEvent(new Event('change', { bubbles: true }));
        form.querySelector('input[type="time"]').value = '08:15';
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        await new Promise(function(resolve) { setTimeout(resolve, 400); });
        if (document.querySelector('#preview-modal')) throw new Error('schedule modal did not close');

        await instance.handleWake(MOCK.devices[0]);
        if (!document.querySelector('.wh-toast')) throw new Error('wake toast missing');

        instance.handleShutdown(MOCK.devices[0]);
        if (!document.querySelector('#preview-modal')) throw new Error('shutdown confirm missing');
        ui.hideModal();

        document.title = 'SELFTEST OK';
      }
      catch (e) {
        document.title = 'SELFTEST FAIL: ' + e.message;
      }
    })();
  }
});
</script>
</body>
</html>
"""


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        HTML.replace("__MOCK__", json.dumps(sample_data(), ensure_ascii=False, indent=2))
            .replace("__VIEW__", view_source()),
        encoding="utf-8",
        newline="\n",
    )
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
