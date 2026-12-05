# Vorkompiliertes dist/ wird direkt ausgeliefert, kein Build im Container nötig
FROM nginx:alpine
RUN apk upgrade --no-cache \
    && sed -i 's|pid        /run/nginx.pid;|pid        /tmp/nginx.pid;|' /etc/nginx/nginx.conf \
    && chown -R nginx:nginx /var/cache/nginx /etc/nginx/conf.d
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx-security-headers.conf /etc/nginx/nginx-security-headers.conf
COPY dist/apps/keller-frontend/browser /usr/share/nginx/html/

USER nginx
EXPOSE 4300
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:4300/ || exit 1
