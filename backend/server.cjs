const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const hostname = "127.0.0.1";
const port = 3000;
// 只允许指定的本地前端读取 API
const FRONTEND_ORIGIN = "http://127.0.0.1:3001";

function analyzeFinance(data) {

  const { incomeCents, expenseCents } = data;

  const validAmount = value =>
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= 100000000000;

  if (
    !validAmount(incomeCents) ||
    !validAmount(expenseCents)
  ) {
    throw new Error("INVALID_AMOUNT");
  }

  const balanceCents = incomeCents - expenseCents;

  const savingsRate = incomeCents > 0
    ? Number(
        (balanceCents / incomeCents * 100).toFixed(2)
      )
    : null;

  return {
    income: (incomeCents / 100).toFixed(2),
    expense: (expenseCents / 100).toFixed(2),
    balance: (balanceCents / 100).toFixed(2),
    savingsRate
  };
}

const server = http.createServer(async (req, res) => {

const origin = req.headers.origin;

if (origin && origin !== FRONTEND_ORIGIN) {
  res.writeHead(403);
  res.end("Forbidden");
  return;
}

if (origin === FRONTEND_ORIGIN) {
  res.setHeader(
    "Access-Control-Allow-Origin",
    FRONTEND_ORIGIN
  );
  res.setHeader("Vary", "Origin");
}

if (
  req.method === "OPTIONS" &&
  req.url === "/api/analyze-demo"
) {
  res.writeHead(204, {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });

  res.end();
  return;
}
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
if (
  req.method === "POST" &&
  req.url === "/api/analyze-demo"
) {

  // 限制请求大小
  let body = "";
  let tooLarge = false;

  try {
    for await (const chunk of req) {
      body += chunk.toString("utf8");

      if (Buffer.byteLength(body, "utf8") > 4096) {
        tooLarge = true;
        break;
      }
    }

    if (tooLarge) {
      res.writeHead(413, {
        "Content-Type": "application/json; charset=utf-8"
      });

      res.end(JSON.stringify({
        error: "请求数据过大"
      }));

      return;
    }

    const data = JSON.parse(body);

    const result = analyzeFinance(data);

    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    });

    res.end(JSON.stringify(result));

  } catch (error) {

    res.writeHead(400, {
      "Content-Type": "application/json; charset=utf-8"
    });

    res.end(JSON.stringify({
      error: "财务数据格式不正确"
    }));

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