// Barcode lookups. Open Food Facts (ODbL) products become a
// prefilled manual food the student checks before logging, so nothing new is
// stored: the entry is a normal manual entry.

/** Barcode reader formats the camera looks for: every kind normalizeBarcode accepts. */
export const SCAN_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

// GS1 check digit: weights 3 and 1 from the right, excluding the check digit.
function validCheckDigit(digits) {
  const body = digits.slice(0, -1)
  let sum = 0
  for (let index = 0; index < body.length; index += 1) {
    const digit = Number(body[body.length - 1 - index])
    sum += index % 2 === 0 ? digit * 3 : digit
  }
  return (10 - (sum % 10)) % 10 === Number(digits.at(-1))
}

// UPC-E drops zeros from a UPC-A code; the sixth data digit says where they were.
function upcEToUpcA(code) {
  const [system, a, b, c, d, e, last, check] = code
  const middle =
    last <= '2'
      ? a + b + last + '0000' + c + d + e
      : last === '3'
        ? a + b + c + '00000' + d + e
        : last === '4'
          ? a + b + c + d + '00000' + e
          : a + b + c + d + e + '0000' + last
  return system + middle + check
}

/**
 * Digits only; null unless it is an 8, 12, 13 or 14 digit code with a valid
 * check digit. An 8-digit code that is not a valid EAN-8 but is a valid UPC-E
 * (starting with 0 or 1) comes back as its 12-digit UPC-A code.
 */
export function normalizeBarcode(value) {
  const digits = String(value ?? '').replace(/[\s-]/g, '')
  if (!/^(\d{8}|\d{12,14})$/.test(digits)) return null
  if (validCheckDigit(digits)) return digits
  if (digits.length !== 8 || !/^[01]/.test(digits)) return null
  const upcA = upcEToUpcA(digits)
  return validCheckDigit(upcA) ? upcA : null
}

// Open Food Facts keeps "<name>_100g" in grams (kcal for energy). Our units differ.
const FIELDS = [
  ['energy-kcal', 'calories', 1, 900],
  ['proteins', 'protein', 1, 100],
  ['carbohydrates', 'carbs', 1, 100],
  ['fat', 'fat', 1, 100],
  ['sodium', 'sodium', 1000, 40000],
  ['potassium', 'potassium', 1000, 10000],
  ['calcium', 'calcium', 1000, 5000],
  ['iron', 'iron', 1000, 100],
  ['magnesium', 'magnesium', 1000, 2000],
  ['zinc', 'zinc', 1000, 100],
  ['phosphorus', 'phosphorus', 1000, 5000],
  ['vitamin-c', 'vitaminC', 1000, 5000],
  ['vitamin-a', 'vitaminA', 1e6, 10000],
  ['vitamin-d', 'vitaminD', 1e6, 1000],
  ['vitamin-b12', 'vitaminB12', 1e6, 1000],
]
const round = (value) => Math.round(value * 100) / 100
const text = (value, limit) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, limit) : ''

function per100g(nutriments) {
  const result = {}
  for (const [key, id, scale, max] of FIELDS) {
    let value = Number(nutriments?.[`${key}_100g`])
    if (key === 'energy-kcal' && !Number.isFinite(value)) {
      const kj = Number(nutriments?.['energy-kj_100g'] ?? nutriments?.energy_100g)
      value = Number.isFinite(kj) ? kj / 4.184 : NaN
    }
    if (key === 'sodium' && !Number.isFinite(value)) value = Number(nutriments?.salt_100g) * 0.4
    if (!Number.isFinite(value) || value < 0) continue
    const amount = value * scale
    if (amount <= max) result[id] = round(amount)
  }
  return result
}

/**
 * A food for the manual form from an Open Food Facts product, or null when it
 * has no name or no calories. Amounts are for one serving when the label gives
 * one in grams or millilitres, otherwise for 100 g.
 */
export function foodFromProduct(code, product) {
  if (!product || typeof product !== 'object') return null
  const name = text(product.product_name_en || product.product_name, 80)
  const brand = text(product.brands, 200).split(',')[0].trim().slice(0, 40)
  const base = per100g(product.nutriments)
  if (!name || base.calories === undefined) return null
  const grams = Number(product.serving_quantity)
  const label = text(product.serving_size, 50)
  const perServing = Number.isFinite(grams) && grams > 0 && grams <= 2000
  const factor = perServing ? grams / 100 : 1
  return {
    barcode: code,
    name: brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name} (${brand})` : name,
    serving: perServing ? label || `${round(grams)} g` : '100 g',
    ingredients: text(product.ingredients_text_en || product.ingredients_text, 1000),
    nutrients: Object.fromEntries(
      Object.entries(base).map(([id, amount]) => [id, round(amount * factor)]),
    ),
    url: `https://world.openfoodfacts.org/product/${code}`,
  }
}
