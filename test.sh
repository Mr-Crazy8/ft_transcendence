#!/bin/bash
# Backend test suite for ft_transcendence
#
# Usage:
#   Terminal 1:  make back 2>&1 | tee /tmp/ft_backend.log
#   Terminal 2:  bash test_backend.sh
#
# Overrides (env vars):
#   BASE_URL     (default: http://localhost:8000)
#   BACKEND_LOG  (default: /tmp/ft_backend.log)

BASE="${BASE_URL:-http://localhost:8000}"
LOG="${BACKEND_LOG:-/tmp/ft_backend.log}"
COOKIE_A=/tmp/ft_cookie_a.txt
COOKIE_B=/tmp/ft_cookie_b.txt
TS=$(date +%s)

GREEN='\033[0;32m'; RED='\033[0;31m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'
PASSED=0; FAILED=0

section() { echo -e "\n${CYAN}━━━ $1 ━━━${NC}"; }
pass()    { echo -e "${GREEN}✓${NC} $1"; PASSED=$((PASSED+1)); }
fail()    { echo -e "${RED}✗${NC} $1"; FAILED=$((FAILED+1)); }

req() {
    local method=$1 url=$2 cookie=$3 data=$4
    local args=(-s -X "$method" -w "\n%{http_code}")
    [ -n "$cookie" ] && args+=(-b "$cookie" -c "$cookie")
    [ -n "$data" ] && args+=(-H "Content-Type: application/json" -d "$data")
    curl "${args[@]}" "$url"
}

check() {
    local name=$1 expected=$2 result=$3
    local status body
    status=$(echo "$result" | tail -1)
    body=$(echo "$result" | head -n -1)
    if [ "$status" = "$expected" ]; then
        pass "$name ($status)"
    else
        fail "$name (expected $expected, got $status) — body: $body"
    fi
}

# ── Pre-flight ──────────────────────────────────────────────────────
section "Pre-flight"
for i in {1..30}; do
    if curl -s -o /dev/null -m 2 "$BASE/docs"; then break; fi
    [ "$i" = "30" ] && { echo -e "${RED}Backend unreachable at $BASE${NC}"; exit 1; }
    sleep 1
done
pass "backend reachable at $BASE"

if [ ! -f "$LOG" ]; then
    echo -e "${YELLOW}⚠ $LOG not found — reset-flow tests will be SKIPPED${NC}"
    echo -e "  Restart backend with: make back 2>&1 | tee $LOG"
    RESET_ENABLED=0
else
    RESET_ENABLED=1
fi

rm -f "$COOKIE_A" "$COOKIE_B"

# ── 1. Register ─────────────────────────────────────────────────────
section "1. Register"
USER="user_$TS"; EMAIL="user_$TS@x.com"; PASS="password123"; NEWPASS="newpass456"

r=$(req POST "$BASE/auth/register" "" '{"username":"'"$USER"'","email":"'"$EMAIL"'","password":"'"$PASS"'"}')
check "register new user" "201" "$r"

r=$(req POST "$BASE/auth/register" "" '{"username":"other_'"$TS"'","email":"'"$EMAIL"'","password":"'"$PASS"'"}')
check "register duplicate email → 409" "409" "$r"

r=$(req POST "$BASE/auth/register" "" '{"username":"'"$USER"'","email":"other_'"$TS"'@x.com","password":"'"$PASS"'"}')
check "register duplicate username → 409" "409" "$r"

r=$(req POST "$BASE/auth/register" "" '{"username":"ab","email":"short_'$TS'@x.com","password":"'$PASS'"}')
check "register short username → 422" "422" "$r"

UPPER="Mixed_${TS}@X.COM"; LOWER=$(echo "$UPPER" | tr '[:upper:]' '[:lower:]')
r=$(req POST "$BASE/auth/register" "" '{"username":"mixed_'"$TS"'","email":"'"$UPPER"'","password":"'"$PASS"'"}')
check "register mixed-case email" "201" "$r"
r=$(req POST "$BASE/auth/login" "" '{"email":"'"$LOWER"'","password":"'"$PASS"'"}')
check "login with lowercase form" "200" "$r"

# ── 2. Login ────────────────────────────────────────────────────────
section "2. Login"
r=$(req POST "$BASE/auth/login" "$COOKIE_A" '{"email":"'"$EMAIL"'","password":"'"$PASS"'"}')
check "login correct → 200" "200" "$r"

r=$(req POST "$BASE/auth/login" "" '{"email":"'"$EMAIL"'","password":"wrongpass"}')
check "login wrong password → 401" "401" "$r"

r=$(req POST "$BASE/auth/login" "" '{"email":"nobody_'"$TS"'@x.com","password":"'$PASS'"}')
check "login unknown email → 401 (not 500)" "401" "$r"

r=$(req GET "$BASE/auth/me" "$COOKIE_A" "")
check "/me with cookie → 200" "200" "$r"

r=$(req GET "$BASE/auth/me" "" "")
check "/me without cookie → 401" "401" "$r"

# ── 3. Logout ───────────────────────────────────────────────────────
section "3. Logout"
r=$(req POST "$BASE/auth/logout" "$COOKIE_A" "")
check "logout → 200" "200" "$r"

r=$(req GET "$BASE/auth/me" "$COOKIE_A" "")
check "/me after logout → 401" "401" "$r"

# ── 4. Password reset ───────────────────────────────────────────────
section "4. Password reset"
RESET_DONE=0
if [ "$RESET_ENABLED" = "1" ]; then
    rm -f "$COOKIE_A" "$COOKIE_B"
    req POST "$BASE/auth/login" "$COOKIE_A" '{"email":"'"$EMAIL"'","password":"'"$PASS"'"}' > /dev/null
    req POST "$BASE/auth/login" "$COOKIE_B" '{"email":"'"$EMAIL"'","password":"'"$PASS"'"}' > /dev/null

    r=$(req GET "$BASE/auth/me" "$COOKIE_A" ""); check "device A /me before reset" "200" "$r"
    r=$(req GET "$BASE/auth/me" "$COOKIE_B" ""); check "device B /me before reset" "200" "$r"

    r=$(req POST "$BASE/auth/send-password" "" '{"email":"'"$EMAIL"'"}')
    check "send-password → 200" "200" "$r"
    sleep 1

    CODE=$(grep "reset code for $EMAIL:" "$LOG" 2>/dev/null | tail -1 | sed 's/.*: //')
    if [ -n "$CODE" ] && [ "$CODE" != "$EMAIL" ]; then
        pass "code printed in log: $CODE"
    else
        fail "no code in log — reset flow cannot be tested"
        CODE=""
    fi

    if [ -n "$CODE" ]; then
        COUNT_BEFORE=$(grep -c "reset code for $EMAIL:" "$LOG")
        r=$(req POST "$BASE/auth/send-password" "" '{"email":"'"$EMAIL"'"}')
        check "send-password (cooldown) → 200" "200" "$r"
        sleep 1
        COUNT_AFTER=$(grep -c "reset code for $EMAIL:" "$LOG")
        if [ "$COUNT_BEFORE" = "$COUNT_AFTER" ]; then
            pass "cooldown suppressed duplicate code"
        else
            fail "cooldown let through duplicate code"
        fi

        WRONG=$(printf "%06d" $(( (10#$CODE + 1) % 1000000 )))
        r=$(req POST "$BASE/auth/verify" "" '{"email":"'"$EMAIL"'","code":"'"$WRONG"'"}')
        check "verify wrong code → 400" "400" "$r"

        r=$(req POST "$BASE/auth/verify" "" '{"email":"'"$EMAIL"'","code":"'"$CODE"'"}')
        check "verify correct code → 200" "200" "$r"

        r=$(req POST "$BASE/auth/reset-password" "" '{"email":"'"$EMAIL"'","code":"'"$WRONG"'","password":"'"$NEWPASS"'"}')
        check "reset with wrong code → 400" "400" "$r"

        r=$(req POST "$BASE/auth/reset-password" "" '{"email":"'"$EMAIL"'","code":"'"$CODE"'","password":"'"$NEWPASS"'"}')
        check "reset with correct code → 200" "200" "$r"
        [ "$(echo "$r" | tail -1)" = "200" ] && RESET_DONE=1

        r=$(req POST "$BASE/auth/login" "" '{"email":"'"$EMAIL"'","password":"'"$NEWPASS"'"}')
        check "login with new password → 200" "200" "$r"

        r=$(req POST "$BASE/auth/login" "" '{"email":"'"$EMAIL"'","password":"'"$PASS"'"}')
        check "login with old password → 401" "401" "$r"

        r=$(req GET "$BASE/auth/me" "$COOKIE_A" "")
        check "device A /me after reset → 401 (token_version)" "401" "$r"

        r=$(req GET "$BASE/auth/me" "$COOKIE_B" "")
        check "device B /me after reset → 401" "401" "$r"

        r=$(req POST "$BASE/auth/verify" "" '{"email":"'"$EMAIL"'","code":"'"$CODE"'"}')
        check "replay used code → 400 (single-use)" "400" "$r"
    fi
else
    echo -e "${YELLOW}  (skipped — no log file)${NC}"
fi

# ── 5. Posts ────────────────────────────────────────────────────────
section "5. Posts"
CURRENT_PASS="$PASS"; [ "$RESET_DONE" = "1" ] && CURRENT_PASS="$NEWPASS"

rm -f "$COOKIE_A"
r=$(req POST "$BASE/auth/login" "$COOKIE_A" '{"email":"'"$EMAIL"'","password":"'"$CURRENT_PASS"'"}')
check "login for posts → 200" "200" "$r"

r=$(req POST "$BASE/posts" "$COOKIE_A" '{"content":"Test post content for the script."}')
check "create post → 201" "201" "$r"
POST_ID=$(echo "$r" | head -n -1 | grep -o '"id":[0-9]*' | head -1 | cut -d: -f2 | tr -d ' ')

r=$(req GET "$BASE/posts" "" "");            check "list posts (no auth) → 200" "200" "$r"
r=$(req GET "$BASE/posts?limit=0" "" "");    check "list posts limit=0 → 422" "422" "$r"
r=$(req GET "$BASE/posts?limit=101" "" "");  check "list posts limit=101 → 422" "422" "$r"
r=$(req POST "$BASE/posts" "" '{"content":"Unauthorized attempt"}')
check "create post without auth → 401" "401" "$r"

if [ -n "$POST_ID" ]; then
    r=$(req DELETE "$BASE/posts/$POST_ID" "$COOKIE_A" ""); check "delete own post → 204" "204" "$r"
    r=$(req DELETE "$BASE/posts/$POST_ID" "$COOKIE_A" ""); check "delete deleted post → 404" "404" "$r"
fi

req POST "$BASE/auth/register" "" '{"username":"deluser_'"$TS"'","email":"del_'$TS'@x.com","password":"'"$PASS"'"}' > /dev/null
r=$(req POST "$BASE/posts" "$COOKIE_A" '{"content":"Owned by user A, probed by user B."}')
POST_A_ID=$(echo "$r" | head -n -1 | grep -o '"id":[0-9]*' | head -1 | cut -d: -f2 | tr -d ' ')

rm -f "$COOKIE_B"
req POST "$BASE/auth/login" "$COOKIE_B" '{"email":"del_'$TS'@x.com","password":"'"$PASS"'"}' > /dev/null
if [ -n "$POST_A_ID" ]; then
    r=$(req DELETE "$BASE/posts/$POST_A_ID" "$COOKIE_B" "")
    check "delete other user's post → 403" "403" "$r"
fi

# ── 6. Delete account ───────────────────────────────────────────────
section "6. Delete account"
DEL_EMAIL="delme_$TS@x.com"
req POST "$BASE/auth/register" "" '{"username":"delme_'"$TS"'","email":"'"$DEL_EMAIL"'","password":"'"$PASS"'"}' > /dev/null

rm -f "$COOKIE_A"
req POST "$BASE/auth/login" "$COOKIE_A" '{"email":"'"$DEL_EMAIL"'","password":"'"$PASS"'"}' > /dev/null

r=$(req POST "$BASE/auth/delete" "$COOKIE_A" '{"password":"wrongpass"}')
check "delete with wrong password → 401" "401" "$r"

r=$(req GET "$BASE/auth/me" "$COOKIE_A" "")
check "/me still works after failed delete" "200" "$r"

r=$(req POST "$BASE/auth/delete" "$COOKIE_A" '{"password":"'"$PASS"'"}')
check "delete with correct password → 200" "200" "$r"

r=$(req GET "$BASE/auth/me" "$COOKIE_A" "")
check "/me after delete → 401" "401" "$r"

r=$(req POST "$BASE/auth/login" "" '{"email":"'"$DEL_EMAIL"'","password":"'"$PASS"'"}')
check "login with deleted email → 401" "401" "$r"

# ── Summary ─────────────────────────────────────────────────────────
section "Summary"
TOTAL=$((PASSED + FAILED))
echo -e "Passed: ${GREEN}$PASSED${NC} / $TOTAL"
echo -e "Failed: ${RED}$FAILED${NC} / $TOTAL"

if [ "$FAILED" -eq 0 ]; then
    echo -e "\n${GREEN}All tests passed.${NC}"
    exit 0
else
    echo -e "\n${RED}Some tests failed. Review output above.${NC}"
    exit 1
fi