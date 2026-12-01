import { defineConfig } from "@playwright/test";
import path from "node:path";
import os from "node:os";
const directory = process.env.STUDIO_OS_QA_DIR;
const password = process.env.STUDIO_OS_QA_PASSWORD;
if (!directory || !password || password.length < 24 || !path.resolve(directory).startsWith(path.resolve(os.tmpdir()) + path.sep)) {
  throw new Error("Studio OS QA requires a dedicated temporary store and generated test password.");
}
export default defineConfig({
  testDir: "./studio-os-tests",
  fullyParallel: false, workers: 1, timeout: 180000,
  reporter: [["list"], ["html", {outputFolder:"studio-os-report",open:"never"}]],
  use: {baseURL:"http://127.0.0.1:3107", browserName:"chromium", viewport:{width:1440,height:900}, reducedMotion:"reduce"},
  webServer: {
    command:"cd ../.. && npm run start -- --hostname 127.0.0.1 --port 3107",
    url:"http://127.0.0.1:3107", reuseExistingServer:false, timeout:90000,
    env:{ADMIN_DATA_DIR:directory, ADMIN_USER:"studio-os-fixture-owner",ADMIN_PASSWORD:password,ETSY_SYNC_SECRET:"",ETSY_API_KEY:"",ETSY_ACCESS_TOKEN:""}
  }
});
