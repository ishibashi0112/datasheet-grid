#!/bin/bash
# C3 のディレクトリで動いている自分の next / node のプロセスだけを PID で止める(シェルは止めない)
for p in $(ls /proc | grep -E '^[0-9]+$'); do
  [ "$p" = "$$" ] && continue
  cwd=$(readlink /proc/$p/cwd 2>/dev/null)
  case "$cwd" in
    *dogfood-ct/C3*)
      a0=$(tr '\0' '\n' < /proc/$p/cmdline 2>/dev/null | head -1)
      case "$a0" in
        node|*/node|npm|next-server*|sh) 
          cmd=$(tr '\0' ' ' < /proc/$p/cmdline 2>/dev/null)
          case "$cmd" in *"next start"*|*"next dev"*|*next-server*|*"next build"*|*".next/"*) echo "kill $p ${cmd:0:80}"; kill $p 2>/dev/null;; esac;;
      esac;;
  esac
done
