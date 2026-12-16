#!/bin/sh
# Call in a private temporary folder containing a copy of the IPK and filelist.txt.
set -eu
case "$PWD" in /tmp/uglab-*|/tmp/ug-mirrors-*) ;; *) exit 2;; esac
p=$(mktemp -d "$PWD/pristine.XXXXXX")
export IPKG_INSTROOT="$p"
mkdir -p "$p/usr/lib/opkg/info" "$p/etc/config" "$p/etc/init.d" "$p/usr/libexec" "$p/usr/share/luci/menu.d" "$p/usr/share/rpcd/acl.d" "$p/usr/share/rpcd/ucode" "$p/www/cgi-bin" "$p/www/luci-static/resources/view" "$p/etc/opkg" "$p/var/lock" "$p/tmp" "$p/lib/upgrade/keep.d"
awk -v RS='' '$0!~/^Package: luci-app-uplinkguard[[:space:]]/ {print $0 "\n"}' /usr/lib/opkg/status > "$p/usr/lib/opkg/status"
cp /usr/lib/opkg/info/*.list "$p/usr/lib/opkg/info/"
cat > "$p/etc/opkg.conf" <<'EOF'
dest root /
arch all 1
arch x86_64 10
EOF
opkg --offline-root "$p" --conf "$p/etc/opkg.conf" install "$PWD/$1"
[ -s filelist.txt ] || exit 6
n=0
while read -r hash file;do
 [ "$(sha256sum "$p$file"|cut -d' ' -f1)" = "$hash" ] || exit 4
 n=$((n+1))
done < filelist.txt
[ "$n" -eq 23 ] || exit 7
echo "offline fresh installation, $n hashes correct"
opkg --offline-root "$p" --conf "$p/etc/opkg.conf" remove luci-app-uplinkguard
[ ! -e "$p/usr/lib/uplinkguard/core.py" ] && [ ! -e "$p/www/luci-static/resources/view/uplinkguard/overview.js" ] || exit 5
echo "offline removal OK"
