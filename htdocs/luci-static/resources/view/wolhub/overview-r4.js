'use strict';

'require view';
'require rpc';
'require poll';
'require ui';

const callOverview = rpc.declare({
	object: 'luci.wolhub',
	method: 'overview',
	expect: {}
});

const callRefresh = rpc.declare({
	object: 'luci.wolhub',
	method: 'refresh',
	expect: {}
});

const callWake = rpc.declare({
	object: 'luci.wolhub',
	method: 'wake',
	params: [ 'id' ],
	expect: {}
});

const callShutdown = rpc.declare({
	object: 'luci.wolhub',
	method: 'shutdown',
	params: [ 'id' ],
	expect: {}
});

const callDeviceAdd = rpc.declare({
	object: 'luci.wolhub',
	method: 'device_add',
	params: [ 'name', 'mac', 'ip', 'broadcast', 'port', 'interface', 'detect', 'tcp_port', 'icon', 'notes', 'shutdown', 'ssh_auth', 'ssh_user', 'ssh_port', 'ssh_key', 'ssh_password', 'shutdown_cmd' ],
	expect: {}
});

const callDeviceUpdate = rpc.declare({
	object: 'luci.wolhub',
	method: 'device_update',
	params: [ 'id', 'name', 'mac', 'ip', 'broadcast', 'port', 'interface', 'detect', 'tcp_port', 'icon', 'notes', 'shutdown', 'ssh_auth', 'ssh_user', 'ssh_port', 'ssh_key', 'ssh_password', 'shutdown_cmd' ],
	expect: {}
});

const callDeviceDelete = rpc.declare({
	object: 'luci.wolhub',
	method: 'device_delete',
	params: [ 'id' ],
	expect: {}
});

const callScheduleAdd = rpc.declare({
	object: 'luci.wolhub',
	method: 'schedule_add',
	params: [ 'device', 'name', 'action', 'type', 'time', 'days', 'date', 'enabled' ],
	expect: {}
});

const callScheduleUpdate = rpc.declare({
	object: 'luci.wolhub',
	method: 'schedule_update',
	params: [ 'id', 'device', 'name', 'action', 'type', 'time', 'days', 'date', 'enabled' ],
	expect: {}
});

const callScheduleDelete = rpc.declare({
	object: 'luci.wolhub',
	method: 'schedule_delete',
	params: [ 'id' ],
	expect: {}
});

const callScheduleToggle = rpc.declare({
	object: 'luci.wolhub',
	method: 'schedule_toggle',
	params: [ 'id', 'enabled' ],
	expect: {}
});

const callSettingsSet = rpc.declare({
	object: 'luci.wolhub',
	method: 'settings_set',
	params: [ 'refresh_interval', 'default_port', 'default_broadcast', 'default_interface' ],
	expect: {}
});

const callServiceRestart = rpc.declare({
	object: 'luci.wolhub',
	method: 'service_restart',
	expect: {}
});

const callActivityClear = rpc.declare({
	object: 'luci.wolhub',
	method: 'activity_clear',
	expect: {}
});

const ICON_META = {
	desktop: {
		label: '台式机',
		tone: 'blue',
		svg: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'
	},
	laptop: {
		label: '笔记本',
		tone: 'cyan',
		svg: '<rect x="5" y="5" width="14" height="10" rx="2"/><path d="M3 19h18M9 19h6"/>'
	},
	tv: {
		label: '电视',
		tone: 'violet',
		svg: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>'
	},
	nas: {
		label: 'NAS',
		tone: 'indigo',
		svg: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h.01M8 12h.01M8 17h.01M12 7h4M12 12h4M12 17h4"/>'
	},
	server: {
		label: '服务器',
		tone: 'slate',
		svg: '<rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/>'
	},
	phone: {
		label: '手机',
		tone: 'emerald',
		svg: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>'
	},
	printer: {
		label: '打印机',
		tone: 'amber',
		svg: '<path d="M6 9V3h12v6"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M8 17h8v4H8z"/>'
	},
	router: {
		label: '路由器',
		tone: 'rose',
		svg: '<rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 16h.01M11 16h.01M17 16h3M12 13V9M8 7a6 6 0 0 1 8 0"/>'
	},
	game: {
		label: '游戏机',
		tone: 'orange',
		svg: '<path d="M7 7h10a5 5 0 0 1 4.5 7.2l-.8 1.8a2 2 0 0 1-3.3.6L15 14H9l-2.4 2.6a2 2 0 0 1-3.3-.6l-.8-1.8A5 5 0 0 1 7 7Z"/><path d="M6 12h4M8 10v4M15 11h.01M18 13h.01"/>'
	},
	other: {
		label: '其他',
		tone: 'gray',
		svg: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'
	}
};

const UI_ICONS = {
	desktop: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
	plus: '<path d="M12 5v14M5 12h14"/>',
	refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
	search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
	wake: '<path d="M12 3v10"/><path d="m8 7 4-4 4 4"/><path d="M5 14a7 7 0 0 0 14 0"/>',
	calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/>',
	clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
	edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
	trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/>',
	check: '<path d="m5 12 4 4L19 6"/>',
	x: '<path d="m6 6 12 12M18 6 6 18"/>',
	power: '<path d="M12 3v9"/><path d="M6.5 6.5a8 8 0 1 0 11 0"/>',
	settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
	chevron: '<path d="m6 9 6 6 6-6"/>',
	more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
	activity: '<path d="M3 12h4l2-7 4 14 2-7h6"/>',
	info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
	alert: '<path d="M12 3 2 21h20Z"/><path d="M12 9v5M12 18h.01"/>'
};

function pad2(n) {
	return (n < 10 ? '0' : '') + n;
}

function fmtTime(ts) {
	if (!ts)
		return '—';

	const d = new Date(ts * 1000);
	return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

function fmtDateTime(ts) {
	if (!ts)
		return '—';

	const d = new Date(ts * 1000);
	return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

function timeAgo(ts) {
	if (!ts)
		return '从未';

	const diff = Math.max(0, Math.floor(Date.now() / 1000) - ts);

	if (diff < 10)
		return '刚刚';
	if (diff < 60)
		return diff + ' 秒前';
	if (diff < 3600)
		return Math.floor(diff / 60) + ' 分钟前';
	if (diff < 86400)
		return Math.floor(diff / 3600) + ' 小时前';
	if (diff < 172800)
		return '昨天 ' + fmtTime(ts);

	return fmtDateTime(ts);
}

function statusMeta(state) {
	switch (state) {
	case 'online':
		return { label: '在线', className: 'online' };
	case 'offline':
		return { label: '离线', className: 'offline' };
	default:
		return { label: '待检测', className: 'unknown' };
	}
}

function methodLabel(method) {
	switch (method) {
	case 'ping':
		return 'Ping';
	case 'tcp':
		return 'TCP';
	case 'arp':
		return 'ARP';
	default:
		return '—';
	}
}

function scheduleTypeLabel(schedule) {
	if (schedule.type === 'daily')
		return '每天';
	if (schedule.type === 'once')
		return '一次性';

	const days = (schedule.days || '').split(',').filter(function(day) { return day !== ''; });
	const labels = { 0: '周日', 1: '周一', 2: '周二', 3: '周三', 4: '周四', 5: '周五', 6: '周六' };
	const sorted = days.map(Number).sort(function(a, b) { return a - b; });

	if (sorted.join(',') === '1,2,3,4,5')
		return '工作日';
	if (sorted.join(',') === '0,6')
		return '周末';
	if (sorted.length === 7)
		return '每天';

	return sorted.map(function(day) { return labels[day]; }).join('、') || '每周';
}

function scheduleActionLabel(schedule) {
	return schedule.action === 'shutdown' ? '关机' : '唤醒';
}

function nextOccurrence(schedule, now) {
	now = now || new Date();

	if (!schedule.enabled)
		return null;

	const parts = (schedule.time || '').split(':');
	const hours = parseInt(parts[0], 10);
	const minutes = parseInt(parts[1], 10);

	if (isNaN(hours) || isNaN(minutes))
		return null;

	if (schedule.type === 'once') {
		const dateParts = (schedule.date || '').split('-').map(Number);

		if (dateParts.length !== 3 || dateParts.some(isNaN))
			return null;

		const date = new Date(dateParts[0], dateParts[1] - 1, dateParts[2], hours, minutes, 0, 0);
		return date > now ? date : null;
	}

	for (let offset = 0; offset <= 7; offset++) {
		const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hours, minutes, 0, 0);

		if (candidate <= now)
			continue;

		if (schedule.type === 'daily')
			return candidate;

		if (schedule.type === 'weekly') {
			const days = (schedule.days || '').split(',').map(Number);
			if (days.indexOf(candidate.getDay()) !== -1)
				return candidate;
		}
	}

	return null;
}

function nextLabel(schedule) {
	if (!schedule.enabled)
		return '已暂停';

	const next = nextOccurrence(schedule);

	if (!next)
		return schedule.type === 'once' ? '已过期' : '等待中';

	const now = new Date();
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const target = new Date(next.getFullYear(), next.getMonth(), next.getDate());
	const diffDays = Math.round((target - today) / 86400000);
	const time = pad2(next.getHours()) + ':' + pad2(next.getMinutes());

	if (diffDays === 0)
		return '今天 ' + time;
	if (diffDays === 1)
		return '明天 ' + time;
	if (diffDays > 1 && diffDays < 7)
		return '周' + '日一二三四五六'.charAt(next.getDay()) + ' ' + time;

	return pad2(next.getMonth() + 1) + '-' + pad2(next.getDate()) + ' ' + time;
}

function validMac(mac) {
	return /^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/.test(mac);
}

function validIpv4(ip) {
	if (ip === '')
		return true;

	const parts = ip.split('.');

	if (parts.length !== 4)
		return false;

	return parts.every(function(part) {
		if (!/^\d{1,3}$/.test(part))
			return false;

		const value = parseInt(part, 10);
		return value >= 0 && value <= 255;
	});
}

function validPort(port) {
	const value = parseInt(port, 10);
	return !isNaN(value) && value >= 1 && value <= 65535;
}

function validSshUser(user) {
	return /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,31}$/.test(user);
}

function validKeyPath(path) {
	return /^\/[^\s]+$/.test(path);
}

function validTime(value) {
	return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function validDate(value) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
		return false;

	const parts = value.split('-').map(Number);
	const date = new Date(parts[0], parts[1] - 1, parts[2]);

	return date.getFullYear() === parts[0] && date.getMonth() === parts[1] - 1 && date.getDate() === parts[2];
}

function uiIcon(name) {
	const body = UI_ICONS[name] || UI_ICONS.info;

	return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
}

function deviceIcon(name) {
	const meta = ICON_META[name] || ICON_META.other;

	return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + meta.svg + '</svg>';
}

function iconNode(name, small) {
	const node = E('span', { 'class': small ? 'wh-svg wh-svg-sm' : 'wh-svg' });
	node.innerHTML = uiIcon(name);
	return node;
}

function deviceIconNode(name) {
	const meta = ICON_META[name] || ICON_META.other;
	const node = E('span', { 'class': 'wh-svg' });
	node.innerHTML = deviceIcon(name);
	return node;
}

function field(label, control, hint) {
	const children = [
		E('span', { 'class': 'wh-field-label' }, label),
		control
	];

	if (hint)
		children.push(E('span', { 'class': 'wh-field-hint' }, hint));

	return E('label', { 'class': 'wh-field' }, children);
}

function option(value, label, selected) {
	const opt = E('option', { value: value }, label);
	opt.selected = !!selected;
	return opt;
}

function showFormError(message) {
	const box = document.getElementById('wh-form-error');

	if (box) {
		box.textContent = message;
		box.style.display = message ? 'block' : 'none';
	}
}

function setButtonBusy(button, busy, label) {
	if (!button)
		return;

	button.disabled = !!busy;

	if (busy)
		button.textContent = label || '处理中…';
}

return view.extend({
	data: null,
	filter: 'all',
	search: '',
	refreshing: false,
	lastStatusAt: 0,
	statusErrorShown: false,
	waking: Object.create(null),

	load: function() {
		return callOverview().then(L.bind(function(result) {
			if (!result || result.ok === false) {
				throw new Error(result && result.error ? result.error : '无法读取 WOL Hub 数据');
			}

			this.data = result;

			return [ result ];
		}, this)).catch(function(error) {
			return [ { ok: false, error: error.message || '无法读取 WOL Hub 数据' } ];
		});
	},

	render: function(data) {
		const result = data && data[0];

		this.injectStyle();

		if (!result || result.ok === false) {
			return E('div', { 'class': 'wh-app' }, [
				E('div', { 'class': 'wh-error-panel' }, [
					iconNode('alert'),
					E('h2', {}, 'WOL 设备管家暂时不可用'),
					E('p', {}, (result && result.error) || '请确认插件已安装并且 rpcd 服务正在运行。'),
					E('button', {
						'class': 'wh-btn wh-btn-primary',
						'click': function() { window.location.reload(); }
					}, '重新加载')
				])
			]);
		}

		this.data = result;
		this.lastStatusAt = Date.now();

		const hero = this.renderHero();
		const stats = this.renderStats();
		const toolbar = this.renderToolbar();
		const grid = this.renderGrid();
		const schedules = this.renderSchedules();
		const lower = this.renderLower();

		const root = E('div', { 'class': 'wh-app' }, [
			hero,
			stats,
			toolbar,
			grid,
			schedules,
			lower
		]);

		this.root = root;

		this.updateAllUI();

		poll.add(L.bind(function() {
			return this.refreshStatus(false);
		}, this), 5);

		window.setTimeout(L.bind(function() {
			this.refreshStatus(true);
		}, this), 300);

		return root;
	},

	injectStyle: function() {
		if (document.getElementById('wolhub-style'))
			return;

		const link = E('link', {
			'id': 'wolhub-style',
			'rel': 'stylesheet',
			'href': L.resource('view/wolhub/style.css') + '?v=1.0.2-r8'
		});

		document.head.appendChild(link);
	},

	renderHero: function() {
		const stats = this.data.stats || {};
		const service = this.data.service || {};

		return E('section', { 'class': 'wh-hero' }, [
			E('div', { 'class': 'wh-hero-copy' }, [
				E('div', { 'class': 'wh-eyebrow' }, [
					E('span', { 'class': 'wh-live-dot' }),
					'局域网唤醒中心'
				]),
				E('h1', {}, 'WOL 设备管家'),
				E('p', { 'class': 'wh-hero-sub' }, '集中管理局域网内的电脑、NAS、电视与服务器。查看在线状态、一键发送魔术包，也可以安排在固定时间自动开机或远程关机。'),
				E('div', { 'class': 'wh-hero-actions' }, [
					E('button', {
						'class': 'wh-btn wh-btn-primary wh-btn-lg',
						'click': L.bind(this.handleAddDevice, this)
					}, [ iconNode('plus', true), '添加设备' ]),
					E('button', {
						'class': 'wh-btn wh-btn-ghost wh-btn-lg',
						'click': L.bind(this.handleRefresh, this)
					}, [ iconNode('refresh', true), '立即刷新' ])
				]),
				E('div', { 'class': 'wh-hero-note' }, [
					E('span', { 'class': (service.running ? 'wh-service-light is-on' : 'wh-service-light') }),
					E('span', { 'data-service-note': '' }, service.running ? '定时任务服务运行中' : '定时任务服务未运行，请到下方设置中启动')
				])
			]),
			E('div', { 'class': 'wh-hero-art', 'aria-hidden': 'true' }, [
				E('div', { 'class': 'wh-orbit wh-orbit-a' }),
				E('div', { 'class': 'wh-orbit wh-orbit-b' }),
				E('div', { 'class': 'wh-hub-core' }, [
					iconNode('wake'),
					E('span', { 'data-hub-online': '' }, String(stats.online || 0))
				]),
				E('div', { 'class': 'wh-orbit-node wh-node-a' }, deviceIconNode('desktop')),
				E('div', { 'class': 'wh-orbit-node wh-node-b' }, deviceIconNode('nas')),
				E('div', { 'class': 'wh-orbit-node wh-node-c' }, deviceIconNode('tv')),
				E('div', { 'class': 'wh-orbit-node wh-node-d' }, deviceIconNode('server'))
			])
		]);
	},

	renderStats: function() {
		const stats = this.data.stats || {};
		const items = [
			{ key: 'total', label: '设备总数', value: stats.total || 0, icon: 'desktop', tone: 'blue' },
			{ key: 'online', label: '当前在线', value: stats.online || 0, icon: 'check', tone: 'green' },
			{ key: 'offline', label: '当前离线', value: stats.offline || 0, icon: 'power', tone: 'slate' },
			{ key: 'unknown', label: '待检测', value: stats.unknown || 0, icon: 'search', tone: 'amber' },
			{ key: 'wakes_today', label: '今日唤醒', value: stats.wakes_today || 0, icon: 'wake', tone: 'violet' }
		];

		return E('div', { 'class': 'wh-stats' }, items.map(function(item) {
			return E('div', { 'class': 'wh-stat-card wh-tone-' + item.tone, 'data-stat': item.key }, [
				E('div', { 'class': 'wh-stat-icon' }, [ iconNode(item.icon, true) ]),
				E('div', { 'class': 'wh-stat-copy' }, [
					E('span', { 'class': 'wh-stat-value' }, String(item.value)),
					E('span', { 'class': 'wh-stat-label' }, item.label)
				])
			]);
		}));
	},

	renderToolbar: function() {
		const search = E('input', {
			'id': 'wh-search',
			'class': 'wh-search-input',
			'type': 'search',
			'placeholder': '搜索名称、IP 或 MAC…',
			'value': this.search,
			'input': L.bind(function(ev) {
				this.search = ev.target.value.trim().toLowerCase();
				this.renderGridContent();
			}, this)
		});

		const filters = [
			{ key: 'all', label: '全部' },
			{ key: 'online', label: '在线' },
			{ key: 'offline', label: '离线' },
			{ key: 'unknown', label: '待检测' }
		];

		return E('div', { 'class': 'wh-toolbar' }, [
			E('div', { 'class': 'wh-search' }, [ iconNode('search', true), search ]),
			E('div', { 'class': 'wh-filters' }, filters.map(L.bind(function(item) {
				return E('button', {
					'class': 'wh-filter' + (this.filter === item.key ? ' is-active' : ''),
					'data-filter': item.key,
					'click': L.bind(function() {
						this.filter = item.key;
						this.updateFilterButtons();
						this.renderGridContent();
					}, this)
				}, [
					item.label,
					E('span', { 'class': 'wh-filter-count', 'data-count': item.key }, '0')
				]);
			}, this))),
			E('button', {
				'class': 'wh-btn wh-btn-primary wh-toolbar-add',
				'click': L.bind(this.handleAddDevice, this)
			}, [ iconNode('plus', true), '添加设备' ])
		]);
	},

	renderGrid: function() {
		const wrap = E('div', { 'class': 'wh-grid-wrap' });
		this.elGridWrap = wrap;

		return wrap;
	},

	renderGridContent: function() {
		const wrap = this.elGridWrap || (this.root && this.root.querySelector('.wh-grid-wrap'));

		if (!wrap)
			return;

		while (wrap.firstChild)
			wrap.removeChild(wrap.firstChild);

		const devices = this.data.devices || [];
		const available = devices.filter(L.bind(function(device) {
			const state = (device.status && device.status.state) || 'unknown';

			if (this.filter !== 'all' && state !== this.filter)
				return false;

			if (!this.search)
				return true;

			const haystack = [ device.name, device.ip, device.mac, device.notes ].join(' ').toLowerCase();
			return haystack.indexOf(this.search) !== -1;
		}, this));

		this.updateFilterButtons();

		if (!devices.length) {
			wrap.appendChild(E('div', { 'class': 'wh-empty' }, [
				E('div', { 'class': 'wh-empty-icon' }, [ iconNode('desktop') ]),
				E('h3', {}, '还没有添加设备'),
				E('p', {}, '添加第一台设备后，就可以在这里看到在线状态并远程唤醒它。'),
				E('button', {
					'class': 'wh-btn wh-btn-primary',
					'click': L.bind(this.handleAddDevice, this)
				}, [ iconNode('plus', true), '添加第一台设备' ])
			]));
			return;
		}

		if (!available.length) {
			wrap.appendChild(E('div', { 'class': 'wh-empty wh-empty-small' }, [
				E('div', { 'class': 'wh-empty-icon' }, [ iconNode('search') ]),
				E('h3', {}, '没有匹配的设备'),
				E('p', {}, '换一个关键词或筛选条件试试。')
			]));
			return;
		}

		const grid = E('div', { 'class': 'wh-device-grid' });

		available.forEach(L.bind(function(device) {
			grid.appendChild(this.renderDeviceCard(device));
		}, this));

		wrap.appendChild(grid);
	},

	renderDeviceCard: function(device) {
		const status = device.status || { state: 'unknown', method: '', latency: '', ip: '' };
		const meta = statusMeta(status.state);
		const waking = this.waking[device.id] && this.waking[device.id] > Date.now();
		const schedules = (this.data.schedules || []).filter(function(schedule) {
			return schedule.device === device.id && schedule.enabled;
		});
		schedules.sort(function(a, b) {
			const na = nextOccurrence(a);
			const nb = nextOccurrence(b);
			return (na ? na.getTime() : 0) - (nb ? nb.getTime() : 0);
		});

		const schedule = schedules[0] || null;
		const card = E('article', {
			'class': 'wh-card wh-card--' + meta.className + (waking ? ' is-waking' : ''),
			'data-id': device.id
		}, [
			E('div', { 'class': 'wh-card-top' }, [
				E('div', { 'class': 'wh-device-icon wh-tone-' + (ICON_META[device.icon] || ICON_META.other).tone }, [
					deviceIconNode(device.icon)
				]),
				E('div', { 'class': 'wh-status wh-status--' + meta.className }, [
					E('span', { 'class': 'wh-status-dot' }),
					E('span', {}, waking ? '唤醒中' : meta.label)
				]),
				E('div', { 'class': 'wh-card-tools' }, [
					device.shutdown ? E('button', {
						'class': 'wh-icon-btn wh-icon-btn-warning',
						'title': '远程关机',
						'aria-label': '远程关机',
						'click': L.bind(function(ev) {
							ev.stopPropagation();
							this.handleShutdown(device);
						}, this)
					}, [ iconNode('power', true) ]) : '',
					E('button', {
						'class': 'wh-icon-btn',
						'title': '编辑设备',
						'aria-label': '编辑设备',
						'click': L.bind(function(ev) {
							ev.stopPropagation();
							this.openDeviceModal(device);
						}, this)
					}, [ iconNode('edit', true) ]),
					E('button', {
						'class': 'wh-icon-btn wh-icon-btn-danger',
						'title': '删除设备',
						'aria-label': '删除设备',
						'click': L.bind(function(ev) {
							ev.stopPropagation();
							this.handleDeleteDevice(device);
						}, this)
					}, [ iconNode('trash', true) ])
				])
			]),
			E('div', { 'class': 'wh-card-body' }, [
				E('h3', { 'class': 'wh-device-name', 'title': device.name }, device.name),
				device.notes ? E('p', { 'class': 'wh-device-notes', 'title': device.notes }, device.notes) : '',
				E('div', { 'class': 'wh-kv' }, [
					E('div', { 'class': 'wh-kv-row' }, [
						E('span', {}, 'IP'),
						E('b', {}, status.ip || device.ip || '未设置')
					]),
					E('div', { 'class': 'wh-kv-row' }, [
						E('span', {}, 'MAC'),
						E('b', { 'class': 'wh-mono' }, device.mac || '—')
					])
				]),
				E('div', { 'class': 'wh-card-meta' }, [
					E('span', { 'title': '上次在线' }, [
						iconNode('clock', true),
						device.last_seen ? timeAgo(device.last_seen) : '尚未检测到在线'
					]),
					E('span', { 'title': status.latency ? '响应延迟' : '检测方式' }, [
						iconNode('activity', true),
						status.latency ? status.latency + ' ms' : methodLabel(status.method)
					]),
					device.wake_count ? E('span', { 'title': '累计唤醒次数' }, [
						iconNode('power', true),
						device.wake_count + ' 次'
					]) : ''
				])
			]),
			E('div', { 'class': 'wh-card-footer' }, [
				E('button', {
					'class': 'wh-btn wh-btn-wake' + (waking ? ' is-busy' : ''),
					'disabled': waking,
					'click': L.bind(function(ev) {
						ev.stopPropagation();
						this.handleWake(device);
					}, this)
				}, [
					iconNode('wake', true),
					waking ? '正在唤醒…' : '唤醒'
				]),
				E('button', {
					'class': 'wh-btn wh-btn-schedule',
					'title': schedule ? '编辑定时任务' : '添加定时任务',
					'click': L.bind(function(ev) {
						ev.stopPropagation();
						this.openScheduleModal(schedule, device.id);
					}, this)
				}, [
					iconNode('calendar', true),
					schedule ? (schedule.action === 'shutdown' ? '关机 · ' : '') + nextLabel(schedule) : '定时'
				])
			])
		]);

		return card;
	},

	renderSchedules: function() {
		const list = E('div', { 'class': 'wh-schedule-list' });
		this.elScheduleList = list;

		return E('section', { 'class': 'wh-panel wh-panel-schedules' }, [
			E('div', { 'class': 'wh-panel-head' }, [
				E('div', { 'class': 'wh-panel-title' }, [
					E('div', { 'class': 'wh-panel-icon' }, [ iconNode('calendar', true) ]),
					E('div', {}, [
						E('h2', {}, '定时任务'),
						E('p', {}, '按每天、工作日或指定日期自动唤醒或远程关机')
					])
				]),
				E('button', {
					'class': 'wh-btn wh-btn-soft',
					'click': L.bind(this.handleAddSchedule, this)
				}, [ iconNode('plus', true), '新建定时' ])
			]),
			list
		]);
	},

	renderScheduleContent: function() {
		const list = this.elScheduleList || (this.root && this.root.querySelector('.wh-schedule-list'));

		if (!list)
			return;

		while (list.firstChild)
			list.removeChild(list.firstChild);

		const schedules = (this.data.schedules || []).slice();
		schedules.sort(function(a, b) {
			const na = nextOccurrence(a);
			const nb = nextOccurrence(b);
			return (na ? na.getTime() : Number.MAX_SAFE_INTEGER) - (nb ? nb.getTime() : Number.MAX_SAFE_INTEGER);
		});

		if (!schedules.length) {
			list.appendChild(E('div', { 'class': 'wh-empty wh-empty-small' }, [
				E('div', { 'class': 'wh-empty-icon' }, [ iconNode('calendar') ]),
				E('h3', {}, '还没有定时任务'),
				E('p', {}, '给设备安排固定的开机或关机时间，例如工作日早上 7:30 自动开机。')
			]));
			return;
		}

		schedules.forEach(L.bind(function(schedule) {
			const meta = ICON_META[schedule.device_icon] || ICON_META.other;
			const toggle = E('input', { 'type': 'checkbox' });
			toggle.checked = schedule.enabled;

			list.appendChild(E('div', { 'class': 'wh-schedule-row' + (schedule.enabled ? '' : ' is-paused') + (schedule.action === 'shutdown' ? ' is-shutdown' : '') }, [
				E('div', { 'class': 'wh-schedule-time' }, [
					E('strong', {}, schedule.time),
					E('span', {}, scheduleTypeLabel(schedule))
				]),
				E('div', { 'class': 'wh-schedule-device' }, [
					E('div', { 'class': 'wh-schedule-icon wh-tone-' + meta.tone }, [ deviceIconNode(schedule.device_icon) ]),
					E('div', {}, [
						E('b', {}, schedule.device_name || '设备已删除'),
						E('span', {}, scheduleActionLabel(schedule) + (schedule.name ? ' · ' + schedule.name : ''))
					])
				]),
				E('div', { 'class': 'wh-schedule-next' }, [
					E('span', {}, '下次执行'),
					E('b', {}, nextLabel(schedule))
				]),
				E('div', { 'class': 'wh-schedule-actions' }, [
					E('label', { 'class': 'wh-switch', 'title': schedule.enabled ? '暂停任务' : '启用任务' }, [
						toggle,
						E('span', { 'class': 'wh-switch-slider' })
					]),
					E('button', {
						'class': 'wh-icon-btn',
						'title': '编辑定时任务',
						'aria-label': '编辑定时任务',
						'click': L.bind(function() { this.openScheduleModal(schedule, schedule.device); }, this)
					}, [ iconNode('edit', true) ]),
					E('button', {
						'class': 'wh-icon-btn wh-icon-btn-danger',
						'title': '删除定时任务',
						'aria-label': '删除定时任务',
						'click': L.bind(function() { this.handleDeleteSchedule(schedule); }, this)
					}, [ iconNode('trash', true) ])
				])
			]));

			toggle.addEventListener('change', L.bind(function() {
				this.handleToggleSchedule(schedule, toggle.checked);
			}, this));
		}, this));
	},

	renderLower: function() {
		return E('div', { 'class': 'wh-lower' }, [
			this.renderActivity(),
			this.renderSettings()
		]);
	},

	renderActivity: function() {
		const list = E('div', { 'class': 'wh-activity-list' });
		this.elActivityList = list;

		return E('section', { 'class': 'wh-panel wh-panel-activity' }, [
			E('div', { 'class': 'wh-panel-head' }, [
				E('div', { 'class': 'wh-panel-title' }, [
					E('div', { 'class': 'wh-panel-icon' }, [ iconNode('activity', true) ]),
					E('div', {}, [
						E('h2', {}, '最近活动'),
						E('p', {}, '手动唤醒、远程关机与定时任务的执行记录')
					])
				]),
				E('button', {
					'class': 'wh-btn wh-btn-text',
					'click': L.bind(this.handleActivityClear, this)
				}, '清空')
			]),
			list
		]);
	},

	renderActivityContent: function() {
		const list = this.elActivityList || (this.root && this.root.querySelector('.wh-activity-list'));

		if (!list)
			return;

		while (list.firstChild)
			list.removeChild(list.firstChild);

		const activity = this.data.activity || [];

		if (!activity.length) {
			list.appendChild(E('div', { 'class': 'wh-empty wh-empty-small' }, [
				E('div', { 'class': 'wh-empty-icon' }, [ iconNode('activity') ]),
				E('p', {}, '还没有活动记录。唤醒设备或执行定时任务后会显示在这里。')
			]));
			return;
		}

		activity.forEach(function(event) {
			const icon = event.level === 'success' ? 'check' : (event.level === 'error' ? 'x' : 'info');
			const tone = event.level === 'success' ? 'green' : (event.level === 'error' ? 'red' : 'blue');

			list.appendChild(E('div', { 'class': 'wh-activity-row' }, [
				E('div', { 'class': 'wh-activity-mark wh-tone-' + tone }, [ iconNode(icon, true) ]),
				E('div', { 'class': 'wh-activity-copy' }, [
					E('div', { 'class': 'wh-activity-line' }, [
						E('b', {}, event.name || event.device || '系统'),
						E('span', { 'class': 'wh-activity-source' }, event.source === 'schedule' ? '定时' : '手动')
					]),
					E('p', {}, event.message)
				]),
				E('time', { 'title': fmtDateTime(event.ts) }, timeAgo(event.ts))
			]));
		});
	},

	renderSettings: function() {
		const settings = this.data.settings || {};
		const service = this.data.service || {};

		const interval = E('select', { 'class': 'wh-input', 'id': 'wh-set-refresh' }, [
			option('5', '5 秒', settings.refresh_interval === 5),
			option('10', '10 秒', settings.refresh_interval === 10),
			option('15', '15 秒', settings.refresh_interval === 15),
			option('30', '30 秒', settings.refresh_interval === 30),
			option('60', '60 秒', settings.refresh_interval === 60)
		]);

		const port = E('input', {
			'class': 'wh-input',
			'id': 'wh-set-port',
			'type': 'number',
			'min': '1',
			'max': '65535',
			'value': settings.default_port || 9
		});

		const broadcast = E('input', {
			'class': 'wh-input',
			'id': 'wh-set-broadcast',
			'type': 'text',
			'placeholder': '255.255.255.255',
			'value': settings.default_broadcast || ''
		});

		const iface = E('input', {
			'class': 'wh-input',
			'id': 'wh-set-iface',
			'type': 'text',
			'placeholder': '自动（通常为 br-lan）',
			'value': settings.default_interface || ''
		});

		const serviceState = E('div', { 'class': 'wh-service-state' }, [
			E('span', { 'class': (service.running ? 'wh-service-light is-on' : 'wh-service-light') }),
			E('div', {}, [
				E('b', {}, service.running ? '定时服务运行中' : '定时服务未运行'),
				E('span', {}, service.running ? ('PID ' + service.pid) : (service.enabled ? '已启用，但进程未启动' : '未设置为开机启动'))
			])
		]);

		return E('section', { 'class': 'wh-panel wh-panel-settings' }, [
			E('div', { 'class': 'wh-panel-head' }, [
				E('div', { 'class': 'wh-panel-title' }, [
					E('div', { 'class': 'wh-panel-icon' }, [ iconNode('settings', true) ]),
					E('div', {}, [
						E('h2', {}, '设置与状态'),
						E('p', {}, '刷新频率、默认广播参数和后台服务')
					])
				])
			]),
			E('form', {
				'class': 'wh-settings-form',
				'submit': L.bind(function(ev) {
					ev.preventDefault();
					this.handleSettingsSave();
				}, this)
			}, [
				E('div', { 'class': 'wh-form-grid wh-form-grid-settings' }, [
					field('状态刷新间隔', interval, '页面打开时自动检测在线的频率'),
					field('默认 WOL 端口', port, '通常为 9，部分设备使用 7'),
					field('默认广播地址', broadcast, '留空时根据设备 IP/网卡自动推导'),
					field('默认网络接口', iface, '多网口或 VLAN 环境可指定，例如 br-lan.10')
				]),
				E('div', { 'class': 'wh-settings-actions' }, [
					serviceState,
					E('div', { 'class': 'wh-settings-buttons' }, [
						E('button', {
							'class': 'wh-btn wh-btn-ghost',
							'type': 'button',
							'click': L.bind(this.handleServiceRestart, this)
						}, [ iconNode('refresh', true), '重启后台服务' ]),
						E('button', {
							'class': 'wh-btn wh-btn-primary',
							'type': 'submit'
						}, '保存设置')
					])
				])
			]),
			E('div', { 'class': 'wh-about' }, [
				E('span', {}, 'WOL Hub v' + (this.data.version || '1.0.2-r8')),
				E('span', {}, '兼容 iStoreOS 24.10 / 25.12 与 OpenWrt 24.10 / 25.12'),
				E('span', {}, '魔术包通过 UDP 9/自定义端口发送')
			])
		]);
	},

	updateAllUI: function() {
		this.updateStats();
		this.updateFilterButtons();
		this.renderGridContent();
		this.renderScheduleContent();
		this.renderActivityContent();
		this.updateServiceUI();
		this.fillSettings();
	},

	updateStatusUI: function() {
		const now = Date.now();

		for (let id in this.waking) {
			const device = (this.data.devices || []).find(function(item) { return item.id === id; });

			if (!device || (device.status && device.status.state === 'online') || this.waking[id] < now)
				delete this.waking[id];
		}

		this.updateStats();
		this.renderGridContent();
		this.renderScheduleContent();
		this.renderActivityContent();
		this.updateServiceUI();
	},

	updateStats: function() {
		if (!this.root)
			return;

		const stats = this.data.stats || {};
		const values = {
			total: stats.total || 0,
			online: stats.online || 0,
			offline: stats.offline || 0,
			unknown: stats.unknown || 0,
			wakes_today: stats.wakes_today || 0
		};

		this.root.querySelectorAll('[data-stat]').forEach(function(card) {
			const key = card.getAttribute('data-stat');
			const value = card.querySelector('.wh-stat-value');

			if (value && values[key] != null)
				value.textContent = String(values[key]);
		});

		const hub = this.root.querySelector('[data-hub-online]');

		if (hub)
			hub.textContent = String(values.online);
	},

	updateFilterButtons: function() {
		if (!this.root)
			return;

		const devices = this.data.devices || [];
		const counts = { all: devices.length, online: 0, offline: 0, unknown: 0 };

		devices.forEach(function(device) {
			const state = (device.status && device.status.state) || 'unknown';

			if (counts[state] != null)
				counts[state]++;
			else
				counts.unknown++;
		});

		this.root.querySelectorAll('.wh-filter').forEach(function(button) {
			const key = button.getAttribute('data-filter');
			button.classList.toggle('is-active', key === this.filter);

			const count = button.querySelector('.wh-filter-count');

			if (count)
				count.textContent = String(counts[key] || 0);
		}, this);
	},

	updateServiceUI: function() {
		if (!this.root)
			return;

		const service = this.data.service || {};
		const state = this.root.querySelector('.wh-service-state');
		const lights = this.root.querySelectorAll('.wh-service-light');

		lights.forEach(function(light) {
			light.classList.toggle('is-on', !!service.running);
		});

		if (state) {
			while (state.firstChild)
				state.removeChild(state.firstChild);

			state.appendChild(E('span', { 'class': (service.running ? 'wh-service-light is-on' : 'wh-service-light') }));
			state.appendChild(E('div', {}, [
				E('b', {}, service.running ? '定时服务运行中' : '定时服务未运行'),
				E('span', {}, service.running ? ('PID ' + service.pid) : (service.enabled ? '已启用，但进程未启动' : '未设置为开机启动'))
			]));
		}

		const note = this.root.querySelector('[data-service-note]');

		if (note)
			note.textContent = service.running ? '定时任务服务运行中' : '定时任务服务未运行，请到下方设置中启动';
	},

	fillSettings: function() {
		if (!this.root)
			return;

		const settings = this.data.settings || {};
		const refresh = this.root.querySelector('#wh-set-refresh');
		const port = this.root.querySelector('#wh-set-port');
		const broadcast = this.root.querySelector('#wh-set-broadcast');
		const iface = this.root.querySelector('#wh-set-iface');

		if (refresh && document.activeElement !== refresh)
			refresh.value = String(settings.refresh_interval || 10);
		if (port && document.activeElement !== port)
			port.value = String(settings.default_port || 9);
		if (broadcast && document.activeElement !== broadcast)
			broadcast.value = settings.default_broadcast || '';
		if (iface && document.activeElement !== iface)
			iface.value = settings.default_interface || '';
	},

	reloadOverview: function() {
		return callOverview().then(L.bind(function(result) {
			if (!result || result.ok === false)
				throw new Error(result && result.error ? result.error : '无法刷新数据');

			this.data = result;
			this.lastStatusAt = Date.now();
			this.updateAllUI();

			return result;
		}, this));
	},

	refreshStatus: function(force) {
		if (this.refreshing)
			return Promise.resolve();

		const interval = ((this.data.settings && this.data.settings.refresh_interval) || 10) * 1000;

		if (!force && Date.now() - this.lastStatusAt < interval)
			return Promise.resolve();

		this.refreshing = true;

		return callRefresh().then(L.bind(function(result) {
			if (result && result.ok !== false) {
				this.data.devices = result.devices;
				this.data.schedules = result.schedules;
				this.data.stats = result.stats;
				this.data.activity = result.activity;
				this.data.service = result.service;
				this.data.last_refresh = result.last_refresh;
				this.lastStatusAt = Date.now();
				this.statusErrorShown = false;
				this.updateStatusUI();
			}
			else if (!this.statusErrorShown) {
				this.statusErrorShown = true;
				this.toast((result && result.error) || '状态刷新失败', 'error');
			}
		}, this)).catch(L.bind(function(error) {
			if (!this.statusErrorShown) {
				this.statusErrorShown = true;
				this.toast(error.message || '状态刷新失败', 'error');
			}
		}, this)).then(L.bind(function() {
			this.refreshing = false;
		}, this));
	},

	handleRefresh: function() {
		this.toast('正在检测设备状态…', 'info');
		return this.refreshStatus(true);
	},

	handleWake: function(device) {
		if (this.waking[device.id] && this.waking[device.id] > Date.now())
			return;

		this.waking[device.id] = Date.now() + 60000;
		this.renderGridContent();

		return callWake(device.id).then(L.bind(function(result) {
			if (result && result.ok) {
				this.toast('已向「' + device.name + '」发送魔术包，正在等待设备上线', 'success');
				window.setTimeout(L.bind(function() {
					this.refreshStatus(true);
				}, this), 1200);
			}
			else {
				delete this.waking[device.id];
				this.renderGridContent();
				this.toast((result && result.error) || '唤醒失败', 'error');
			}
		}, this)).catch(L.bind(function(error) {
			delete this.waking[device.id];
			this.renderGridContent();
			this.toast(error.message || '唤醒失败', 'error');
		}, this));
	},

	handleShutdown: function(device) {
		if (!device.ip) {
			this.toast('请先为设备填写 IP 地址，再使用远程关机', 'error');
			return;
		}

		const command = device.shutdown_cmd || 'systemctl poweroff';
		const auth = device.ssh_auth === 'password' ? '密码认证' : '密钥认证';

		this.confirm('远程关机', '确定要关闭「' + device.name + '」吗？将通过 SSH（' + auth + '）执行：' + command, '关机', L.bind(function() {
			return callShutdown(device.id).then(L.bind(function(result) {
				if (!result || result.ok === false)
					throw new Error((result && (result.error || result.output)) || (result && result.message) || '远程关机失败');

				this.toast('远程关机命令已发送', 'success');
				return this.reloadOverview();
			}, this));
		}, this));
	},

	handleAddDevice: function() {
		this.openDeviceModal(null);
	},

	openDeviceModal: function(device) {
		const isEdit = !!device;
		const settings = this.data.settings || {};
		const value = device || {
			name: '',
			mac: '',
			ip: '',
			broadcast: '',
			port: settings.default_port || 9,
			interface: settings.default_interface || '',
			detect: 'auto',
			tcp_port: '',
			icon: 'desktop',
			notes: '',
			shutdown: false,
			ssh_auth: 'key',
			ssh_user: 'root',
			ssh_port: 22,
			ssh_key: '',
			ssh_password_set: false,
			shutdown_cmd: 'systemctl poweroff'
		};

		this.iconSelection = value.icon || 'desktop';

		const nameInput = E('input', {
			'class': 'wh-input',
			'type': 'text',
			'maxlength': '64',
			'placeholder': '例如：书房电脑',
			'value': value.name || ''
		});

		const macInput = E('input', {
			'class': 'wh-input wh-mono',
			'type': 'text',
			'maxlength': '17',
			'placeholder': 'AA:BB:CC:DD:EE:FF',
			'value': value.mac || ''
		});

		const ipInput = E('input', {
			'class': 'wh-input wh-mono',
			'type': 'text',
			'maxlength': '15',
			'placeholder': '192.168.1.100（可留空）',
			'value': value.ip || ''
		});

		const detect = E('select', { 'class': 'wh-input' }, [
			option('auto', '自动（推荐）', value.detect === 'auto'),
			option('ping', 'Ping（严格）', value.detect === 'ping'),
			option('tcp', 'TCP 端口探测', value.detect === 'tcp'),
			option('arp', 'ARP 表匹配（可能包含旧记录）', value.detect === 'arp')
		]);

		const tcpPort = E('input', {
			'class': 'wh-input',
			'type': 'number',
			'min': '1',
			'max': '65535',
			'placeholder': '例如 3389 / 22 / 80',
			'value': value.tcp_port || ''
		});

		const portInput = E('input', {
			'class': 'wh-input',
			'type': 'number',
			'min': '1',
			'max': '65535',
			'value': value.port || 9
		});

		const broadcastInput = E('input', {
			'class': 'wh-input wh-mono',
			'type': 'text',
			'placeholder': '自动推导',
			'value': value.broadcast || ''
		});

		const ifaceInput = E('input', {
			'class': 'wh-input',
			'type': 'text',
			'placeholder': '自动（通常为 br-lan）',
			'value': value.interface || ''
		});

		const notesInput = E('textarea', {
			'class': 'wh-input wh-textarea',
			'rows': '3',
			'maxlength': '200',
			'placeholder': '可选：系统版本、用途或其他备注'
		});
		notesInput.value = value.notes || '';

		const shutdownInput = E('input', { 'type': 'checkbox' });
		shutdownInput.checked = !!value.shutdown;

		const sshAuthSelect = E('select', { 'class': 'wh-input' }, [
			option('key', '密钥 / SSH Agent（推荐）', value.ssh_auth !== 'password'),
			option('password', '密码登录', value.ssh_auth === 'password')
		]);

		const sshUserInput = E('input', {
			'class': 'wh-input',
			'type': 'text',
			'maxlength': '32',
			'placeholder': 'root',
			'value': value.ssh_user || 'root'
		});

		const sshPortInput = E('input', {
			'class': 'wh-input',
			'type': 'number',
			'min': '1',
			'max': '65535',
			'value': value.ssh_port || 22
		});

		const sshKeyInput = E('input', {
			'class': 'wh-input wh-mono',
			'type': 'text',
			'maxlength': '200',
			'placeholder': '/root/.ssh/id_ed25519（留空使用默认密钥/agent）',
			'value': value.ssh_key || ''
		});

		const sshPasswordInput = E('input', {
			'class': 'wh-input',
			'type': 'password',
			'maxlength': '256',
			'autocomplete': 'new-password',
			'placeholder': value.ssh_password_set ? '已保存密码，留空则不修改' : '输入目标机的 SSH 登录密码'
		});

		const shutdownCmdInput = E('input', {
			'class': 'wh-input wh-mono',
			'type': 'text',
			'maxlength': '200',
			'placeholder': 'systemctl poweroff',
			'value': value.shutdown_cmd || 'systemctl poweroff'
		});

		const sshKeyField = field('SSH 私钥', sshKeyInput, '留空时使用 SSH 默认密钥或 agent');
		const sshPasswordField = field('SSH 密码', sshPasswordInput,
			value.ssh_password_set ? '已保存密码；留空表示不修改。切换到密钥认证会清除密码。' : '密码保存在路由器本地，仅用于建立 SSH 连接');
		const syncAuth = function() {
			const usePassword = sshAuthSelect.value === 'password';

			sshKeyField.style.display = usePassword ? 'none' : '';
			sshPasswordField.style.display = usePassword ? '' : 'none';
		};

		sshAuthSelect.addEventListener('change', syncAuth);
		syncAuth();

		const iconPicker = E('div', { 'class': 'wh-icon-picker' });

		Object.keys(ICON_META).forEach(L.bind(function(key) {
			const meta = ICON_META[key];
			const button = E('button', {
				'type': 'button',
				'class': 'wh-icon-choice' + (key === this.iconSelection ? ' is-selected' : ''),
				'title': meta.label,
				'click': L.bind(function() {
					this.iconSelection = key;
					iconPicker.querySelectorAll('.wh-icon-choice').forEach(function(item) {
						item.classList.remove('is-selected');
					});
					button.classList.add('is-selected');
				}, this)
			}, [ deviceIconNode(key), E('span', {}, meta.label) ]);
			iconPicker.appendChild(button);
		}, this));

		const errorBox = E('div', { 'class': 'wh-form-error', 'id': 'wh-form-error' });
		errorBox.style.display = 'none';

		const saveButton = E('button', {
			'class': 'wh-btn wh-btn-primary',
			'type': 'submit'
		}, isEdit ? '保存修改' : '添加设备');

		const form = E('form', {
			'class': 'wh-form',
			'submit': L.bind(function(ev) {
				ev.preventDefault();

				const name = nameInput.value.trim();
				const mac = macInput.value.trim();
				const ip = ipInput.value.trim();
				const broadcast = broadcastInput.value.trim();
				const iface = ifaceInput.value.trim();
				const tcp = tcpPort.value.trim();
				const port = portInput.value;
				const shutdown = shutdownInput.checked;
				const sshAuth = sshAuthSelect.value;
				const sshUser = sshUserInput.value.trim();
				const sshPort = sshPortInput.value;
				const sshKey = sshKeyInput.value.trim();
				const sshPassword = sshPasswordInput.value;
				const shutdownCmd = shutdownCmdInput.value.trim();

				if (!name)
					return showFormError('请输入设备名称');
				if (!validMac(mac))
					return showFormError('MAC 地址格式不正确，请使用 AA:BB:CC:DD:EE:FF');
				if (!validIpv4(ip))
					return showFormError('IP 地址格式不正确');
				if (broadcast && !validIpv4(broadcast))
					return showFormError('广播地址格式不正确');
				if (!validPort(port))
					return showFormError('WOL 端口必须在 1-65535 之间');
				if (tcp && !validPort(tcp))
					return showFormError('TCP 检测端口必须在 1-65535 之间');
				if (shutdown && !ip)
					return showFormError('启用远程关机前请先填写设备 IP 地址');
				if (!validSshUser(sshUser))
					return showFormError('SSH 用户名格式不正确');
				if (!validPort(sshPort))
					return showFormError('SSH 端口必须在 1-65535 之间');
				if (sshAuth === 'key' && sshKey && !validKeyPath(sshKey))
					return showFormError('SSH 私钥路径必须是绝对路径');
				if (sshAuth === 'password' && !sshPassword && !value.ssh_password_set)
					return showFormError('请填写目标机的 SSH 密码');
				if (!shutdownCmd)
					return showFormError('关机命令不能为空');

				showFormError('');
				setButtonBusy(saveButton, true, '保存中…');

				const args = [ name, mac, ip, broadcast, String(port), iface, detect.value, tcp, this.iconSelection, notesInput.value.trim(), shutdown, sshAuth, sshUser, String(sshPort), sshKey, sshPassword, shutdownCmd ];
				const promise = isEdit
					? callDeviceUpdate.apply(null, [ device.id ].concat(args))
					: callDeviceAdd.apply(null, args);

				promise.then(L.bind(function(result) {
					if (!result || result.ok === false)
						throw new Error(result && result.error ? result.error : '保存失败');

					ui.hideModal();

					if (!isEdit) {
						this.filter = 'all';
						this.search = '';

						const searchInput = this.root && this.root.querySelector('#wh-search');

						if (searchInput)
							searchInput.value = '';

						this.updateFilterButtons();
					}

					this.toast(isEdit ? '设备已保存' : '设备已添加', 'success');
					this.reloadOverview().then(L.bind(function() {
						const found = (this.data.devices || []).some(function(item) {
							return item.id === result.id;
						});

						if (!found) {
							this.toast('设备已保存，但列表未显示，请按 Ctrl+F5 强制刷新页面', 'error');
						}
						else {
							const card = this.root && this.root.querySelector('.wh-card[data-id="' + result.id + '"]');

							if (card && card.scrollIntoView)
								card.scrollIntoView({ behavior: 'smooth', block: 'center' });
						}

						this.refreshStatus(true);
					}, this)).catch(L.bind(function(error) {
						this.toast(error.message || '刷新设备列表失败', 'error');
					}, this));
				}, this)).catch(function(error) {
					setButtonBusy(saveButton, false);
					saveButton.textContent = isEdit ? '保存修改' : '添加设备';
					showFormError(error.message || '保存失败');
				});
			}, this)
		}, [
			E('div', { 'class': 'wh-form-grid' }, [
				field('设备名称', nameInput, '用于在卡片上显示'),
				field('MAC 地址', macInput, '设备网卡的物理地址，必填'),
				field('IP 地址', ipInput, '可留空；留空时通过 ARP 表匹配'),
				field('在线检测方式', detect, '自动模式优先 TCP、Ping，仅用新鲜的 ARP 记录兜底')
			]),
			E('div', { 'class': 'wh-form-grid' }, [
				field('TCP 检测端口', tcpPort, '仅 TCP 模式或自动模式使用，可留空'),
				field('WOL 端口', portInput, '默认 9，部分设备需要 7')
			]),
			field('设备图标', iconPicker, '选择最接近的设备类型'),
			E('details', { 'class': 'wh-advanced' }, [
				E('summary', {}, '高级选项（广播地址、网络接口）'),
				E('div', { 'class': 'wh-form-grid' }, [
					field('广播地址', broadcastInput, '默认根据 IP 或接口自动推导'),
					field('网络接口', ifaceInput, '多网口、VLAN 环境建议指定')
				])
			]),
			E('details', { 'class': 'wh-advanced' }, [
				E('summary', {}, '远程关机（SSH + systemd）'),
				E('div', { 'class': 'wh-remote-form' }, [
					E('label', { 'class': 'wh-check-row' }, [
						shutdownInput,
						E('span', {}, '在设备卡片上显示远程关机按钮')
					]),
					E('div', { 'class': 'wh-form-grid' }, [
						field('认证方式', sshAuthSelect, '推荐密钥；密码登录需要 sshpass'),
						field('SSH 用户', sshUserInput, '目标 Linux 的登录用户，默认 root'),
						field('SSH 端口', sshPortInput, '默认 22'),
						sshKeyField,
						sshPasswordField,
						field('关机命令', shutdownCmdInput, '默认 systemctl poweroff')
					]),
					E('p', { 'class': 'wh-remote-note' }, '需要目标 Linux 开启 SSH，并确认 systemd 可用。密钥或密码认证均可；密码保存在路由器本地，建议仅在可信网络使用。')
				])
			]),
			field('备注', notesInput, '可选，最多 200 个字符'),
			errorBox,
			E('div', { 'class': 'wh-modal-actions' }, [
				E('button', {
					'class': 'wh-btn wh-btn-ghost',
					'type': 'button',
					'click': ui.hideModal
				}, '取消'),
				saveButton
			])
		]);

		ui.showModal(isEdit ? '编辑设备' : '添加设备', [ form ]);

		window.setTimeout(function() { nameInput.focus(); }, 60);
	},

	handleDeleteDevice: function(device) {
		this.confirm('删除设备', '确定要删除「' + device.name + '」吗？该设备关联的定时任务也会一并删除。', '删除', L.bind(function() {
			return callDeviceDelete(device.id).then(L.bind(function(result) {
				if (!result || result.ok === false)
					throw new Error(result && result.error ? result.error : '删除失败');

				this.toast('设备已删除', 'success');
				return this.reloadOverview();
			}, this));
		}, this));
	},

	handleAddSchedule: function() {
		if (!(this.data.devices || []).length) {
			this.toast('请先添加至少一台设备', 'error');
			return;
		}

		this.openScheduleModal(null, this.data.devices[0].id);
	},

	openScheduleModal: function(schedule, deviceId) {
		if (!(this.data.devices || []).length) {
			this.toast('请先添加至少一台设备', 'error');
			return;
		}

		const isEdit = !!schedule;
		const value = schedule || {
			device: deviceId || this.data.devices[0].id,
			name: '',
			action: 'wake',
			type: 'weekly',
			time: '07:30',
			days: '1,2,3,4,5',
			date: '',
			enabled: true
		};

		const deviceSelect = E('select', { 'class': 'wh-input' }, this.data.devices.map(function(device) {
			return option(device.id, device.name + ' · ' + device.mac, device.id === value.device);
		}));

		const actionSelect = E('select', { 'class': 'wh-input' }, [
			option('wake', '唤醒设备', value.action !== 'shutdown'),
			option('shutdown', '远程关机', value.action === 'shutdown')
		]);

		const actionNote = E('p', { 'class': 'wh-remote-note' },
			'定时关机会使用设备「远程关机」中保存的 SSH 认证方式和关机命令。');

		const syncAction = function() {
			actionNote.style.display = actionSelect.value === 'shutdown' ? '' : 'none';
		};

		actionSelect.addEventListener('change', syncAction);
		syncAction();

		const nameInput = E('input', {
			'class': 'wh-input',
			'type': 'text',
			'maxlength': '64',
			'placeholder': '例如：工作日开机',
			'value': value.name || ''
		});

		const typeSelect = E('select', { 'class': 'wh-input' }, [
			option('daily', '每天', value.type === 'daily'),
			option('weekly', '每周', value.type === 'weekly'),
			option('once', '一次性', value.type === 'once')
		]);

		const timeInput = E('input', {
			'class': 'wh-input',
			'type': 'time',
			'value': value.time || '07:30'
		});

		const dayValues = (value.days || '1,2,3,4,5').split(',');
		const dayBoxes = {};
		const dayPicker = E('div', { 'class': 'wh-days' }, [
			[ 1, '一' ], [ 2, '二' ], [ 3, '三' ], [ 4, '四' ], [ 5, '五' ], [ 6, '六' ], [ 0, '日' ]
		].map(function(item) {
			const checkbox = E('input', { 'type': 'checkbox' });
			checkbox.checked = dayValues.indexOf(String(item[0])) !== -1;
			dayBoxes[item[0]] = checkbox;

			const label = E('label', { 'class': 'wh-day' + (checkbox.checked ? ' is-checked' : '') }, [
				checkbox,
				E('span', {}, item[1])
			]);

			checkbox.addEventListener('change', function() {
				label.classList.toggle('is-checked', checkbox.checked);
			});

			return label;
		}));

		const dateInput = E('input', {
			'class': 'wh-input',
			'type': 'date',
			'value': value.date || ''
		});

		const enabledInput = E('input', { 'type': 'checkbox' });
		enabledInput.checked = value.enabled !== false;

		const weeklyField = field('星期', dayPicker, '至少选择一天');
		const onceField = field('执行日期', dateInput, '仅执行一次');

		const syncType = function() {
			weeklyField.style.display = typeSelect.value === 'weekly' ? '' : 'none';
			onceField.style.display = typeSelect.value === 'once' ? '' : 'none';
		};
		typeSelect.addEventListener('change', syncType);
		syncType();

		const errorBox = E('div', { 'class': 'wh-form-error', 'id': 'wh-form-error' });
		errorBox.style.display = 'none';

		const saveButton = E('button', {
			'class': 'wh-btn wh-btn-primary',
			'type': 'submit'
		}, isEdit ? '保存修改' : '创建定时');

		const form = E('form', {
			'class': 'wh-form',
			'submit': L.bind(function(ev) {
				ev.preventDefault();

				const time = timeInput.value.trim();
				const type = typeSelect.value;
				const action = actionSelect.value;
				const date = dateInput.value.trim();
				const days = Object.keys(dayBoxes).filter(function(day) {
					return dayBoxes[day].checked;
				}).sort(function(a, b) { return Number(a) - Number(b); });
				const target = (this.data.devices || []).find(L.bind(function(device) {
					return device.id === deviceSelect.value;
				}, this));

				if (!validTime(time))
					return showFormError('时间格式不正确，请使用 HH:MM');
				if (type === 'weekly' && !days.length)
					return showFormError('请至少选择一个星期');
				if (type === 'once' && !validDate(date))
					return showFormError('请选择有效的执行日期');
				if (action === 'shutdown' && target) {
					if (!target.shutdown)
						return showFormError('该设备未启用远程关机，请先编辑设备并开启');
					if (!target.ip)
						return showFormError('定时关机需要设备填写 IP 地址');
					if (target.ssh_auth === 'password' && !target.ssh_password_set)
						return showFormError('该设备使用密码登录，但还没有保存 SSH 密码');
				}

				showFormError('');
				setButtonBusy(saveButton, true, '保存中…');

				const args = [
					deviceSelect.value,
					nameInput.value.trim(),
					action,
					type,
					time,
					type === 'weekly' ? days.join(',') : '',
					type === 'once' ? date : '',
					enabledInput.checked
				];
				const promise = isEdit
					? callScheduleUpdate.apply(null, [ schedule.id ].concat(args))
					: callScheduleAdd.apply(null, args);

				promise.then(L.bind(function(result) {
					if (!result || result.ok === false)
						throw new Error(result && result.error ? result.error : '保存失败');

					ui.hideModal();
					this.toast(isEdit ? '定时任务已保存' : '定时任务已创建', 'success');
					this.reloadOverview().then(L.bind(function() {
						this.refreshStatus(true);
					}, this)).catch(L.bind(function(error) {
						this.toast(error.message || '刷新定时任务失败', 'error');
					}, this));
				}, this)).catch(function(error) {
					setButtonBusy(saveButton, false);
					saveButton.textContent = isEdit ? '保存修改' : '创建定时';
					showFormError(error.message || '保存失败');
				});
			}, this)
		}, [
			E('div', { 'class': 'wh-form-grid' }, [
				field('设备', deviceSelect, '选择要唤醒或关机的设备'),
				field('执行操作', actionSelect, '唤醒发送魔术包；关机使用设备的 SSH 设置'),
				field('任务名称', nameInput, '可选，留空时显示为「定时任务」')
			]),
			actionNote,
			E('div', { 'class': 'wh-form-grid' }, [
				field('重复方式', typeSelect, '每天、每周或只执行一次'),
				field('执行时间', timeInput, '在该时间执行所选操作')
			]),
			weeklyField,
			onceField,
			E('label', { 'class': 'wh-check-row' }, [
				enabledInput,
				E('span', {}, '创建后立即启用')
			]),
			errorBox,
			E('div', { 'class': 'wh-modal-actions' }, [
				E('button', {
					'class': 'wh-btn wh-btn-ghost',
					'type': 'button',
					'click': ui.hideModal
				}, '取消'),
				saveButton
			])
		]);

		ui.showModal(isEdit ? '编辑定时任务' : '新建定时任务', [ form ]);
	},

	handleToggleSchedule: function(schedule, enabled) {
		return callScheduleToggle(schedule.id, enabled).then(L.bind(function(result) {
			if (!result || result.ok === false)
				throw new Error(result && result.error ? result.error : '操作失败');

			this.toast(enabled ? '定时任务已启用' : '定时任务已暂停', 'success');
			return this.reloadOverview();
		}, this)).catch(L.bind(function(error) {
			this.toast(error.message || '操作失败', 'error');
			return this.reloadOverview();
		}, this));
	},

	handleDeleteSchedule: function(schedule) {
		this.confirm('删除定时任务', '确定要删除「' + (schedule.name || schedule.device_name + ' 的定时任务') + '」吗？', '删除', L.bind(function() {
			return callScheduleDelete(schedule.id).then(L.bind(function(result) {
				if (!result || result.ok === false)
					throw new Error(result && result.error ? result.error : '删除失败');

				this.toast('定时任务已删除', 'success');
				return this.reloadOverview();
			}, this));
		}, this));
	},

	handleSettingsSave: function() {
		const refresh = this.root.querySelector('#wh-set-refresh');
		const port = this.root.querySelector('#wh-set-port');
		const broadcast = this.root.querySelector('#wh-set-broadcast');
		const iface = this.root.querySelector('#wh-set-iface');

		if (!validPort(port.value))
			return this.toast('默认端口必须在 1-65535 之间', 'error');
		if (broadcast.value.trim() && !validIpv4(broadcast.value.trim()))
			return this.toast('默认广播地址格式不正确', 'error');

		return callSettingsSet(
			String(refresh.value),
			String(port.value),
			broadcast.value.trim(),
			iface.value.trim()
		).then(L.bind(function(result) {
			if (!result || result.ok === false)
				throw new Error(result && result.error ? result.error : '保存失败');

			this.toast('设置已保存', 'success');
			return this.reloadOverview();
		}, this)).catch(L.bind(function(error) {
			this.toast(error.message || '保存失败', 'error');
		}, this));
	},

	handleServiceRestart: function() {
		this.toast('正在重启定时服务…', 'info');

		return callServiceRestart().then(L.bind(function(result) {
			if (result && result.ok) {
				if (result.service)
					this.data.service = result.service;
				this.updateServiceUI();
				this.toast('定时服务已重启', 'success');
			}
			else {
				this.toast((result && result.message) || '服务重启失败', 'error');
			}
		}, this)).catch(L.bind(function(error) {
			this.toast(error.message || '服务重启失败', 'error');
		}, this));
	},

	handleActivityClear: function() {
		return callActivityClear().then(L.bind(function(result) {
			if (!result || result.ok === false)
				throw new Error(result && result.error ? result.error : '清空失败');

			this.data.activity = [];
			this.toast('活动记录已清空', 'success');
			return this.reloadOverview();
		}, this)).catch(L.bind(function(error) {
			this.toast(error.message || '清空失败', 'error');
		}, this));
	},

	confirm: function(title, message, confirmLabel, action) {
		const confirmButton = E('button', {
			'class': 'wh-btn wh-btn-danger',
			'click': function() {
				setButtonBusy(confirmButton, true, '处理中…');

				Promise.resolve(action()).then(function() {
					ui.hideModal();
				}).catch(L.bind(function(error) {
					setButtonBusy(confirmButton, false);
					confirmButton.textContent = confirmLabel;
					this.toast(error.message || '操作失败', 'error');
				}, this));
			}
		}, confirmLabel);

		ui.showModal(title, [
			E('div', { 'class': 'wh-confirm' }, [
				E('div', { 'class': 'wh-confirm-icon' }, [ iconNode('alert') ]),
				E('p', {}, message)
			]),
			E('div', { 'class': 'wh-modal-actions' }, [
				E('button', {
					'class': 'wh-btn wh-btn-ghost',
					'type': 'button',
					'click': ui.hideModal
				}, '取消'),
				confirmButton
			])
		]);
	},

	toast: function(message, type) {
		let host = document.getElementById('wh-toasts');

		if (!host) {
			host = E('div', { 'id': 'wh-toasts', 'class': 'wh-toasts' });
			document.body.appendChild(host);
		}

		const icon = type === 'success' ? 'check' : (type === 'error' ? 'alert' : 'info');
		const toast = E('div', { 'class': 'wh-toast wh-toast-' + (type || 'info') }, [
			E('span', { 'class': 'wh-toast-icon' }, [ iconNode(icon, true) ]),
			E('span', {}, message)
		]);

		host.appendChild(toast);

		window.setTimeout(function() {
			toast.classList.add('is-leaving');
			window.setTimeout(function() {
				if (toast.parentNode)
					toast.parentNode.removeChild(toast);
			}, 220);
		}, 3200);
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
