#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  source ~/.zshrc
fi
export PORT=4387
# 预览服务占用默认端口时，为独立启动的实例选一个空闲端口。
while lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; do
  (( PORT++ ))
  if (( PORT > 4397 )); then echo "没有可用端口"; exit 1; fi
done
(
  for attempt in {1..30}; do
    if curl --noproxy '*' -fs "http://127.0.0.1:$PORT/provider" >/dev/null; then
      open "http://127.0.0.1:$PORT/"
      break
    fi
    sleep 0.3
  done
) &
echo "请保持此窗口打开，关闭后手机和电脑将无法查询路线。"
node --env-file-if-exists=.env server.js
