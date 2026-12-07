# Packages the binaries that the CI "build" job already compiled.
# Build context: the downloaded backend-release artifact (server, migrate, migrations/).
FROM alpine:3.25.0@sha256:69447917796609cfd4bc55d0e4989e311549510ca3c5ee4eb768e25dce5f78bc
RUN apk add --no-cache ca-certificates tzdata \
    && addgroup -S app && adduser -S -G app app
WORKDIR /app
COPY server migrate /app/
COPY migrations/ /app/migrations/
USER app
EXPOSE 8080
# Apply pending database migrations, then start the API.
CMD ["sh", "-c", "/app/migrate up && exec /app/server"]
