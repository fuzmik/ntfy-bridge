FROM node:alpine
WORKDIR /app
# We create a simple package.json on the fly
RUN echo '{"dependencies":{"express":"^4.18.2","axios":"^1.6.0"}}' > package.json
RUN npm install --production
COPY index.js .
EXPOSE 3000
CMD ["node", "index.js"]
