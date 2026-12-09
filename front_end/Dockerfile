# syntax=docker/dockerfile:1

# ---------- build the React app ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---------- serve it with nginx and forward /api to php-fpm ----------
FROM nginx:stable-alpine AS web
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY solargest-fastcgi.conf /etc/nginx/solargest-fastcgi.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
