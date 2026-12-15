import assert from "node:assert/strict"
import { LEISURE_PHOTOS, getLeisurePhoto } from "../src/services/leisurePhotos.mjs"
import { LEISURE_PHOTO_ASSETS } from "../src/services/leisurePhotoAssets.mjs"
import { existsSync, statSync } from "node:fs"

let count = 0
for (const [title, photo] of Object.entries(LEISURE_PHOTOS)) {
  assert.ok(photo.author && photo.alt && photo.license)
  assert.equal(new URL(photo.src).hostname, "upload.wikimedia.org")
  assert.equal(new URL(photo.source).hostname, "commons.wikimedia.org")
  assert.equal(new URL(photo.licenseUrl).hostname, "creativecommons.org")
  const local = LEISURE_PHOTO_ASSETS[title]
  const result = getLeisurePhoto({ category: "leisure", title, commune: photo.commune })
  if (local) {
    assert.match(local, /^\/images\/leisure\/[a-f0-9]{20}\.webp$/)
    const file = new URL("../public" + local, import.meta.url)
    assert.ok(existsSync(file))
    assert.ok(statSync(file).size <= 100000)
    assert.deepEqual(result, { ...photo, src: local })
  } else assert.equal(result, null)
  assert.equal(getLeisurePhoto({ category: "shopping", title, commune: photo.commune }), null)
  assert.equal(getLeisurePhoto({ category: "leisure", title, commune: "Autre commune" }), null)
  count++
}
assert.equal(getLeisurePhoto({ category: "leisure", title: "__proto__" }), null)
assert.equal(getLeisurePhoto(), null)
console.log("Photo catalog: " + count + " entries checked")
