#!/usr/bin/env ucode

'use strict';

import { cursor } from 'uci';
import { stat, mkdir, writefile, open, popen } from 'fs';
import * as socket from 'socket';

function is_nan(value) {
	return value != value;
}

const RUN_DIR = '/tmp/wolhub';
const LOG_FILE = RUN_DIR + '/activity.log';

const device_id = ARGV[0] || '';
const source = (ARGV[1] || 'manual') == 'schedule' ? 'schedule' : 'manual';
const schedule_id = ARGV[2] || '';

function finish(result, code) {
	printf('%J\n', result);
	exit(code);
}

function fail(message) {
	finish({ ok: false, error: message }, 1);
}

function normalize_mac(value) {
	if (type(value) != 'string')
		return null;

	const mac = replace(uc(trim(value)), /-/g, ':');

	return match(mac, /^[0-9A-F]{2}(:[0-9A-F]{2}){5}$/) ? mac : null;
}

function valid_ipv4(value) {
	if (type(value) != 'string' || !length(value))
		return false;

	const bytes = iptoarr(trim(value));

	return bytes != null && length(bytes) == 4;
}

function valid_iface(value) {
	return type(value) == 'string' && match(value, /^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,14}$/) != null;
}

function run(command) {
	const proc = popen(command, 'r');

	if (!proc)
		return '';

	const output = proc.read('all') || '';

	proc.close();

	return output;
}

function route_iface(ip) {
	if (!valid_ipv4(ip))
		return '';

	const output = run('ip route get ' + ip + ' 2>/dev/null');
	const m = match(output, /dev\s+([A-Za-z0-9_.:@-]+)/);

	return m ? trim(m[1]) : '';
}

function iface_broadcast(iface) {
	if (!valid_iface(iface))
		return '';

	const output = run('ip -4 addr show dev ' + iface + ' 2>/dev/null');
	const m = match(output, /brd\s+([0-9.]+)/);

	return (m && valid_ipv4(m[1])) ? m[1] : '';
}

function sanitize(value) {
	return replace(replace(value == null ? '' : '' + value, /\t/g, ' '), /\r?\n/g, ' ');
}

function append_log(level, name, message) {
	mkdir(RUN_DIR);

	const info = stat(LOG_FILE);

	if (info && info.size > 131072)
		writefile(LOG_FILE, '');

	const line = time() + '\t' + level + '\t' + device_id + '\t' + sanitize(name) + '\t' + source + '\t' + sanitize(message) + '\n';
	const file = open(LOG_FILE, 'a');

	if (file) {
		file.write(line);
		file.close();
	}
}

function send_udp(payload, address, port, iface) {
	let sock = null;

	try {
		sock = socket.create(socket.AF_INET, socket.SOCK_DGRAM);
	}
	catch (e) {
		return { sent: false, error: e.message || '创建 UDP 套接字失败' };
	}

	if (!sock)
		return { sent: false, error: '创建 UDP 套接字失败' };

	let error = null;
	let sent = false;

	try {
		sock.setopt(socket.SOL_SOCKET, socket.SO_BROADCAST, true);
	}
	catch (e) { }

	if (iface && socket.SO_BINDTODEVICE != null) {
		try {
			sock.setopt(socket.SOL_SOCKET, socket.SO_BINDTODEVICE, iface);
		}
		catch (e) { }
	}

	try {
		const rc = sock.send(payload, 0, {
			family: socket.AF_INET,
			address: address,
			port: port
		});

		sent = (rc != null);
		if (!sent)
			error = sock.error() || '发送失败';
	}
	catch (e) {
		error = e.message || '发送失败';
	}

	try {
		sock.close();
	}
	catch (e) { }

	return { sent: sent, error: error };
}

function try_etherwake(mac, iface) {
	if (system('command -v etherwake >/dev/null 2>&1') != 0)
		return false;

	const command = 'etherwake -b' + (iface ? ' -i ' + iface : '') + ' ' + mac + ' >/dev/null 2>&1';

	return system(command) == 0;
}

const uci = cursor();
const device = uci.get_all('wolhub', device_id);

if (!device || device['.type'] != 'device')
	fail('设备不存在或已被删除');

const mac = normalize_mac(device.mac);

if (!mac)
	fail('MAC 地址无效，请使用 AA:BB:CC:DD:EE:FF 格式');

const name = trim(device.name || device_id);
const ip = valid_ipv4(device.ip) ? trim(device.ip) : '';

let configured_iface = valid_iface(trim(device.interface || '')) ? trim(device.interface) : '';

if (configured_iface && !stat('/sys/class/net/' + configured_iface))
	configured_iface = '';

if (!configured_iface) {
	const default_iface = trim(uci.get('wolhub', 'globals', 'default_interface') || '');

	if (valid_iface(default_iface) && stat('/sys/class/net/' + default_iface))
		configured_iface = default_iface;
}

/*
 * Prefer br-lan when no interface was explicitly configured.  Using the route
 * lookup first can pick a WAN/VPN device for an IP address and silently send
 * the magic packet out of the wrong interface.  MAC-only devices always used
 * the br-lan fallback and therefore worked; this makes IP devices behave the
 * same way, while still trying the route-selected interface as a fallback.
 */
let iface = configured_iface;

if (!iface && stat('/sys/class/net/br-lan'))
	iface = 'br-lan';

const route_iface_name = (!configured_iface && ip) ? trim(route_iface(ip)) : '';

if (!iface && route_iface_name)
	iface = route_iface_name;

const interfaces = [];

if (configured_iface) {
	push(interfaces, configured_iface);
}
else {
	if (stat('/sys/class/net/br-lan'))
		push(interfaces, 'br-lan');

	if (route_iface_name && index(interfaces, route_iface_name) == -1)
		push(interfaces, route_iface_name);
}

if (!length(interfaces))
	push(interfaces, '');

let broadcast = valid_ipv4(device.broadcast) ? trim(device.broadcast) : '';

if (!broadcast) {
	const default_broadcast = trim(uci.get('wolhub', 'globals', 'default_broadcast') || '');

	if (valid_ipv4(default_broadcast))
		broadcast = default_broadcast;
}

const primary_broadcast = broadcast || (iface ? iface_broadcast(iface) : '') || '255.255.255.255';

const defaultPort = int(uci.get('wolhub', 'globals', 'default_port') || 9);
let port = int(device.port || (is_nan(defaultPort) ? 9 : defaultPort));

if (is_nan(port) || port < 1 || port > 65535)
	port = 9;

const mac_bytes = hexdec(mac, ':');

if (!mac_bytes || length(mac_bytes) != 6)
	fail('无法解析 MAC 地址');

let payload = chr(255, 255, 255, 255, 255, 255);

for (let i = 0; i < 16; i++)
	payload = payload + mac_bytes;

const ports = [ port ];

if (port != 9)
	push(ports, 9);

let sent = 0;
let last_error = '';

for (let round = 0; round < 2; round++) {
	for (let target_iface in interfaces) {
		const target_broadcast = broadcast ||
			(target_iface ? iface_broadcast(target_iface) : '') ||
			'255.255.255.255';

		const targets = [ target_broadcast ];

		if (target_broadcast != '255.255.255.255')
			push(targets, '255.255.255.255');

		for (let target in targets) {
			for (let target_port in ports) {
				const result = send_udp(payload, target, target_port, target_iface);

				if (result.sent)
					sent++;
				else if (result.error)
					last_error = result.error;
			}
		}
	}
}

let method = 'udp';

if (sent == 0 && try_etherwake(mac, iface)) {
	sent = 1;
	method = 'etherwake';
	last_error = '';
}

const now = time();
let warning = null;

if (sent > 0) {
	const count = int(device.wake_count || 0);

	uci.set('wolhub', device_id, 'last_wake', now);
	uci.set('wolhub', device_id, 'wake_count', is_nan(count) ? 1 : count + 1);

	if (source == 'schedule' && schedule_id) {
		const schedule = uci.get_all('wolhub', schedule_id);

		if (schedule) {
			uci.set('wolhub', schedule_id, 'last_run', now);

			if (schedule.type == 'once')
				uci.set('wolhub', schedule_id, 'enabled', '0');
		}
	}

	if (uci.commit('wolhub') == null) {
		warning = '魔术包已发送，但保存唤醒记录失败';
	}
	else {
		system('chmod 600 /etc/config/wolhub 2>/dev/null');
	}
}

const message = sent > 0
	? '已发送 ' + sent + ' 个魔术包 (' + method + ')'
	: '发送失败：' + (last_error || '未知错误');

append_log(sent > 0 ? 'success' : 'error', name, message);

const result = {
	ok: sent > 0,
	device: device_id,
	name: name,
	mac: mac,
	ip: ip,
	interface: iface,
	broadcast: primary_broadcast,
	port: port,
	sent: sent,
	method: method,
	error: sent > 0 ? null : (last_error || '无法发送魔术包'),
	warning: warning
};

finish(result, sent > 0 ? 0 : 1);
