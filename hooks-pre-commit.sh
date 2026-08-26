#!/bin/sh
# ---------------------------------------------------------------------------
# LIVE SCORING GUARD
#
# The dart path is load-bearing and has been broken twice by agents "tidying"
# it. These files are frozen. A commit touching any of them is REFUSED unless
# the human explicitly opts in for that one commit:
#
#   ALLOW_SCORING_EDIT=1 git commit ...
#
# Files are protected because a wrong byte here silently drops every throw and
# nothing else in the app looks broken.
# ---------------------------------------------------------------------------

PROTECTED="ble.js scorer.js tests/ble-frame.test.js"

staged=$(git diff --cached --name-only)
hits=""
for f in $PROTECTED; do
  for s in $staged; do
    [ "$f" = "$s" ] && hits="$hits $f"
  done
done

if [ -n "$hits" ] && [ "$ALLOW_SCORING_EDIT" != "1" ]; then
  echo ""
  echo "COMMIT BLOCKED - live scoring files are frozen:"
  for h in $hits; do echo "    $h"; done
  echo ""
  echo "  ble.js  is the BLE frame parser. The board sends header 0xA1."
  echo "          Requiring 0xA2 drops every dart silently. See AGENTS.md Section 0."
  echo ""
  echo "  If the change is genuinely needed and you have TESTED IT ON THE REAL BOARD:"
  echo "      ALLOW_SCORING_EDIT=1 git commit ..."
  echo ""
  exit 1
fi

# Whenever scoring code changes, the frame tests must pass.
if [ -n "$hits" ]; then
  echo "Running scoring regression tests..."
  if ! npm test --silent; then
    echo ""
    echo "COMMIT BLOCKED - npm test failed. Live scoring is broken; fix it first."
    echo ""
    exit 1
  fi
fi

exit 0
