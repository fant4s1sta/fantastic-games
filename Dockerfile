FROM golang:1.25-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd/ cmd/
COPY server/ server/
RUN CGO_ENABLED=0 go build -trimpath -buildvcs=false -ldflags="-s -w" -o /out/fg ./cmd/server

FROM scratch
WORKDIR /app
COPY --from=build /out/fg /app/fg
COPY public/ public/
USER 65532:65532
EXPOSE 3000
ENTRYPOINT ["/app/fg"]
