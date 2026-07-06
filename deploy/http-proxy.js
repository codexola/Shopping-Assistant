/**
 * Port-80 reverse proxy → FitFind API on 127.0.0.1:4001
 * Required because Vercel serverless only allows outbound HTTP on ports 80/443.
 */
const http = require("http");

const LISTEN_PORT = parseInt(process.env.PROXY_PORT ?? "80", 10);
const TARGET_HOST = process.env.PROXY_TARGET_HOST ?? "127.0.0.1";
const TARGET_PORT = parseInt(process.env.PROXY_TARGET_PORT ?? "4001", 10);

const server = http.createServer((clientReq, clientRes) => {
  const proxyReq = http.request(
    {
      hostname: TARGET_HOST,
      port: TARGET_PORT,
      path: clientReq.url,
      method: clientReq.method,
      headers: {
        ...clientReq.headers,
        host: `${TARGET_HOST}:${TARGET_PORT}`,
      },
    },
    (proxyRes) => {
      clientRes.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
      proxyRes.pipe(clientRes);
    }
  );

  proxyReq.on("error", (err) => {
    console.error("[proxy] upstream error:", err.message);
    if (!clientRes.headersSent) {
      clientRes.writeHead(502, { "Content-Type": "application/json" });
      clientRes.end(JSON.stringify({ error: "FitFind API unreachable" }));
    }
  });

  clientReq.pipe(proxyReq);
});

server.listen(LISTEN_PORT, "0.0.0.0", () => {
  console.log(`FitFind proxy :${LISTEN_PORT} → ${TARGET_HOST}:${TARGET_PORT}`);
});

server.on("error", (err) => {
  console.error("[proxy] listen error:", err.message);
  process.exit(1);
});
