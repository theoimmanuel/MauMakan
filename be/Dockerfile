FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src

# Siapkan folder cache model AI (@huggingface/transformers) agar bisa ditulis oleh USER node.
RUN mkdir -p /app/.model-cache && chown -R node:node /app/.model-cache

# Dengarkan di semua interface agar bisa diakses dari luar kontainer.
ENV HOST=0.0.0.0 PORT=3000
EXPOSE 3000
USER node
CMD ["node", "src/server.js"]
