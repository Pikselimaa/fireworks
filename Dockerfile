FROM nginx:alpine
COPY index.html godzilla.png /usr/share/nginx/html/
COPY sounds/ /usr/share/nginx/html/sounds/
EXPOSE 80
