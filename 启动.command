#!/bin/zsh
cd "${0:A:h}"
if ! command -v node >/dev/null; then
  source ~/.zshrc
fi
(sleep 1; open http://127.0.0.1:4387) &
npm start
