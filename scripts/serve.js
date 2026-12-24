const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".md": "text/markdown" };
http.createServer((req, res) => {
  let p = req.url === "/" ? "/app/index.html" : req.url.split("?")[0];
  const file = path.join(root, p);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "Content-Type": types[path.extname(file)] || "text/plain" });
  fs.createReadStream(file).pipe(res);
}).listen(process.env.PORT || 8080, () => console.log("Demo at http://localhost:" + (process.env.PORT || 8080)));
