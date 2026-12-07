# ---- build stage: compile TypeScript to JavaScript ----
    FROM node:22-alpine AS build
    WORKDIR /app
    COPY package.json package-lock.json ./
    RUN npm ci
    COPY tsconfig.json ./
    COPY src ./src
    RUN npm run build
    
    # ---- runtime stage: only what is needed to run ----
    FROM node:22-alpine
    ENV NODE_ENV=production
    WORKDIR /app
    COPY package.json package-lock.json ./
    RUN npm ci --omit=dev && npm cache clean --force
    COPY --from=build /app/dist ./dist
    COPY migrations ./migrations
    COPY docker-entrypoint.sh ./
    RUN chmod +x docker-entrypoint.sh
    USER node
    EXPOSE 3000
    ENTRYPOINT ["./docker-entrypoint.sh"]