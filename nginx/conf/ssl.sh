#!/bin/bash

set -e

SSL_DIR=/etc/nginx/ssl
mkdir -p "$SSL_DIR"

if [ ! -f "$SSL_DIR/we.crt" ] || [ ! -f "$SSL_DIR/we.key" ]; then
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout "$SSL_DIR/we.key" \
        -out "$SSL_DIR/we.crt" \
        -subj "/CN=${DOMAIN_NAME:-localhost}" \
        -addext "subjectAltName=DNS:${DOMAIN_NAME:-localhost},DNS:localhost,DNS:backend,DNS:frontend,DNS:nginx,IP:127.0.0.1"
fi

chmod 644 "$SSL_DIR/we.crt" 2>/dev/null || true
chmod 600 "$SSL_DIR/we.key" 2>/dev/null || true

nginx -t

exec nginx -g "daemon off;"
