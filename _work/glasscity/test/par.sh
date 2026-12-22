#!/bin/bash
# Parts of the play and physics tests at the same time (at most 7); prints the last line of each and what failed.
#   bash test/par.sh play:walk play2:heli phys:leap ...      whole logs: out/log/
cd "$(dirname "$0")/.." || exit 1
mkdir -p out/log
for t in "$@"; do
  f=${t%%:*}; p=${t#*:}
  timeout 170 node test/$f.mjs --only $p > out/log/$f.$p.txt 2>&1 &
  while [ $(jobs -rp | wc -l) -ge 7 ]; do sleep 0.2; done
done
wait
for t in "$@"; do
  f=${t%%:*}; p=${t#*:}
  echo "== $f $p: $(tail -1 out/log/$f.$p.txt | cut -c1-120)"
  grep -E "FAIL|Error" out/log/$f.$p.txt | cut -c1-260 | head -8
done
