import assert from "node:assert/strict"
import { LEISURE_PHOTOS, getLeisurePhoto } from "../src/services/leisurePhotos.mjs"

let count = 0
for (const [title, photo] of Object.entries(LEISURE_PHOTOS)) {
  assert.ok(photo.author && photo.alt && photo.license)
  assert.equal(new URL(photo.src).hostname, "upload.wikimedia.org")
  assert.equal(new URL(photo.source).hostname, "commons.wikimedia.org")
  assert.equal(new URL(photo.licenseUrl).hostname, "creativecommons.org")
  assert.equal(getLeisurePhoto({ category: "leisure", title, commune: photo.commune }), photo.enabled ? photo : null)
  assert.equal(getLeisurePhoto({ category: "shopping", title, commune: photo.commune }), null)
  assert.equal(getLeisurePhoto({ category: "leisure", title, commune: "Autre commune" }), null)
  count++
}
assert.equal(getLeisurePhoto({ category: "leisure", title: "__proto__" }), null)
assert.equal(getLeisurePhoto(), null)
console.log("Photo catalog: " + count + " entries checked")
