#!/bin/sh
# WOL Hub - scheduled wake-up runner.
#
# procd keeps this script alive.  Every 15 seconds it reloads UCI and checks
# whether a one-shot, daily or weekly schedule is due in the current minute.
# A per-schedule "fired" stamp prevents duplicate packets while the loop runs
# multiple times within the same minute.

. /lib/functions.sh

RUN_DIR=/tmp/wolhub
LOG="$RUN_DIR/scheduler.log"
WAKE=/usr/libexec/wolhub/wake.uc
SHUTDOWN=/usr/libexec/wolhub/shutdown.sh
UCODE=/usr/bin/ucode

mkdir -p "$RUN_DIR"

log() {
	printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >> "$LOG"
}

rotate_log() {
	[ -f "$LOG" ] || return 0
	_size=$(wc -c < "$LOG" 2>/dev/null || echo 0)
	[ "$_size" -gt 131072 ] || return 0
	tail -n 300 "$LOG" > "$LOG.tmp" 2>/dev/null && mv "$LOG.tmp" "$LOG"
}

check_schedule() {
	_sid="$1"

	config_get _enabled "$_sid" enabled '1'
	case "$_enabled" in
		1|true|on|yes|enabled) ;;
		*) return 0 ;;
	esac

	config_get _time "$_sid" time ''
	[ "$_time" = "$NOW_HM" ] || return 0

	config_get _type "$_sid" type 'weekly'
	case "$_type" in
		daily)
			;;
		weekly)
			config_get _days "$_sid" days ''
			case ",$_days," in
				*",$NOW_DOW,"*) ;;
				*) return 0 ;;
			esac
			;;
		once)
			config_get _date "$_sid" date ''
			[ "$_date" = "$NOW_DATE" ] || return 0
			;;
		*)
			return 0
			;;
	esac

	_stamp="$NOW_DATE $NOW_HM"
	_fired_file="$RUN_DIR/fired_$_sid"
	[ "$(cat "$_fired_file" 2>/dev/null)" = "$_stamp" ] && return 0
	printf '%s\n' "$_stamp" > "$_fired_file"

	config_get _device "$_sid" device ''
	if [ -z "$_device" ]; then
		log "schedule $_sid has no device, skipped"
		return 0
	fi

	config_get _action "$_sid" action 'wake'
	[ "$_action" = "shutdown" ] || _action="wake"

	if [ "$_action" = "shutdown" ]; then
		log "schedule $_sid due, shutting down device $_device"
		/bin/sh "$SHUTDOWN" "$_device" schedule "$_sid" >> "$LOG" 2>&1
		_rc=$?
	else
		log "schedule $_sid due, waking device $_device"
		"$UCODE" "$WAKE" "$_device" schedule "$_sid" >> "$LOG" 2>&1
		_rc=$?
	fi

	if [ "$_rc" -eq 0 ]; then
		log "schedule $_sid $_action command completed"
	else
		log "schedule $_sid $_action command failed (rc=$_rc), will retry this minute"
		rm -f "$_fired_file"
	fi
	return 0
}

trap 'exit 0' INT TERM

log "scheduler started (pid $$)"

while :; do
	NOW_DATE=$(date '+%Y-%m-%d')
	NOW_HM=$(date '+%H:%M')
	NOW_DOW=$(date '+%w')

	config_load wolhub 2>/dev/null
	config_foreach check_schedule schedule

	rotate_log
	sleep 15
done
