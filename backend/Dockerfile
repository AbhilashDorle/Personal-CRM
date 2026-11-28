FROM golang:1.27.2

WORKDIR /app

COPY . .

RUN go build -o server . 

CMD ["./server"]

EXPOSE 8080