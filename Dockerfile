FROM node:22-alpine

WORKDIR /app

# Install dependencies first to leverage Docker layer caching
COPY package.json ./
RUN npm install

# Copy the rest of the source (node_modules excluded via .dockerignore)
COPY . .

EXPOSE 3000

# Node 22 strips TypeScript types natively (no ts-node needed)
CMD ["node", "--experimental-strip-types", "src/index.ts"]
