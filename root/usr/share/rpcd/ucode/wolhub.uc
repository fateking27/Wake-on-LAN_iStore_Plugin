#!/usr/bin/env ucode

'use strict';

import { cursor } from 'uci';
import { readfile, writefile, mkdir, stat, rename, popen, open } from 'fs';

function is_nan(value) {
	return value != value;
}

const CONFIG = 'wolhub';
const RUN_DIR = '/tmp/wolhub';
const STATE_FILE = RUN_DIR + '/state.json';
const STATUS_FILE = RUN_DIR + '/status.tsv';
const ACTIVITY_FILE = RUN_DIR + '/activity.log';

let VERSION = '1.0.2-r8';

try {
	const version_file = readfile('/usr/share/wolhub/version');

	if (version_file)
		VERSION = trim(version_file);
}
catch (e) { }

const ICONS = {
	desktop: true, laptop: true, tv: true, nas: true, server: true,
	phone: true, printer: true, router: true, game: true, other: true
};

const DETECT = { auto: true, ping: true, arp: true, tcp: true };
const TYPES = { daily: true, weekly: true, once: true };
const ACTIONS = { wake: true, shutdown: true };

const uci = cursor();

function ensure_dir() {
	mkdir(RUN_DIR);
}

function num(value, fallback) {
	const n = int(value);

	return is_nan(n) ? fallback : n;
}

function clean(value, maxlen) {
	if (value == null)
		return '';

	let s = replace(replace('' + value, /\r/g, ' '), /\n/g, ' ');

	s = trim(s);

	if (maxlen && length(s) > maxlen)
		return null;

	return s;
}

function error(message) {
	return { ok: false, error: message };
}

function normalize_mac(value) {
	if (type(value) != 'string')
		return null;

	const mac = uc(replace(trim(value), /-/g, ':'));

	return match(mac, /^[0-9A-F]{2}(:[0-9A-F]{2}){5}$/) ? mac : null;
}

function valid_ipv4(value) {
	if (type(value) != 'string' || !length(value))
		return false;

	const bytes = iptoarr(trim(value));

	return bytes != null && length(bytes) == 4;
}

function valid_port(value) {
	const port = int(value);

	return !is_nan(port) && port >= 1 && port <= 65535;
}

function valid_iface(value) {
	return type(value) == 'string' && match(value, /^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,14}$/) != null;
}

function valid_ssh_user(value) {
	return type(value) == 'string' && match(value, /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,31}$/) != null;
}

function valid_key_path(value) {
	return type(value) == 'string' && length(value) <= 200 && match(value, /^\/[^ ]+$/) != null;
}

function valid_shutdown_cmd(value) {
	return type(value) == 'string' && length(value) > 0 && length(value) <= 200;
}

function valid_ssh_auth(value) {
	return value == 'key' || value == 'password';
}

function clean_password(value, maxlen) {
	if (value == null)
		return '';

	const s = replace(replace('' + value, /\r/g, ''), /\n/g, '');

	return length(s) > maxlen ? null : s;
}

/*
 * The 1.0.1 frontend used a shorter positional RPC argument list.  Browsers
 * may keep that JavaScript cached after a package upgrade, which shifts the
 * SSH fields by two positions and makes every save fail validation.  Accept
 * the old order as well so an upgrade never locks users out of their data.
 */
function normalize_device_args(args) {
	if (args.ssh_password != null)
		return;

	if (valid_ssh_auth(args.ssh_auth) && !valid_port(args.ssh_user))
		return;

	if (!valid_ssh_auth(args.ssh_auth) || (valid_port(args.ssh_user) && !valid_port(args.ssh_port))) {
		const old_user = args.ssh_auth;
		const old_port = args.ssh_user;
		const old_key = args.ssh_port;
		const old_cmd = args.ssh_key;

		args.ssh_auth = 'key';
		args.ssh_user = old_user;
		args.ssh_port = old_port;
		args.ssh_key = old_key;
		args.shutdown_cmd = old_cmd;
		args.ssh_password = '';
	}
}

function normalize_schedule_args(args) {
	if (args.action == null || ACTIONS[args.action] || !TYPES[args.action])
		return;

	const old_type = args.action;
	const old_time = args.type;
	const old_days = args.time;
	const old_date = args.days;
	const old_enabled = args.date;

	args.action = 'wake';
	args.type = old_type;
	args.time = old_time;
	args.days = old_days;
	args.date = old_date;
	args.enabled = old_enabled;
}

function valid_time(value) {
	return type(value) == 'string' && match(value, /^([01][0-9]|2[0-3]):[0-5][0-9]$/) != null;
}

function valid_date(value) {
	const m = match(value == null ? '' : '' + value, /^(\d{4})-(\d{2})-(\d{2})$/);

	if (!m)
		return false;

	const year = int(m[1]);
	const month = int(m[2]);
	const day = int(m[3]);

	if (month < 1 || month > 12 || day < 1 || day > 31)
		return false;

	const leap = ((year % 4 == 0) && (year % 100 != 0)) || (year % 400 == 0);
	const days = [ 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31 ];

	return day <= days[month - 1];
}

function boolish(value) {
	return value === true || value == 1 || value == '1' || value == 'true' ||
		value == 'on' || value == 'yes' || value == 'enabled';
}

function normalize_days(value) {
	const seen = {};
	const result = [];

	for (let item in split(value == null ? '' : '' + value, ',')) {
		item = trim(item);

		if (!match(item, /^[0-6]$/))
			return null;

		if (!seen[item]) {
			seen[item] = true;
			push(result, item);
		}
	}

	return length(result) ? result : null;
}

function shellquote(value) {
	return "'" + replace('' + value, /'/g, "'\\''") + "'";
}

function sanitize_log(value) {
	return replace(replace(value == null ? '' : '' + value, /\t/g, ' '), /\r?\n/g, ' ');
}

function read_json(path, fallback) {
	try {
		const raw = readfile(path);

		return raw ? json(raw) : fallback;
	}
	catch (e) {
		return fallback;
	}
}

function write_json(path, value) {
	const temp = path + '.tmp';

	writefile(temp, value);
	rename(temp, path);
}

function load_config() {
	try {
		uci.load(CONFIG);
	}
	catch (e) { }
}

function protect_config() {
	let has_password = false;

	uci.foreach(CONFIG, 'device', function(section) {
		if (length(section.ssh_password || ''))
			has_password = true;
	});

	/* Keep the historical 0644 mode for configurations without secrets; only
	 * restrict the file when a target SSH password is actually stored. */
	system('chmod ' + (has_password ? '600' : '644') + ' /etc/config/wolhub 2>/dev/null');
}

/*
 * Explicitly save the cursor changes before committing.  Some ucode/libuci
 * combinations only commit delta records, so a plain commit() can silently
 * rewrite the config file without the newly added sections.  Saving first
 * makes the staged changes part of the delta that commit() applies.
 */
function commit_config() {
	/* Best effort: if the delta directory is unavailable, commit() may still
	 * apply the in-memory changes directly. */
	uci.save(CONFIG);

	if (!uci.commit(CONFIG))
		return uci.error() || '保存配置失败';

	return null;
}

function log_event(level, device_id, device_name, source, message) {
	ensure_dir();

	const info = stat(ACTIVITY_FILE);

	if (info && info.size > 131072)
		writefile(ACTIVITY_FILE, '');

	const line = time() + '\t' + level + '\t' + sanitize_log(device_id) + '\t' + sanitize_log(device_name) + '\t' + sanitize_log(source) + '\t' + sanitize_log(message) + '\n';
	const file = open(ACTIVITY_FILE, 'a');

	if (file) {
		file.write(line);
		file.close();
	}
}

function read_activity(limit) {
	const raw = readfile(ACTIVITY_FILE) || '';
	const lines = split(raw, '\n');
	const result = [];

	for (let i = length(lines) - 1; i >= 0 && length(result) < limit; i--) {
		const line = trim(lines[i]);

		if (!line)
			continue;

		const fields = split(line, '\t');

		if (length(fields) < 6)
			continue;

		push(result, {
			ts: num(fields[0], 0),
			level: fields[1],
			device: fields[2],
			name: fields[3],
			source: fields[4],
			message: fields[5]
		});
	}

	return result;
}

function read_status() {
	const result = { ts: 0, map: {} };
	const raw = readfile(STATUS_FILE);

	if (!raw)
		return result;

	for (let line in split(raw, '\n')) {
		if (!length(line))
			continue;

		if (substr(line, 0, 1) == '@') {
			result.ts = num(substr(line, 1), 0);
			continue;
		}

		const fields = split(line, '\t');

		if (length(fields) < 6)
			continue;

		result.map[fields[0]] = {
			state: fields[1] || 'unknown',
			method: fields[2] || '',
			ip: fields[3] || '',
			latency: fields[4] || '',
			seen: num(fields[5], 0)
		};
	}

	return result;
}

function refresh_status() {
	ensure_dir();

	const info = stat(STATUS_FILE);
	const now = time();

	if (info && (now - info.mtime) < 2)
		return read_status();

	const proc = popen('/bin/sh /usr/libexec/wolhub/status.sh 2>/dev/null', 'r');

	if (!proc)
		return read_status();

	const raw = proc.read('all') || '';

	proc.close();

	if (!length(raw) || substr(raw, 0, 1) != '@')
		return read_status();

	const temp = STATUS_FILE + '.tmp';

	writefile(temp, raw);
	rename(temp, STATUS_FILE);

	return read_status();
}

function runtime_state() {
	const state = read_json(STATE_FILE, {});

	if (!state.devices)
		state.devices = {};

	return state;
}

function get_devices(status_map, remember) {
	const state = runtime_state();
	const devices = [];
	let changed = false;

	uci.foreach(CONFIG, 'device', function(section) {
		const id = section['.name'];
		const cached = status_map[id];
		const status = cached ? {
			state: cached.state,
			method: cached.method,
			ip: cached.ip || section.ip || '',
			latency: cached.latency || '',
			seen: cached.seen || 0
		} : {
			state: 'unknown',
			method: '',
			ip: section.ip || '',
			latency: '',
			seen: 0
		};

		let last_seen = num(state.devices[id] ? state.devices[id].last_seen : null, 0);

		if (status.state == 'online' && status.seen) {
			if (last_seen != status.seen) {
				state.devices[id] = { last_seen: status.seen };
				last_seen = status.seen;
				changed = true;
			}
		}

		const icon = ICONS[section.icon] ? section.icon : 'desktop';
		const detect = DETECT[section.detect] ? section.detect : 'auto';
		const port = valid_port(section.port) ? int(section.port) : 9;
		const ssh_auth = section.ssh_auth == 'password' ? 'password' : 'key';

		push(devices, {
			id: id,
			name: section.name || id,
			mac: section.mac || '',
			ip: section.ip || '',
			broadcast: section.broadcast || '',
			port: port,
			interface: section.interface || '',
			detect: detect,
			tcp_port: section.tcp_port || '',
			icon: icon,
			notes: section.notes || '',
			shutdown: boolish(section.shutdown),
			ssh_auth: ssh_auth,
			ssh_user: section.ssh_user || 'root',
			ssh_port: valid_port(section.ssh_port) ? int(section.ssh_port) : 22,
			ssh_key: section.ssh_key || '',
			ssh_password_set: length(section.ssh_password || '') > 0,
			shutdown_cmd: section.shutdown_cmd || 'systemctl poweroff',
			last_wake: num(section.last_wake, 0),
			wake_count: num(section.wake_count, 0),
			created: num(section.created, 0),
			last_seen: last_seen,
			status: status
		});
	});

	if (remember && changed)
		write_json(STATE_FILE, state);

	return devices;
}

function get_schedules() {
	const devices = {};
	const schedules = [];

	for (let d in get_devices({}, false))
		devices[d.id] = d;

	uci.foreach(CONFIG, 'schedule', function(section) {
		const device = devices[section.device] || null;

		push(schedules, {
			id: section['.name'],
			device: section.device || '',
			name: section.name || '',
			action: ACTIONS[section.action] ? section.action : 'wake',
			type: TYPES[section.type] ? section.type : 'weekly',
			time: section.time || '07:00',
			days: section.days || '',
			date: section.date || '',
			enabled: boolish(section.enabled),
			last_run: num(section.last_run, 0),
			created: num(section.created, 0),
			device_name: device ? device.name : '',
			device_mac: device ? device.mac : '',
			device_icon: device ? device.icon : 'other'
		});
	});

	return schedules;
}

function get_settings() {
	return {
		refresh_interval: max(5, min(120, num(uci.get(CONFIG, 'globals', 'refresh_interval'), 10))),
		default_port: valid_port(uci.get(CONFIG, 'globals', 'default_port')) ? int(uci.get(CONFIG, 'globals', 'default_port')) : 9,
		default_broadcast: uci.get(CONFIG, 'globals', 'default_broadcast') || '',
		default_interface: uci.get(CONFIG, 'globals', 'default_interface') || ''
	};
}

function make_stats(devices, schedules, activity) {
	let online = 0;
	let offline = 0;
	let unknown = 0;

	for (let device in devices) {
		switch (device.status.state) {
		case 'online': online++; break;
		case 'offline': offline++; break;
		default: unknown++; break;
		}
	}

	let active = 0;

	for (let schedule in schedules) {
		if (schedule.enabled)
			active++;
	}

	const now = time();
	const lt = localtime(now);
	const start = now - (lt.hour * 3600 + lt.min * 60 + lt.sec);
	let wakes = 0;

	for (let event in activity) {
		if (event.ts >= start && event.level == 'success' && match(event.message, /^已发送/))
			wakes++;
	}

	return {
		total: length(devices),
		online: online,
		offline: offline,
		unknown: unknown,
		schedules: length(schedules),
		active_schedules: active,
		wakes_today: wakes
	};
}

function service_info() {
	const pid = num(readfile('/var/run/wolhub.pid') || 0, 0);
	let running = false;

	if (pid > 0 && stat('/proc/' + pid))
		running = true;

	const enabled = system('/etc/init.d/wolhub enabled >/dev/null 2>&1') == 0;

	return { running: running, enabled: enabled, pid: pid };
}

function overview() {
	load_config();
	ensure_dir();

	const status = read_status();
	const devices = get_devices(status.map, true);
	const schedules = get_schedules();
	const activity = read_activity(8);
	const settings = get_settings();

	return {
		ok: true,
		version: VERSION,
		devices: devices,
		schedules: schedules,
		settings: settings,
		stats: make_stats(devices, schedules, read_activity(200)),
		service: service_info(),
		activity: activity,
		last_refresh: status.ts,
		server_time: time(),
		needs_refresh: !status.ts || (time() - status.ts) >= 15
	};
}

function refresh() {
	load_config();
	ensure_dir();

	const status = refresh_status();
	const devices = get_devices(status.map, true);
	const schedules = get_schedules();
	const activity = read_activity(8);

	return {
		ok: true,
		devices: devices,
		schedules: schedules,
		stats: make_stats(devices, schedules, read_activity(200)),
		service: service_info(),
		activity: activity,
		last_refresh: status.ts,
		server_time: time()
	};
}

function device_exists(id) {
	return uci.get(CONFIG, id) == 'device';
}

function device_add(request) {
	load_config();

	const args = request.args || {};
	normalize_device_args(args);

	const name = clean(args.name, 64);
	const mac = normalize_mac(args.mac);
	const ip = clean(args.ip, 45);
	const broadcast = clean(args.broadcast, 45);
	const iface = clean(args.interface, 15);
	const tcpPort = clean(args.tcp_port, 5);
	const notes = clean(args.notes, 200);
	const icon = ICONS[args.icon] ? args.icon : 'desktop';
	const detect = DETECT[args.detect] ? args.detect : 'auto';
	const shutdown = boolish(args.shutdown);
	const sshAuth = valid_ssh_auth(args.ssh_auth) ? args.ssh_auth : 'key';
	const sshUser = clean(args.ssh_user, 32) || 'root';
	const sshPort = args.ssh_port ? int(args.ssh_port) : 22;
	const sshKey = clean(args.ssh_key, 200);
	const sshPassword = clean_password(args.ssh_password, 256);
	const shutdownCmd = clean(args.shutdown_cmd, 200) || 'systemctl poweroff';

	if (name == null)
		return error('设备名称不能超过 64 个字符');
	if (!name)
		return error('请输入设备名称');
	if (!mac)
		return error('MAC 地址格式不正确，请使用 AA:BB:CC:DD:EE:FF');
	if (ip == null || broadcast == null || iface == null || tcpPort == null || notes == null)
		return error('输入内容过长');
	if (length(ip) && !valid_ipv4(ip))
		return error('IP 地址格式不正确');
	if (length(broadcast) && !valid_ipv4(broadcast))
		return error('广播地址格式不正确');
	if (!valid_port(args.port || 9))
		return error('端口必须在 1-65535 之间');
	if (length(iface) && !valid_iface(iface))
		return error('网络接口名称不正确');
	if (length(tcpPort) && !valid_port(tcpPort))
		return error('TCP 检测端口必须在 1-65535 之间');
	if (!valid_ssh_user(sshUser))
		return error('SSH 用户名格式不正确');
	if (!valid_port(sshPort))
		return error('SSH 端口必须在 1-65535 之间');
	if (sshKey == null || (length(sshKey) && !valid_key_path(sshKey)))
		return error('SSH 私钥路径必须是绝对路径');
	if (sshPassword == null)
		return error('SSH 密码不能超过 256 个字符');
	if (sshAuth == 'password' && !length(sshPassword))
		return error('使用密码登录时请输入 SSH 密码');
	if (shutdownCmd == null || !valid_shutdown_cmd(shutdownCmd))
		return error('关机命令不能为空，且不能超过 200 个字符');

	let duplicate = false;

	uci.foreach(CONFIG, 'device', function(section) {
		if (normalize_mac(section.mac) == mac)
			duplicate = true;
	});

	if (duplicate)
		return error('该 MAC 地址已经添加过了');

	const id = uci.add(CONFIG, 'device');

	if (!id)
		return error('创建设备失败');

	uci.set(CONFIG, id, 'name', name);
	uci.set(CONFIG, id, 'mac', mac);
	uci.set(CONFIG, id, 'ip', ip);
	uci.set(CONFIG, id, 'broadcast', broadcast);
	uci.set(CONFIG, id, 'port', int(args.port || 9));
	uci.set(CONFIG, id, 'interface', iface);
	uci.set(CONFIG, id, 'detect', detect);
	uci.set(CONFIG, id, 'tcp_port', tcpPort);
	uci.set(CONFIG, id, 'icon', icon);
	uci.set(CONFIG, id, 'notes', notes);
	uci.set(CONFIG, id, 'shutdown', shutdown ? '1' : '0');
	uci.set(CONFIG, id, 'ssh_user', sshUser);
	uci.set(CONFIG, id, 'ssh_port', sshPort);
	uci.set(CONFIG, id, 'ssh_key', sshKey);
	uci.set(CONFIG, id, 'shutdown_cmd', shutdownCmd);
	uci.set(CONFIG, id, 'created', time());

	/*
	 * Only add the new authentication options for password auth.  Writing an
	 * empty ssh_password option is not equivalent to keeping it absent: libuci
	 * treats an empty value as a delete request, which can leave a remove
	 * delta for a non-existent option and make the following commit fail.
	 */
	if (sshAuth == 'password') {
		uci.set(CONFIG, id, 'ssh_auth', 'password');
		uci.set(CONFIG, id, 'ssh_password', sshPassword);
	}
	uci.set(CONFIG, id, 'last_wake', 0);
	uci.set(CONFIG, id, 'wake_count', 0);

	const commit_error = commit_config();

	if (commit_error)
		return error(commit_error);

	protect_config();
	log_event('info', id, name, 'manual', '添加设备');

	return { ok: true, id: id, message: '设备已添加' };
}

function device_update(request) {
	load_config();

	const args = request.args || {};
	normalize_device_args(args);

	const id = args.id || '';

	if (!device_exists(id))
		return error('设备不存在');

	const section = uci.get_all(CONFIG, id) || {};
	const name = args.name != null ? clean(args.name, 64) : (section.name || '');
	const mac = args.mac != null ? normalize_mac(args.mac) : normalize_mac(section.mac);
	const ip = args.ip != null ? clean(args.ip, 45) : (section.ip || '');
	const broadcast = args.broadcast != null ? clean(args.broadcast, 45) : (section.broadcast || '');
	const iface = args.interface != null ? clean(args.interface, 15) : (section.interface || '');
	const tcpPort = args.tcp_port != null ? clean(args.tcp_port, 5) : (section.tcp_port || '');
	const notes = args.notes != null ? clean(args.notes, 200) : (section.notes || '');
	const icon = args.icon != null ? (ICONS[args.icon] ? args.icon : 'desktop') : (section.icon || 'desktop');
	const detect = args.detect != null ? (DETECT[args.detect] ? args.detect : 'auto') : (section.detect || 'auto');
	const port = args.port != null ? int(args.port) : num(section.port, 9);
	const shutdown = args.shutdown != null ? boolish(args.shutdown) : boolish(section.shutdown);
	const sshAuth = args.ssh_auth != null
		? (valid_ssh_auth(args.ssh_auth) ? args.ssh_auth : 'key')
		: (section.ssh_auth == 'password' ? 'password' : 'key');
	const sshUser = args.ssh_user != null ? (clean(args.ssh_user, 32) || 'root') : (section.ssh_user || 'root');
	const sshPort = args.ssh_port != null ? int(args.ssh_port) : (valid_port(section.ssh_port) ? int(section.ssh_port) : 22);
	const sshKey = args.ssh_key != null ? clean(args.ssh_key, 200) : (section.ssh_key || '');
	let sshPassword = args.ssh_password != null ? clean_password(args.ssh_password, 256) : (section.ssh_password || '');
	const shutdownCmd = args.shutdown_cmd != null ? clean(args.shutdown_cmd, 200) : (section.shutdown_cmd || 'systemctl poweroff');

	if (sshAuth == 'key')
		sshPassword = '';
	else if (sshPassword != null && !length(sshPassword))
		sshPassword = section.ssh_password || '';

	if (name == null)
		return error('设备名称不能超过 64 个字符');
	if (!name)
		return error('请输入设备名称');
	if (!mac)
		return error('MAC 地址格式不正确，请使用 AA:BB:CC:DD:EE:FF');
	if (ip == null || broadcast == null || iface == null || tcpPort == null || notes == null)
		return error('输入内容过长');
	if (length(ip) && !valid_ipv4(ip))
		return error('IP 地址格式不正确');
	if (length(broadcast) && !valid_ipv4(broadcast))
		return error('广播地址格式不正确');
	if (!valid_port(port))
		return error('端口必须在 1-65535 之间');
	if (length(iface) && !valid_iface(iface))
		return error('网络接口名称不正确');
	if (length(tcpPort) && !valid_port(tcpPort))
		return error('TCP 检测端口必须在 1-65535 之间');
	if (!valid_ssh_user(sshUser))
		return error('SSH 用户名格式不正确');
	if (!valid_port(sshPort))
		return error('SSH 端口必须在 1-65535 之间');
	if (sshKey == null || (length(sshKey) && !valid_key_path(sshKey)))
		return error('SSH 私钥路径必须是绝对路径');
	if (sshPassword == null)
		return error('SSH 密码不能超过 256 个字符');
	if (sshAuth == 'password' && !length(sshPassword))
		return error('使用密码登录时请输入 SSH 密码');
	if (shutdownCmd == null || !valid_shutdown_cmd(shutdownCmd))
		return error('关机命令不能为空，且不能超过 200 个字符');

	let duplicate = false;

	uci.foreach(CONFIG, 'device', function(other) {
		if (other['.name'] != id && normalize_mac(other.mac) == mac)
			duplicate = true;
	});

	if (duplicate)
		return error('该 MAC 地址已经添加过了');

	uci.set(CONFIG, id, 'name', name);
	uci.set(CONFIG, id, 'mac', mac);
	uci.set(CONFIG, id, 'ip', ip);
	uci.set(CONFIG, id, 'broadcast', broadcast);
	uci.set(CONFIG, id, 'port', port);
	uci.set(CONFIG, id, 'interface', iface);
	uci.set(CONFIG, id, 'detect', detect);
	uci.set(CONFIG, id, 'tcp_port', tcpPort);
	uci.set(CONFIG, id, 'icon', icon);
	uci.set(CONFIG, id, 'notes', notes);
	uci.set(CONFIG, id, 'shutdown', shutdown ? '1' : '0');
	uci.set(CONFIG, id, 'ssh_user', sshUser);
	uci.set(CONFIG, id, 'ssh_port', sshPort);
	uci.set(CONFIG, id, 'ssh_key', sshKey);
	uci.set(CONFIG, id, 'shutdown_cmd', shutdownCmd);

	if (sshAuth == 'password') {
		uci.set(CONFIG, id, 'ssh_auth', 'password');
		uci.set(CONFIG, id, 'ssh_password', sshPassword);
	}
	else {
		/* Switching back to key auth must remove a previously saved secret.
		 * Do not write empty options: libuci interprets empty values as deletes. */
		if (section.ssh_auth != null)
			uci.delete(CONFIG, id, 'ssh_auth');
		if (section.ssh_password != null)
			uci.delete(CONFIG, id, 'ssh_password');
	}

	const commit_error = commit_config();

	if (commit_error)
		return error(commit_error);

	protect_config();
	log_event('info', id, name, 'manual', '更新设备');

	return { ok: true, id: id, message: '设备已保存' };
}

function device_delete(request) {
	load_config();
	ensure_dir();

	const id = (request.args || {}).id || '';

	if (!device_exists(id))
		return error('设备不存在');

	const section = uci.get_all(CONFIG, id) || {};
	const name = section.name || id;
	const schedules = [];

	uci.foreach(CONFIG, 'schedule', function(schedule) {
		if (schedule.device == id)
			push(schedules, schedule['.name']);
	});

	for (let schedule_id in schedules)
		uci.delete(CONFIG, schedule_id);

	uci.delete(CONFIG, id);

	const commit_error = commit_config();

	if (commit_error)
		return error(commit_error);

	protect_config();
	const state = runtime_state();

	if (state.devices[id])
		state.devices[id] = null;

	write_json(STATE_FILE, state);

	log_event('info', id, name, 'manual',
		schedules.length ? '删除设备及 ' + schedules.length + ' 个定时任务' : '删除设备');

	return { ok: true, message: '设备已删除', removed_schedules: length(schedules) };
}

function wake(request) {
	load_config();

	const id = (request.args || {}).id || '';

	if (!device_exists(id))
		return error('设备不存在');

	const proc = popen('/usr/bin/ucode /usr/libexec/wolhub/wake.uc ' + shellquote(id) + ' manual', 'r');

	if (!proc)
		return error('无法启动唤醒程序');

	const output = proc.read('all') || '';

	proc.close();

	const lines = split(trim(output), '\n');
	const last = lines[length(lines) - 1] || '';

	try {
		const result = json(last);

		return result;
	}
	catch (e) {
		return error('唤醒失败：' + (trim(output) || '唤醒程序没有返回结果'));
	}
}

function shutdown_device(request) {
	load_config();
	ensure_dir();

	const id = (request.args || {}).id || '';

	if (!device_exists(id))
		return error('设备不存在');

	const proc = popen('/bin/sh /usr/libexec/wolhub/shutdown.sh ' + shellquote(id) + ' manual 2>&1', 'r');

	if (!proc)
		return error('无法启动关机程序');

	const output = proc.read('all') || '';
	const rc = proc.close();
	const detail = trim(output);

	if (rc == 0)
		return { ok: true, message: '远程关机命令已执行', output: substr(detail, 0, 500) };

	return { ok: false, error: detail || '远程关机失败', output: substr(detail, 0, 500) };
}

function shutdown_target_error(device_id) {
	const device = uci.get_all(CONFIG, device_id) || {};

	if (!boolish(device.shutdown))
		return '该设备未启用远程关机，请先在设备设置中开启';
	if (!valid_ipv4(device.ip || ''))
		return '定时关机需要为设备填写有效的 IP 地址';
	if (device.ssh_auth == 'password' && !length(device.ssh_password || ''))
		return '该设备使用密码登录，但没有保存 SSH 密码';

	return null;
}

function schedule_add(request) {
	load_config();

	const args = request.args || {};
	normalize_schedule_args(args);

	const device = args.device || '';
	const name = clean(args.name, 64);
	const action = ACTIONS[args.action] ? args.action : 'wake';
	const type = TYPES[args.type] ? args.type : 'weekly';
	const timeValue = clean(args.time, 5);
	const date = clean(args.date, 10);
	const enabled = boolish(args.enabled);
	const days = normalize_days(args.days);

	if (!device_exists(device))
		return error('请选择有效设备');
	if (!valid_time(timeValue))
		return error('时间格式不正确，请使用 HH:MM');
	if (type == 'weekly' && !days)
		return error('请至少选择一个星期');
	if (type == 'once' && !valid_date(date))
		return error('日期格式不正确，请使用 YYYY-MM-DD');
	if (name == null)
		return error('任务名称不能超过 64 个字符');
	if (action == 'shutdown') {
		const target_error = shutdown_target_error(device);

		if (target_error)
			return error(target_error);
	}

	const id = uci.add(CONFIG, 'schedule');

	if (!id)
		return error('创建定时任务失败');

	uci.set(CONFIG, id, 'device', device);
	uci.set(CONFIG, id, 'name', name);
	uci.set(CONFIG, id, 'action', action);
	uci.set(CONFIG, id, 'type', type);
	uci.set(CONFIG, id, 'time', timeValue);
	uci.set(CONFIG, id, 'days', type == 'weekly' ? join(',', days) : '');
	uci.set(CONFIG, id, 'date', type == 'once' ? date : '');
	uci.set(CONFIG, id, 'enabled', enabled ? '1' : '0');
	uci.set(CONFIG, id, 'last_run', 0);
	uci.set(CONFIG, id, 'created', time());

	const commit_error = commit_config();

	if (commit_error)
		return error(commit_error);

	protect_config();
	const section = uci.get_all(CONFIG, device) || {};

	log_event('info', device, section.name || device, 'manual', '添加定时任务');

	return { ok: true, id: id, message: '定时任务已添加' };
}

function schedule_update(request) {
	load_config();

	const args = request.args || {};
	normalize_schedule_args(args);

	const id = args.id || '';
	const section = uci.get_all(CONFIG, id);

	if (!section || section['.type'] != 'schedule')
		return error('定时任务不存在');

	const device = args.device != null ? args.device : (section.device || '');
	const name = args.name != null ? clean(args.name, 64) : (section.name || '');
	const action = args.action != null
		? (ACTIONS[args.action] ? args.action : 'wake')
		: (ACTIONS[section.action] ? section.action : 'wake');
	const type = args.type != null ? (TYPES[args.type] ? args.type : 'weekly') : (section.type || 'weekly');
	const timeValue = args.time != null ? clean(args.time, 5) : (section.time || '');
	const date = args.date != null ? clean(args.date, 10) : (section.date || '');
	const enabled = args.enabled != null ? boolish(args.enabled) : boolish(section.enabled);
	const days = args.days != null ? normalize_days(args.days) : normalize_days(section.days);

	if (!device_exists(device))
		return error('请选择有效设备');
	if (!valid_time(timeValue))
		return error('时间格式不正确，请使用 HH:MM');
	if (type == 'weekly' && !days)
		return error('请至少选择一个星期');
	if (type == 'once' && !valid_date(date))
		return error('日期格式不正确，请使用 YYYY-MM-DD');
	if (name == null)
		return error('任务名称不能超过 64 个字符');
	if (action == 'shutdown') {
		const target_error = shutdown_target_error(device);

		if (target_error)
			return error(target_error);
	}

	uci.set(CONFIG, id, 'device', device);
	uci.set(CONFIG, id, 'name', name);
	uci.set(CONFIG, id, 'action', action);
	uci.set(CONFIG, id, 'type', type);
	uci.set(CONFIG, id, 'time', timeValue);
	uci.set(CONFIG, id, 'days', type == 'weekly' ? join(',', days) : '');
	uci.set(CONFIG, id, 'date', type == 'once' ? date : '');
	uci.set(CONFIG, id, 'enabled', enabled ? '1' : '0');

	const commit_error = commit_config();

	if (commit_error)
		return error(commit_error);

	protect_config();
	const dev = uci.get_all(CONFIG, device) || {};

	log_event('info', device, dev.name || device, 'manual', '更新定时任务');

	return { ok: true, id: id, message: '定时任务已保存' };
}

function schedule_delete(request) {
	load_config();

	const id = (request.args || {}).id || '';
	const section = uci.get_all(CONFIG, id);

	if (!section || section['.type'] != 'schedule')
		return error('定时任务不存在');

	const device = section.device || '';
	const dev = uci.get_all(CONFIG, device) || {};

	uci.delete(CONFIG, id);

	const commit_error = commit_config();

	if (commit_error)
		return error(commit_error);

	protect_config();
	log_event('info', device, dev.name || device, 'manual', '删除定时任务');

	return { ok: true, message: '定时任务已删除' };
}

function schedule_toggle(request) {
	load_config();

	const args = request.args || {};
	const id = args.id || '';
	const section = uci.get_all(CONFIG, id);

	if (!section || section['.type'] != 'schedule')
		return error('定时任务不存在');

	const enabled = boolish(args.enabled);

	uci.set(CONFIG, id, 'enabled', enabled ? '1' : '0');

	const commit_error = commit_config();

	if (commit_error)
		return error(commit_error);

	protect_config();
	const dev = uci.get_all(CONFIG, section.device || '') || {};

	log_event('info', section.device || '', dev.name || section.device || '', 'manual',
		enabled ? '启用定时任务' : '暂停定时任务');

	return { ok: true, enabled: enabled, message: enabled ? '定时任务已启用' : '定时任务已暂停' };
}

function settings_set(request) {
	load_config();

	const args = request.args || {};
	const interval = int(args.refresh_interval);
	const port = int(args.default_port);
	const broadcast = clean(args.default_broadcast, 45);
	const iface = clean(args.default_interface, 15);

	if (is_nan(interval) || interval < 5 || interval > 120)
		return error('刷新间隔必须在 5-120 秒之间');
	if (!valid_port(port))
		return error('默认端口必须在 1-65535 之间');
	if (broadcast == null || iface == null)
		return error('输入内容过长');
	if (length(broadcast) && !valid_ipv4(broadcast))
		return error('默认广播地址格式不正确');
	if (length(iface) && !valid_iface(iface))
		return error('默认网络接口名称不正确');

	uci.set(CONFIG, 'globals', 'refresh_interval', interval);
	uci.set(CONFIG, 'globals', 'default_port', port);
	uci.set(CONFIG, 'globals', 'default_broadcast', broadcast);
	uci.set(CONFIG, 'globals', 'default_interface', iface);

	const commit_error = commit_config();

	if (commit_error)
		return error(commit_error);

	protect_config();
	log_event('info', '', '系统', 'manual', '更新全局设置');

	return { ok: true, message: '设置已保存' };
}

function service_restart() {
	const rc = system('/etc/init.d/wolhub restart >/dev/null 2>&1');

	sleep(400);

	return { ok: rc == 0, service: service_info(), message: rc == 0 ? '服务已重启' : '服务重启失败' };
}

function activity_clear() {
	ensure_dir();
	writefile(ACTIVITY_FILE, '');

	return { ok: true, message: '活动记录已清空' };
}

function safe(fn) {
	return function(request) {
		try {
			return fn(request);
		}
		catch (e) {
			return error(e.message || '服务器内部错误');
		}
	};
}

return {
	'luci.wolhub': {
		overview: {
			call: safe(function() { return overview(); })
		},
		refresh: {
			call: safe(function() { return refresh(); })
		},
		device_add: {
			args: {
				name: 'name', mac: 'mac', ip: 'ip', broadcast: 'broadcast',
				port: 'port', interface: 'interface', detect: 'detect',
				tcp_port: 'tcp_port', icon: 'icon', notes: 'notes',
				shutdown: true, ssh_auth: 'ssh_auth', ssh_user: 'ssh_user', ssh_port: 'ssh_port',
				ssh_key: 'ssh_key', ssh_password: 'ssh_password', shutdown_cmd: 'shutdown_cmd'
			},
			call: safe(device_add)
		},
		device_update: {
			args: {
				id: 'id', name: 'name', mac: 'mac', ip: 'ip', broadcast: 'broadcast',
				port: 'port', interface: 'interface', detect: 'detect',
				tcp_port: 'tcp_port', icon: 'icon', notes: 'notes',
				shutdown: true, ssh_auth: 'ssh_auth', ssh_user: 'ssh_user', ssh_port: 'ssh_port',
				ssh_key: 'ssh_key', ssh_password: 'ssh_password', shutdown_cmd: 'shutdown_cmd'
			},
			call: safe(device_update)
		},
		device_delete: {
			args: { id: 'id' },
			call: safe(device_delete)
		},
		wake: {
			args: { id: 'id' },
			call: safe(wake)
		},
		shutdown: {
			args: { id: 'id' },
			call: safe(shutdown_device)
		},
		schedule_add: {
			args: {
				device: 'device', name: 'name', action: 'action', type: 'type', time: 'time',
				days: 'days', date: 'date', enabled: true
			},
			call: safe(schedule_add)
		},
		schedule_update: {
			args: {
				id: 'id', device: 'device', name: 'name', action: 'action', type: 'type', time: 'time',
				days: 'days', date: 'date', enabled: true
			},
			call: safe(schedule_update)
		},
		schedule_delete: {
			args: { id: 'id' },
			call: safe(schedule_delete)
		},
		schedule_toggle: {
			args: { id: 'id', enabled: true },
			call: safe(schedule_toggle)
		},
		settings_set: {
			args: {
				refresh_interval: 'refresh_interval', default_port: 'default_port',
				default_broadcast: 'default_broadcast', default_interface: 'default_interface'
			},
			call: safe(settings_set)
		},
		service_restart: {
			call: safe(service_restart)
		},
		activity_clear: {
			call: safe(activity_clear)
		}
	}
};
