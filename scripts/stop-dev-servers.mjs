/**
 * Stops orphaned FitFind dev API processes on ports 4002–4010.
 * PM2 production on :4001 is left running.
 */
import { execSync } from "node:child_process";

const DEV_PORTS = [4002, 4003, 4004, 4005, 4006, 4007, 4008, 4009, 4010];

function getListeningPids(port) {
  try {
    const out = execSync(`netstat -ano | findstr ":${port} " | findstr LISTENING`, {
      encoding: "utf8",
    });
    const pids = new Set();
    for (const line of out.split(/\r?\n/)) {
      const match = line.trim().match(/LISTENING\s+(\d+)$/);
      if (match) pids.add(match[1]);
    }
    return [...pids];
  } catch {
    return [];
  }
}

let stopped = 0;
for (const port of DEV_PORTS) {
  for (const pid of getListeningPids(port)) {
    try {
      execSync(`taskkill /PID ${pid} /F`, { stdio: "ignore" });
      console.log(`Stopped process ${pid} on port ${port}`);
      stopped++;
    } catch {
      // already exited
    }
  }
}

if (stopped === 0) {
  console.log("No orphaned dev servers found on ports 4002–4010.");
} else {
  console.log(`Stopped ${stopped} orphaned dev server(s). PM2 on :4001 was not touched.`);
}
