// Local, read-only review of reachable Git blobs. Print paths only, never matched values.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
const git = (args, input) =>
  execFileSync("git", args, { input, maxBuffer: 256 * 1024 * 1024 });
const rows = git(["rev-list", "--objects", "--all"])
  .toString()
  .trim()
  .split("\n");
const history = git(
  [
    "cat-file",
    "--batch-check=%(objecttype) %(objectsize) %(objectname) %(rest)",
  ],
  rows.join("\n") + "\n",
)
  .toString()
  .trim()
  .split("\n")
  .filter((l) => l.startsWith("blob "))
  .map((l) => {
    const [, size, id, ...name] = l.split(" ");
    return { bytes: +size, id, path: name.join(" ") };
  });
const tracked = git(["ls-files", "-z"])
  .toString()
  .split("\0")
  .filter(Boolean)
  .map((path) => ({ path, bytes: fs.statSync(path).size }));
const secrets =
  /(?:-----BEGIN (?:\w+ )?PRIVATE KEY-----|AKIA[A-Z0-9]{16}|gh[pousr]_[\w]{32,}|github_pat_[\w]{60,}|sk-[\w-]{28,}|AIza[\w-]{35}|(?:api[_-]?key|password|client[_-]?secret|access[_-]?token)\s*[:=]\s*["'][^\s"']{8,}|https?:\/\/[^/\s:@]+:[^/\s@]+@|[a-z]:[\\/]Users[\\/][^/\\\r\n]{2,})/i;
const review = [];
const scan = (path, data) => {
  if (
    /\.(env|pem|key|pfx|gguf|bin|safetensors|exe|pbf|wav|pt|onnx|zip)$/i.test(
      path,
    ) ||
    (!data.includes(0) && secrets.test(data.toString()))
  )
    review.push(path);
};
const text = git(
  ["cat-file", "--batch"],
  history.map((x) => x.id + "\n").join(""),
);
let offset = 0;
for (const f of history) {
  offset = text.indexOf(10, offset) + 1;
  scan(f.path, text.subarray(offset, offset + f.bytes));
  offset += f.bytes + 1;
}
for (const { path } of tracked) scan(path, fs.readFileSync(path));
const sizes = (files) => ({
  count: files.length,
  bytes: files.reduce((s, r) => s + r.bytes, 0),
  largest: files.sort((a, b) => b.bytes - a.bytes)[0],
  over10MB: files.filter((f) => f.bytes >= 10000000).map((f) => f.path),
});
console.log({
  tracked: sizes(tracked),
  history: sizes(history),
  review: [...new Set(review)],
});
if (review.length) process.exitCode = 1;
