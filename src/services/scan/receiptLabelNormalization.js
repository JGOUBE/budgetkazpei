// Only expand unambiguous checkout abbreviations. Keep the original OCR label
// separately for exact retailer-scoped identity matching and audit.
export function normalizeReceiptDisplayName(label = "", store = "") {
  const original = String(label || "").trim()
  if (!/\bleclerc\b/i.test(String(store || ""))) return original
  const key = original.replace(/œ/g,"oe").replace(/Œ/g,"Oe").normalize("NFD")
    .replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()
  let m
  if ((m = key.match(/^sce andalouse soupl(?:e)? (\d{2,4})\s*g$/))) return "Sauce andalouse " + m[1] + " g"
  if ((m = key.match(/^sirop menth(?:e)? ss sucre bidon (\d{2,3})\s*c(?:l)?$/))) return "Sirop de menthe sans sucre " + m[1] + " cl"
  if ((m = key.match(/^coques en pat x\s*(\d{1,2}) oeufs p air$/))) return "Œufs plein air x" + m[1]
  if ((m = key.match(/^cacahuetes gril sal (\d{2,4})\s*g$/))) return "Cacahuètes grillées salées " + m[1] + " g"
  if (key === "limonade bio il biovillage" || key === "limonade bio 1l biovillage") return "Limonade bio Bio Village 1 L"
  if ((m = key.match(/^tomate cerise bqt (\d{2,4})\s*g$/))) return "Tomates cerises " + m[1] + " g"
  return original
}
