FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS web
WORKDIR /src/frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build


FROM golang:1.27-bookworm AS api
WORKDIR /src/backend

COPY backend/go.mod backend/go.sum ./
RUN go mod download

COPY backend/ ./
RUN CGO_ENABLED=1 go build -trimpath -o /crm-server .


FROM debian:bookworm-slim
WORKDIR /app

COPY --from=api /crm-server /app/server
COPY --from=web /src/frontend/dist/ /app/public/

RUN install -d -m 0700 -o 10001 -g 10001 /app/data

ENV CRM_ADDR=:8080 \
    CRM_STATIC_DIR=/app/public \
    CRM_DB_PATH=/app/data/contacts.db

USER 10001:10001
EXPOSE 8080
CMD ["/app/server"]