# Archivo: web/Dockerfile
FROM node:22-alpine

ENV npm_config_audit=false \
    npm_config_fund=false

WORKDIR /app

COPY package.json ./
RUN npm install

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev"]
