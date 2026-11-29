#!/bin/sh
# WOL Hub - LAN presence detection.
#
# Output format (tab separated):
#   @<epoch>
#   <device-id> <state> <method> <ip> <latency-ms> <seen-epoch>
#
# Detection is performed in parallel for all configured devices.  The script
# only reads UCI, ip neigh and /proc/net/arp, it never changes persistent configuration.

. /lib/functions.sh

NOW=$(date +%s)
TMP="${TMPDIR:-/tmp}/wolhub-status.$$"
ARP_FILE=/proc/net/arp

rm -rf "$TMP"
mkdir -p "$TMP" || exit 1
trap 'rm -rf "$TMP"' EXIT INT TERM

config_load wolhub 2>/dev/null
config_get PING_TIMEOUT globals detect_timeout '1'
case "$PING_TIMEOUT" in
	1|2|3|4|5) ;;
	*) PING_TIMEOUT=1 ;;
esac

HAS_NC=0
command -v nc >/dev/null 2>&1 && HAS_NC=1

HAS_IP=0
command -v ip >/dev/null 2>&1 && HAS_IP=1

ipv4_ok() {
	case "$1" in
		''|*[!0-9.]*|.*|*.|*..*) return 1 ;;
	esac

	_old_ifs=$IFS
	IFS=.
	set -- $1
	IFS=$_old_ifs

	[ "$#" -eq 4 ] || return 1
	for _oct in "$@"; do
		case "$_oct" in
			''|*[!0-9]*) return 1 ;;
		esac
		[ "$_oct" -le 255 ] || return 1
	done
	return 0
}

arp_lookup() {
	[ -r "$ARP_FILE" ] || return 0
	awk -v mac="$1" '
		tolower($4) == mac && $3 ~ /^0x0?2$/ { print $1; exit }
	' "$ARP_FILE" 2>/dev/null
}

neigh_lookup() {
	[ "$HAS_IP" = 1 ] || return 0
	ip neigh show 2>/dev/null | awk -v mac="$1" '
		tolower($5) == mac { print $1, $NF; exit }
	'
}

ping_probe() {
	PROBE_LAT=''
	_out=$(ping -c 1 -W "$PING_TIMEOUT" "$1" 2>/dev/null) || return 1
	PROBE_LAT=$(printf '%s\n' "$_out" | sed -n 's/.*time=\([0-9.]*\).*/\1/p' | head -n 1)
	return 0
}

tcp_probe() {
	[ "$HAS_NC" = 1 ] || return 1
	case "$2" in
		''|*[!0-9]*) return 1 ;;
	esac
	[ "$2" -ge 1 ] && [ "$2" -le 65535 ] || return 1
	nc -w 1 "$1" "$2" < /dev/null > /dev/null 2>&1
}

check_device() {
	_sid="$1"

	config_get _mac "$_sid" mac ''
	[ -n "$_mac" ] || return 0

	config_get _ip "$_sid" ip ''
	config_get _detect "$_sid" detect 'auto'
	config_get _tcp_port "$_sid" tcp_port ''

	_mac=$(printf '%s' "$_mac" | tr 'A-Z' 'a-z')
	_arp_ip=$(arp_lookup "$_mac")
	_neigh=$(neigh_lookup "$_mac")
	_neigh_ip=''
	_neigh_state=''
	if [ -n "$_neigh" ]; then
		set -- $_neigh
		_neigh_ip="$1"
		_neigh_state="$2"
	fi
	[ -n "$_ip" ] || _ip="$_neigh_ip"
	[ -n "$_ip" ] || _ip="$_arp_ip"

	(
		_state='offline'
		_method=''
		_lat=''
		_seen=''
		_probe_ip="$_ip"

		case "$_detect" in
			arp)
				if [ -n "$_neigh_ip" ]; then
					case "$_neigh_state" in
						FAILED|INCOMPLETE|'') ;;
						*) _state='online'; _method='arp'; _probe_ip="$_neigh_ip" ;;
					esac
				elif [ -n "$_arp_ip" ]; then
					_state='online'
					_method='arp'
					_probe_ip="$_arp_ip"
				fi
				;;
			ping)
				if ipv4_ok "$_ip" && ping_probe "$_ip"; then
					_state='online'
					_method='ping'
					_lat="$PROBE_LAT"
				fi
				;;
			tcp)
				if ipv4_ok "$_ip" && tcp_probe "$_ip" "$_tcp_port"; then
					_state='online'
					_method='tcp'
				fi
				;;
			*)
				if ipv4_ok "$_ip" && [ -n "$_tcp_port" ] && tcp_probe "$_ip" "$_tcp_port"; then
					_state='online'
					_method='tcp'
				elif ipv4_ok "$_ip" && ping_probe "$_ip"; then
					_state='online'
					_method='ping'
					_lat="$PROBE_LAT"
				elif [ -n "$_neigh_ip" ]; then
					case "$_neigh_state" in
						REACHABLE|DELAY|PROBE)
							_state='online'
							_method='arp'
							_probe_ip="$_neigh_ip"
							;;
					esac
				fi
				;;
		esac

		[ "$_state" = 'online' ] && _seen="$NOW"

		printf '%s\t%s\t%s\t%s\t%s\t%s\n' \
			"$_sid" "$_state" "$_method" "$_probe_ip" "$_lat" "$_seen" \
			> "$TMP/$_sid"
	) &
}

config_foreach check_device device
wait

printf '@%s\n' "$NOW"
if [ -d "$TMP" ]; then
	cat "$TMP"/* 2>/dev/null
fi

exit 0
