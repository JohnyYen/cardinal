// Offline release preflight: validates the version/tag pair, the package
// contents, and the assumptions publish.yml and the README rely on.
// It never contacts the npm registry.
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const read = (file) => readFileSync(path.join(root, file), "utf8")
const failures = []

const fail = (message) => failures.push(message)

const pkg = JSON.parse(read("package.json"))
const workflow = read(".github/workflows/publish.yml")
const ciWorkflow = read(".github/workflows/ci.yml")
const readme = read("README.md")

const semver = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/
if (!semver.test(pkg.version)) fail(`package.json version "${pkg.version}" is not a valid semver version`)

const expectedTag = `v${pkg.version}`
const tagArgument = process.argv.slice(2).find((argument) => !argument.startsWith("--"))
if (tagArgument !== undefined && tagArgument !== expectedTag) {
  fail(`release tag ${tagArgument} does not match package version ${expectedTag}`)
}

const requiredEntries = ["index.ts", "src", "skills", "README.md", "CARDINAL-PRD-v1.1.md"]
for (const entry of requiredEntries) {
  if (!pkg.files?.includes(entry)) fail(`package.json "files" is missing ${entry}`)
  else if (!existsSync(path.join(root, entry))) fail(`package.json "files" lists ${entry}, but it does not exist`)
}

let packed
try {
  const output = execFileSync("npm", ["pack", "--dry-run", "--ignore-scripts", "--offline", "--json"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  })
  packed = JSON.parse(output)[0]
} catch (error) {
  fail(`npm pack --dry-run failed: ${String(error.stderr || error.message).trim()}`)
}

if (packed) {
  const packedPaths = packed.files.map((file) => file.path)
  const includes = (entry) => packedPaths.some((packedPath) => packedPath === entry || packedPath.startsWith(`${entry}/`))

  if (packed.name !== pkg.name || packed.version !== pkg.version) {
    fail(`tarball is ${packed.name}@${packed.version}, expected ${pkg.name}@${pkg.version}`)
  }
  for (const entry of ["index.ts", "src", "skills", "README.md", "CARDINAL-PRD-v1.1.md", "LICENSE", "package.json"]) {
    if (!includes(entry)) fail(`tarball is missing ${entry}`)
  }
  for (const entry of ["test", "evals", "fixtures", "specs", "scripts", "odd", ".github"]) {
    const shipped = packedPaths.find((packedPath) => packedPath === entry || packedPath.startsWith(`${entry}/`))
    if (shipped) fail(`tarball unexpectedly ships ${shipped}`)
  }
}

const workflowChecks = [
  ["a published-release trigger", /types:\s*\[\s*published\s*\]/],
  ["a manual dispatch trigger", /workflow_dispatch:/],
  ["a dry-run input defaulting to true", /dry-run:[\s\S]*?default:\s*true/],
  ["the publish job's npm environment", /environment:\s*npm\b/],
  ["the id-token: write OIDC permission", /id-token:\s*write/],
  ["read-only contents permission", /contents:\s*read/],
  ["the tag/version comparison", /GITHUB_REF_NAME/],
  ["the v\$VERSION tag format", /v\$VERSION/],
  ["the existing-version guard", /npm view/],
  ["the provenance publish command", /npm publish[^\n]*--access public[^\n]*--provenance/],
  ["an explicit dist-tag", /npm publish[^\n]*--tag/],
  ["the publish condition on the dry-run input", /inputs\.dry-run == false/],
]
for (const [label, pattern] of workflowChecks) {
  if (!pattern.test(workflow)) fail(`publish.yml is missing ${label}`)
}

const nodeVersion = (text) => text.match(/node-version:\s*['"]?([^'"\s]+)/)?.[1]
const publishNode = nodeVersion(workflow)
const ciNode = nodeVersion(ciWorkflow)
if (!publishNode) fail("publish.yml does not set a Node.js version")
if (publishNode !== ciNode) fail(`publish.yml uses Node ${publishNode}, but ci.yml uses Node ${ciNode}`)
const [nodeMajor, nodeMinor] = (publishNode ?? "0.0").split(".").map(Number)
if (nodeMajor < 22 || (nodeMajor === 22 && nodeMinor < 14)) {
  fail(`publish.yml uses Node ${publishNode}; Trusted Publishing needs Node 22.14 or newer`)
}

if (pkg.version.split("+")[0].includes("-") && !/TAG=next/.test(workflow)) {
  fail("a prerelease version would move the latest dist-tag; publish.yml does not select the next dist-tag")
}

const publishingStart = readme.indexOf("## Publishing")
const publishingEnd = readme.indexOf("\n## ", publishingStart + 3)
const publishing = publishingStart === -1 ? "" : readme.slice(publishingStart, publishingEnd === -1 ? undefined : publishingEnd)
if (publishingStart === -1) {
  fail("README.md has no Publishing section")
} else {
  const readmeChecks = [
    ["Trusted Publishing setup", /Trusted Publishing/],
    ["the npm environment", /environment `npm`/],
    ["the v<version> tag format", /v<version>/],
    ["the workflow_dispatch dry-run", /workflow_dispatch/],
    ["npm provenance", /provenance/i],
    ["the release:check preflight", /release:check/],
  ]
  for (const [label, pattern] of readmeChecks) {
    if (!pattern.test(publishing)) fail(`README Publishing section does not mention ${label}`)
  }
}

if (failures.length > 0) {
  console.error("Release check failed:")
  for (const failure of failures) console.error(`- ${failure}`)
  process.exitCode = 1
} else {
  console.log(`Release check passed for ${pkg.name}@${pkg.version} (tag ${expectedTag})`)
  if (packed) console.log(`Package contents: ${packed.entryCount} files, no test/evals/fixtures/specs/scripts/odd/.github entries`)
}
