#!/bin/bash

set -e

mkdir -p /etc/nginx/ssl
if [ ! -f /etc/nginx/ssl/we.crt ]; then
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout /etc/nginx/ssl/we.key \
        -out /etc/nginx/ssl/we.crt \
        -subj "/CN=${DOMAIN_NAME}" \
        -addext "subjectAltName=DNS:${DOMAIN_NAME},DNS:localhost,IP:127.0.0.1"
fi

nginx -t

exec nginx -g "daemon off;"