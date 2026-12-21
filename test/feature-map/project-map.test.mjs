import assert from "node:assert/strict"
import { access } from "node:fs/promises"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { FeatureMapFileStore } from "../../src/adapters/fs/feature-map-store.ts"
import { FeatureMapService } from "../../src/core/feature-map/manager.ts"

const projectRoot = fileURLToPath(new URL("../../", import.meta.url))
const service = new FeatureMapService(new FeatureMapFileStore(projectRoot))

test("the project Feature Map is valid", async () => {
  const report = await service.validate()

  assert.equal(report.ok, true, report.ok ? "" : `${report.error.code}: ${report.error.message}`)
  assert.equal(
    report.value.valid,
    true,
    `feature-map.yaml has issues: ${report.value.issues.map((issue) => `${issue.code} ${issue.message}`).join("; ")}`,
  )
})

test("the project Feature Map records the known pending gaps as pending", async () => {
  const pending = await service.query({ certainty: "pending" })

  assert.equal(pending.ok, true)
  const ids = pending.value.map((feature) => feature.id)
  for (const id of ["static-typecheck"]) {
    assert.ok(ids.includes(id), `pending feature '${id}' is missing from feature-map.yaml`)
  }
  for (const feature of pending.value) {
    assert.equal(feature.certainty, "pending", `feature '${feature.id}' must not be presented as confirmed`)
  }
})

test("the project Feature Map records the Skill eval runner as confirmed", async () => {
  const confirmed = await service.query({ certainty: "confirmed" })

  assert.equal(confirmed.ok, true)
  assert.ok(confirmed.value.some((feature) => feature.id === "skill-behavior-eval"))
})

test("every verification referenced by a confirmed feature exists on disk", async () => {
  const confirmed = await service.query({ certainty: "confirmed" })

  assert.equal(confirmed.ok, true)
  assert.ok(confirmed.value.length > 0, "feature-map.yaml has no confirmed features")
  for (const feature of confirmed.value) {
    for (const verification of feature.verifications) {
      await assert.doesNotReject(
        access(path.join(projectRoot, verification)),
        `feature '${feature.id}' references missing verification '${verification}'`,
      )
    }
  }
})
