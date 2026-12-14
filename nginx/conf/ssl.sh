#!/bin/bash

set -e

SSL_DIR=/etc/nginx/ssl
export CAROOT="$SSL_DIR"

mkdir -p "$SSL_DIR"
if [ ! -f "$SSL_DIR/we.crt" ] || [ ! -f "$SSL_DIR/we.key" ] || [ ! -f "$SSL_DIR/.san-internal" ]; then
    mkcert -cert-file "$SSL_DIR/we.crt" -key-file "$SSL_DIR/we.key" \
        "${DOMAIN_NAME:-localhost}" localhost backend frontend 127.0.0.1 ::1
    touch "$SSL_DIR/.san-internal"
fi

chmod 600 "$SSL_DIR/we.key" "$SSL_DIR/rootCA-key.pem" 2>/dev/null || true

if [ "${1:-}" = "--init-only" ]; then
    exit 0
fi

nginx -t

exec nginx -g "daemon off;"
