import express from "express";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();

const PORT = process.env.PORT || 3000;

app.use(express.static(join(__dirname, "dist")));
console.log("dir:" + __dirname);

app.get("*path", (_req, res) => {
  res.sendFile(join(__dirname, "dist", "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 HTTP Server running on http://0.0.0.0:${PORT}`);
  console.log(`   Access via: http://localhost:${PORT}`);
});