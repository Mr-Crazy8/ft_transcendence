FROM debian:bookworm

RUN apt-get update -y && apt-get install -y --no-install-recommends nginx mkcert ca-certificates && rm -rf /var/lib/apt/lists/*

COPY ./conf/ssl.sh /

COPY ./conf/default.conf /etc/nginx/conf.d/default.conf

RUN rm -f /etc/nginx/sites-enabled/default

RUN chmod +x /ssl.sh

ENTRYPOINT [ "/ssl.sh" ]
