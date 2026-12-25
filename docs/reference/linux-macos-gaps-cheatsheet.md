# Linux & macOS gaps cheatsheet (non-overlapping knowledge)

**Purpose:** the base model already knows common Linux/macOS basics (`ls -la`, `cp`, `mv`, `cat`, `grep`, `find -size`, `ps aux`, `pkill`, `systemctl status/restart`, `chmod`, `tail`, `uname`, `apt update/upgrade`, `ifconfig`, `sw_vers`, `df -h`, `killall Finder`, `xcode-select --install`). This sheet keeps **only the less-known / error-prone gaps** so nothing overlaps.

## A. Known misses from testing
| Task | Correct command |
|---|---|
| Total disk usage of current dir, human-readable (Linux) | `du -sh .` (not `du -h .`, which lists every subfolder) |
| List hardware network ports/services (macOS) | `networksetup -listallhardwareports` |

## B. Linux — less-common admin commands & flags
| Task | Command |
|---|---|
| Listening sockets with process names | `sudo ss -tulpn` |
| Process using port 8080 | `sudo lsof -i :8080` |
| Listening TCP only, numeric, no DNS lookup (mac/Linux) | `sudo lsof -nP -iTCP -sTCP:LISTEN` |
| Journal for one service, last 100 lines, no pager | `journalctl -u nginx -n 100 --no-pager` |
| Follow journal | `journalctl -f` |
| Previous boot logs | `journalctl -b -1` |
| Recent errors from journal | `journalctl -xe` |
| Failed systemd units | `systemctl --failed` |
| All systemd timers | `systemctl list-timers --all` |
| Set default boot target to text mode | `sudo systemctl set-default multi-user.target` |
| Flush systemd-resolved DNS cache | `sudo resolvectl flush-caches` |
| DNS status / servers | `resolvectl status` |
| UFW verbose status / allow / enable | `sudo ufw status verbose`, `sudo ufw allow 80/tcp`, `sudo ufw enable` |
| firewalld summary | `sudo firewall-cmd --list-all` |
| nftables ruleset | `sudo nft list ruleset` |
| Brief interface IPv4/IPv6 | `ip -br a` |
| Route used to reach 8.8.8.8 | `ip route get 8.8.8.8` |
| Active NetworkManager connections | `nmcli con show --active` |
| Wi-Fi scan with nmcli | `nmcli dev wifi list` |
| Block devices with FS/UUID | `lsblk -f`, `blkid` |
| Mount tree | `findmnt` |
| SMART health | `sudo smartctl -a /dev/sda` |
| Filesystem check | `sudo fsck -f /dev/sda1` |
| Which package owns a file | `dpkg -S /path/to/file` (Debian), `rpm -qf /path` (RHEL) |
| Remove unused dependencies | `sudo apt autoremove` |
| Full upgrade | `sudo apt full-upgrade` |
| Top CPU processes with columns | `ps -eo pid,ppid,%cpu,%mem,cmd --sort=-%cpu \| head` |
| Processes listening on ports (alternative) | `sudo netstat -tulpn` |
| Kernel ring buffer with timestamps | `sudo dmesg -T` |
| Last boot time | `who -b`, `last reboot` |
| Uptime pretty | `uptime -p` |
| Set timezone | `sudo timedatectl set-timezone UTC` |
| Host summary | `hostnamectl` |
| View cron | `crontab -l`; edit `crontab -e` |
| Find files and run command | `find /var/log -name "*.log" -exec gzip {} \;` |
| Replace in place (GNU) | `sed -i 's/old/new/g' file` |

## C. macOS — less-common admin commands & flags
| Task | Command |
|---|---|
| Hardware network ports | `networksetup -listallhardwareports` |
| Network services list | `networksetup -listallnetworkservices` |
| DNS servers for Wi-Fi | `networksetup -getdnsservers Wi-Fi` |
| Set DNS for Wi-Fi | `sudo networksetup -setdnsservers Wi-Fi 8.8.8.8 8.8.4.4` |
| Current Wi-Fi network | `networksetup -getairportnetwork en0` |
| Interface info | `networksetup -getinfo Wi-Fi` |
| DNS resolver configuration | `scutil --dns` |
| Computer name via scutil | `scutil --get ComputerName` |
| Flush DNS cache | `sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder` |
| Application firewall state | `/usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate` |
| Enable application firewall | `sudo /usr/libexec/ApplicationFirewall/socketfilterfw --setglobalstate on` |
| launchd services | `launchctl list`; system domain `sudo launchctl print system` |
| Load/unload launch daemon | `sudo launchctl load /Library/LaunchDaemons/x.plist`, `sudo launchctl unload /Library/LaunchDaemons/x.plist` |
| List disks | `diskutil list`; info `diskutil info disk0`; APFS `diskutil apfs list` |
| Verify/repair volume | `diskutil verifyVolume /`, `sudo diskutil repairVolume /` |
| Mount/unmount volume | `diskutil mount disk2s1`, `diskutil unmount disk2s1` |
| Erase disk as APFS | `diskutil eraseDisk APFS MyDisk disk2` |
| Create/attach/detach disk image | `hdiutil create -size 10g -fs APFS my.dmg`, `hdiutil attach my.dmg`, `hdiutil detach /Volumes/MyDisk` |
| Power settings / battery | `pmset -g`, `pmset -g batt` |
| Sleep display / sleep now | `pmset displaysleepnow`, `pmset sleepnow` |
| Keep awake | `caffeinate -d` |
| Sleep/wake log | `pmset -g log \| grep -E 'Sleep\|Wake'` |
| Read/write preferences | `defaults read com.apple.dock`, `defaults write com.apple.dock autohide -bool true; killall Dock` |
| Unified log last 5 min | `log show --last 5m` |
| Unified log kernel last hour | `log show --last 1h --predicate 'process == "kernel"'` |
| Stream unified log | `log stream` |
| Spotlight search / metadata | `mdfind "name == 'report.pdf'"`, `mdls file.pdf` |
| Clipboard | `pbcopy < file.txt`, `pbpaste` |
| Extended attributes | `xattr -l file`, `xattr -d com.apple.quarantine file` |
| System info profiler types | `system_profiler SPHardwareDataType`, `SPDisplaysDataType`, `SPStorageDataType`, `SPPowerDataType` |
| Software updates | `softwareupdate -l`, `sudo softwareupdate -i -a` |
| Xcode tools | `xcode-select --install`, `xcode-select -p`, `xcodebuild -version` |
| Gatekeeper / SIP | `spctl --status`, `csrutil status` |
| Homebrew casks/services | `brew install --cask firefox`, `brew services list`, `brew list --cask` |
| Users via Directory Services | `dscl . -list /Users`, `sudo dseditgroup -o edit -a alice -t user admin` |
| Create user | `sudo sysadminctl -addUser alice -password 'pass'` |
| Time zone | `sudo systemsetup -gettimezone`, `sudo systemsetup -settimezone UTC` |
| Boot time | `sysctl kern.boottime` |
| Open app / folder / file | `open -a Safari`, `open .`, `open file.pdf` |
| Show hidden Finder files | `defaults write com.apple.finder AppleShowAllFiles -bool true; killall Finder` |
| Hide/show all via chflags | `chflags hidden file`, `chflags nohidden file` |

## D. BSD (macOS) vs GNU (Linux) differences (common mistakes)
| Task | Linux (GNU) | macOS (BSD) |
|---|---|---|
| In-place sed edit | `sed -i 's/a/b/g' file` | `sed -i '' 's/a/b/g' file` |
| Date yesterday | `date -d 'yesterday' +%F` | `date -v-1d +%F` |
| Stat size | `stat -c '%s' file` | `stat -f '%z' file` |
| Readlink canonical | `readlink -f path` | `realpath path` (or `greadlink -f`) |
| Sort by numeric/human | `sort -h` / `du -h --max-depth=1` | `du -d 1 -h`; `sort -h` available on newer macOS |
| xargs | GNU flags like `xargs -r` | BSD xargs lacks `-r` |
| `ps` wide output | `ps aux` | `ps aux` or `ps -axo pid,comm` |
