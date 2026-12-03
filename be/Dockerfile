FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY migrations ./migrations
COPY seeds ./seeds

# Pastikan volume cache model dimiliki user node saat pertama kali dibuat.
RUN mkdir -p /app/.model-cache && chown node:node /app/.model-cache

# Dengarkan di semua interface agar bisa diakses dari luar kontainer.
ENV HOST=0.0.0.0 PORT=3000
EXPOSE 3000
USER node
CMD ["node", "src/server.js"]
