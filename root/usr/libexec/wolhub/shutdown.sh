#!/bin/sh
# WOL Hub - remote shutdown runner.
#
# Used by both the manual "power" button (rpcd) and the scheduler.  It reads
# the device SSH settings from UCI, then runs the configured shutdown command
# on the target Linux host.  Key and password authentication are supported;
# passwords are never placed on the ssh command line, they are passed through
# a mode-0600 temporary file created for this run only.

RUN_DIR=/tmp/wolhub
ACTIVITY_FILE="$RUN_DIR/activity.log"
UCI=$(command -v uci 2>/dev/null || echo /sbin/uci)

DEVICE_ID="${1:-}"
SOURCE="${2:-manual}"
SCHEDULE_ID="${3:-}"

[ "$SOURCE" = "schedule" ] || SOURCE="manual"

mkdir -p "$RUN_DIR" || exit 1

sanitize() {
	printf '%s' "$*" | tr '\t\r\n' '   '
}

# Read UCI values through the command instead of config_get().  config_get()
# uses eval internally, which would let shell metacharacters in a saved SSH
# password (or other user supplied field) escape into the local shell.
uci_get() {
	_uci_value=$("$UCI" -q get "wolhub.$DEVICE_ID.$1" 2>/dev/null) || _uci_value="$2"
	printf '%s' "$_uci_value"
}

log_event() {
	_level="$1"
	_message="$2"

	if [ -f "$ACTIVITY_FILE" ]; then
		_size=$(wc -c < "$ACTIVITY_FILE" 2>/dev/null || echo 0)
		if [ "$_size" -gt 131072 ]; then
			tail -n 300 "$ACTIVITY_FILE" > "$ACTIVITY_FILE.tmp" 2>/dev/null &&
				mv "$ACTIVITY_FILE.tmp" "$ACTIVITY_FILE"
		fi
	fi

	printf '%s\t%s\t%s\t%s\t%s\t%s\n' \
		"$(date +%s)" "$_level" "$DEVICE_ID" "$(sanitize "$DEVICE_NAME")" \
		"$SOURCE" "$(sanitize "$_message")" >> "$ACTIVITY_FILE"
}

fail() {
	log_event "error" "$*"
	printf '%s\n' "$*" >&2
	exit 1
}

valid_ipv4() {
	case "$1" in
		''|*[!0-9.]*) return 1 ;;
	esac

	_old_ifs="$IFS"
	IFS='.'
	set -- $1
	IFS="$_old_ifs"

	[ "$#" -eq 4 ] || return 1

	for _octet in "$@"; do
		case "$_octet" in
			0|[1-9]|[1-9][0-9]|1[0-9][0-9]|2[0-4][0-9]|25[0-5]) ;;
			*) return 1 ;;
		esac
	done

	return 0
}

valid_port() {
	case "$1" in
		''|*[!0-9]*) return 1 ;;
	esac

	[ "$1" -ge 1 ] 2>/dev/null && [ "$1" -le 65535 ] 2>/dev/null
}

valid_user() {
	case "$1" in
		''|[!A-Za-z0-9_]*|*[!A-Za-z0-9_.-]*) return 1 ;;
	esac

	[ "${#1}" -le 32 ]
}

[ "$("$UCI" -q get "wolhub.$DEVICE_ID" 2>/dev/null)" = "device" ] ||
	fail "设备不存在或已被删除"

DEVICE_NAME=$(uci_get name "$DEVICE_ID")
DEVICE_SHUTDOWN=$(uci_get shutdown '0')

case "$DEVICE_SHUTDOWN" in
	1|true|on|yes|enabled) ;;
	*) fail "该设备未启用远程关机" ;;
esac

IP=$(uci_get ip '')
SSH_USER=$(uci_get ssh_user 'root')
SSH_PORT=$(uci_get ssh_port '22')
SSH_KEY=$(uci_get ssh_key '')
SSH_AUTH=$(uci_get ssh_auth 'key')
SHUTDOWN_CMD=$(uci_get shutdown_cmd 'systemctl poweroff')

[ -n "$IP" ] || fail "远程关机需要为设备填写有效的 IP 地址"
valid_ipv4 "$IP" || fail "远程关机需要为设备填写有效的 IP 地址"
valid_user "$SSH_USER" || fail "SSH 用户名格式不正确"
valid_port "$SSH_PORT" || fail "SSH 端口必须在 1-65535 之间"
[ -n "$SHUTDOWN_CMD" ] || fail "关机命令不能为空"
[ "${#SHUTDOWN_CMD}" -le 200 ] || fail "关机命令不能超过 200 个字符"

[ "$SSH_AUTH" = "password" ] || SSH_AUTH="key"

if [ "$SSH_AUTH" = "key" ]; then
	if [ -n "$SSH_KEY" ]; then
		case "$SSH_KEY" in
			/*) ;;
			*) fail "SSH 私钥路径必须是绝对路径" ;;
		esac
		case "$SSH_KEY" in
			*' '*) fail "SSH 私钥路径不能包含空格" ;;
		esac
		[ -f "$SSH_KEY" ] || fail "SSH 私钥文件不存在或路径无效"
	fi
else
	SSH_PASSWORD=$(uci_get ssh_password '')
	[ -n "$SSH_PASSWORD" ] || fail "该设备使用密码登录，但没有保存 SSH 密码"
	command -v sshpass >/dev/null 2>&1 ||
		fail "未安装 sshpass，无法使用密码登录，请先安装 sshpass"
fi

command -v ssh >/dev/null 2>&1 ||
	fail "未安装 SSH 客户端，请先安装 openssh-client"

PASS_FILE=''
cleanup() {
	[ -n "$PASS_FILE" ] && rm -f "$PASS_FILE"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' HUP TERM

if [ "$SSH_AUTH" = "password" ]; then
	umask 077
	PASS_FILE=$(mktemp "$RUN_DIR/.sshpass.XXXXXX" 2>/dev/null) ||
		fail "无法创建临时密码文件"
	# Feed the password through a here-document instead of printf's argv so
	# it never appears in a process argument list.
	cat > "$PASS_FILE" <<EOF
$SSH_PASSWORD
EOF
	[ "$?" -eq 0 ] || fail "无法写入临时密码文件"
	chmod 600 "$PASS_FILE" 2>/dev/null

	set -- sshpass -f "$PASS_FILE" ssh -n -T \
		-o PubkeyAuthentication=no \
		-o PreferredAuthentications=password,keyboard-interactive \
		-o NumberOfPasswordPrompts=1 \
		-o StrictHostKeyChecking=accept-new \
		-o ConnectTimeout=8 \
		-o LogLevel=ERROR
else
	set -- ssh -n -T \
		-o BatchMode=yes \
		-o StrictHostKeyChecking=accept-new \
		-o ConnectTimeout=8 \
		-o LogLevel=ERROR
fi

[ "$SSH_AUTH" = "key" ] && [ -n "$SSH_KEY" ] && set -- "$@" -i "$SSH_KEY"
set -- "$@" -p "$SSH_PORT" "$SSH_USER@$IP" "$SHUTDOWN_CMD"

OUTPUT=$("$@" 2>&1)
RC=$?
DETAIL=$(printf '%s' "$OUTPUT" | tr '\r\n' '  ' | cut -c1-500)

# systemctl poweroff can tear down the SSH session before ssh gets an exit
# status.  Treat that specific disconnect as success; authentication and
# connection failures still surface as errors.
if [ "$RC" -ne 0 ]; then
	case "$OUTPUT" in
		*"Permission denied"*|*"Host key verification failed"*|*"Connection refused"*|*"No route to host"*|*"Connection timed out"*|*"Authentication failed"*|*"Too many authentication failures"*)
			;;
		*"closed by remote host"*|*"Connection reset by peer"*|*"Broken pipe"*)
			RC=0
			;;
	esac
fi

if [ "$RC" -eq 0 ]; then
	MESSAGE="远程关机命令已执行"
	[ -n "$DETAIL" ] && MESSAGE="$MESSAGE：$DETAIL"
	log_event "success" "$MESSAGE"

	if [ "$SOURCE" = "schedule" ] && [ -n "$SCHEDULE_ID" ]; then
		NOW=$(date +%s)
		"$UCI" -q set "wolhub.$SCHEDULE_ID.last_run=$NOW" 2>/dev/null
		[ "$("$UCI" -q get "wolhub.$SCHEDULE_ID.type" 2>/dev/null)" = "once" ] &&
			"$UCI" -q set "wolhub.$SCHEDULE_ID.enabled=0" 2>/dev/null
		"$UCI" -q commit wolhub 2>/dev/null
		chmod 600 /etc/config/wolhub 2>/dev/null
	fi

	exit 0
fi

MESSAGE="远程关机失败"
[ -n "$DETAIL" ] && MESSAGE="$MESSAGE：$DETAIL"
log_event "error" "$MESSAGE"
printf '%s\n' "$MESSAGE" >&2
exit 1
