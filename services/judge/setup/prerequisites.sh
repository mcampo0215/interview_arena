#!/bin/bash
# Only invoked in the NEW InterviewArenaJudge distribution after owner approval.
set -euo pipefail
test "${WSL_DISTRO_NAME:-}" = InterviewArenaJudge
test "$(id -u)" = 0
test "$(uname -m)" = x86_64
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends ca-certificates curl gnupg python3 skopeo umoci
curl --proto '=https' --tlsv1.2 --fail --silent --show-error https://gvisor.dev/archive.key -o /tmp/interviewarena-gvisor.key
gpg --batch --dearmor --output /usr/share/keyrings/interviewarena-gvisor.gpg /tmp/interviewarena-gvisor.key
printf '%s\n' 'deb [arch=amd64 signed-by=/usr/share/keyrings/interviewarena-gvisor.gpg] https://storage.googleapis.com/gvisor/releases release main' > /etc/apt/sources.list.d/interviewarena-gvisor.list
apt-get update
apt-get install -y --no-install-recommends runsc
apt-mark hold runsc
useradd --system --create-home --shell /usr/sbin/nologin ia-judge
install -d -m 0755 /opt/interviewarena-judge
dpkg-query -W runsc python3 skopeo umoci > /opt/interviewarena-judge/prerequisite-versions.txt
cat > /etc/wsl.conf <<'WSLCONF'
[boot]
systemd=true
[automount]
enabled=false
mountFsTab=false
[interop]
enabled=false
appendWindowsPath=false
[user]
default=ia-judge
WSLCONF
printf '%s\n' 'Prerequisites installed; no submission service or web endpoint has been enabled.'
