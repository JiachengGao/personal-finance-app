const http = require("node:http");

const hostname = "127.0.0.1";
const port = 3000;

const server = http.createServer((req, res) => {

  if (req.method === "GET" && req.url === "/api/health") {

    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    });

    res.end(JSON.stringify({
      status: "ok",
      message: "Personal Finance Backend is running"
    }));

    return;
  }

  res.writeHead(404, {
    "Content-Type": "application/json; charset=utf-8"
  });

  res.end(JSON.stringify({
    error: "Not Found"
  }));

});

server.listen(port, hostname, () => {
  console.log(
    `Backend running at http://${hostname}:${port}`
  );
});