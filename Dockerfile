FROM node:22-alpine
WORKDIR /app
COPY package.json server.js ./
COPY lib ./lib
COPY netlify/functions ./netlify/functions
COPY dist ./dist
ENV NODE_ENV=production
EXPOSE 8080
CMD ["node", "server.js"]
