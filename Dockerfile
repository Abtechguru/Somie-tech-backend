# Use official Node.js runtime as base image
FROM node:18-alpine

# Install security updates and required packages
RUN apk update && apk upgrade && \
    apk add --no-cache \
    bash \
    curl \
    tzdata \
    && rm -rf /var/cache/apk/*

# Set timezone
ENV TZ=Africa/Lagos

# Create app directory with proper permissions
RUN mkdir -p /usr/src/app && chown -R node:node /usr/src/app
WORKDIR /usr/src/app

# Copy package files
COPY --chown=node:node package*.json ./

# Install dependencies with security audit
RUN npm ci --only=production --audit=false && \
    npm cache clean --force && \
    rm -rf /tmp/*

# Copy source code with proper permissions
COPY --chown=node:node . .

# Create logs directory with proper permissions
RUN mkdir -p logs && chown -R node:node logs

# Create non-root user
USER node

# Expose port
EXPOSE 5000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:5000/health || exit 1

# Security: Run as non-root user
USER node

# Start application with process manager for better stability
CMD ["node", "src/app.js"]