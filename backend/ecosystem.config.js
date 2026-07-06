const path = require("path");

module.exports = {
  apps: [
    {
      name: "fitfind-api",
      script: "dist/index.js",
      cwd: path.join(__dirname),
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: 4001,
      },
      error_file: path.join(__dirname, "logs", "error.log"),
      out_file: path.join(__dirname, "logs", "out.log"),
      merge_logs: true,
      time: true,
    },
    {
      name: "fitfind-proxy",
      script: path.join(__dirname, "..", "deploy", "http-proxy.js"),
      instances: 1,
      autorestart: true,
      watch: false,
      env: {
        PROXY_PORT: 80,
        PROXY_TARGET_PORT: 4001,
      },
      error_file: path.join(__dirname, "logs", "proxy-error.log"),
      out_file: path.join(__dirname, "logs", "proxy-out.log"),
      merge_logs: true,
      time: true,
    },
  ],
};
