# Vorkompiliertes dist/ wird direkt ausgeliefert, kein Build im Container nötig
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx-security-headers.conf /etc/nginx/nginx-security-headers.conf
COPY dist/apps/keller-frontend/browser /usr/share/nginx/html/

EXPOSE 4300

