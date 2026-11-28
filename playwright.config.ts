import { randomUUID } from "node:crypto";
import { defineConfig } from "@playwright/test";

process.env.SELFORA_TEST_DATA_DIR ??= ".data/e2e-" + randomUUID();

export default defineConfig({
  testDir:"./e2e",
  workers:1,
  use:{baseURL:"http://localhost:3100",trace:"retain-on-failure"},
  webServer:{command:"npm run start -- --port 3100",url:"http://localhost:3100",env:{NEXTAUTH_URL:"http://localhost:3100",SELFORA_MODE:"demo",DATABASE_URL:"",SELFORA_DATA_DIR:process.env.SELFORA_TEST_DATA_DIR},timeout:120000,reuseExistingServer:false},
});