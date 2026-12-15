/**
 * Fast CI guard: parse every tracked backend .js file with `node --check`
 * so syntax errors fail the build before deploy.
 */
const { execFileSync } = require("child_process");
const path = require("path");

const root = path.resolve(__dirname, "..");
const files = execFileSync("git", ["ls-files", "*.js"], { cwd: root })
  .toString()
  .split("\n")
  .filter(Boolean);

let failed = 0;
for (const file of files) {
  try {
    execFileSync(process.execPath, ["--check", file], { cwd: root, stdio: "pipe" });
  } catch (err) {
    failed += 1;
    process.stderr.write(err.stderr?.toString() || `${file}: syntax error\n`);
  }
}

if (failed) {
  console.error(`\n${failed} file(s) failed the syntax check.`);
  process.exit(1);
}
console.log(`Syntax OK (${files.length} files).`);
