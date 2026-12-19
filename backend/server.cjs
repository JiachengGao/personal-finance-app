const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const hostname = "127.0.0.1";
const port = 3000;
// 只允许指定的本地前端读取 API
const FRONTEND_ORIGIN = "http://127.0.0.1:3001";

const server = http.createServer(async (req, res) => {

  // 返回后端健康状态
  if (req.method === "GET" && req.url === "/api/health") {

    const requestOrigin = req.headers.origin;

    if (requestOrigin === FRONTEND_ORIGIN) {
    res.setHeader(
        "Access-Control-Allow-Origin",
        FRONTEND_ORIGIN
    );
    res.setHeader("Vary", "Origin");
    }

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

  // 返回测试网页
  if (req.method === "GET" && req.url === "/") {

    try {
      const htmlPath = path.join(__dirname, "test.html");
      const html = await fs.readFile(htmlPath);

      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8"
      });

      res.end(html);

    } catch (error) {
      console.error("读取页面失败：", error);

      res.writeHead(500, {
        "Content-Type": "text/plain; charset=utf-8"
      });

      res.end("服务器内部错误");
    }

    return;
  }

  // 未找到对应地址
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