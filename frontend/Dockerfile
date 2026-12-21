# ---- Build stage: compile the React app into static files ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
# Install scripts are skipped: onnxruntime-node downloads native binaries the browser build never uses.
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

# ---- Runtime stage: nginx serves the site and forwards /api to the backend ----
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
