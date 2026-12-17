import assert from 'node:assert/strict'
import test from 'node:test'
import { SCAN_FORMATS, foodFromProduct, normalizeBarcode } from './barcode.js'

test('barcodes need 8, 12, 13 or 14 digits and a valid check digit', () => {
  assert.equal(normalizeBarcode('3017620422003'), '3017620422003') // EAN-13
  assert.equal(normalizeBarcode('0 36000-29145 2'), '036000291452') // UPC-A with spaces
  assert.equal(normalizeBarcode('96385074'), '96385074') // EAN-8
  assert.equal(normalizeBarcode('3017620422004'), null) // wrong check digit
  // UPC-E (8 digits starting 0 or 1, not a valid EAN-8) expands to its UPC-A code.
  assert.equal(normalizeBarcode('04963406'), '049000006346')
  assert.equal(normalizeBarcode('04963407'), null) // wrong check digit either way
  assert.equal(normalizeBarcode('24963406'), null) // UPC-E starts with 0 or 1
  // The camera reads UPC-E too, now that it can be expanded.
  assert.ok(SCAN_FORMATS.includes('upc_e'))
  for (const bad of ['', '123', 'abcdefghijklm', '30176204220031234', null, '../../etc'])
    assert.equal(normalizeBarcode(bad), null, String(bad))
})

const product = {
  product_name: 'Hazelnut spread',
  brands: 'Nutella, Ferrero',
  serving_size: '15 g',
  serving_quantity: 15,
  ingredients_text: 'Sugar,  palm oil, hazelnuts 13%',
  nutriments: {
    'energy-kcal_100g': 539,
    proteins_100g: 6.3,
    carbohydrates_100g: 57.5,
    fat_100g: 30.9,
    salt_100g: 0.107,
    calcium_100g: 0.108,
    'vitamin-a_100g': 0.0001,
    iron_100g: -1,
    zinc_100g: 'n/a',
  },
}

test('an Open Food Facts product becomes one serving of a manual food', () => {
  assert.deepEqual(foodFromProduct('3017620422003', product), {
    barcode: '3017620422003',
    name: 'Hazelnut spread (Nutella)',
    serving: '15 g',
    ingredients: 'Sugar, palm oil, hazelnuts 13%',
    nutrients: {
      calories: 80.85,
      protein: 0.95,
      carbs: 8.63,
      fat: 4.64,
      sodium: 6.42,
      calcium: 16.2,
      vitaminA: 15,
    },
    url: 'https://world.openfoodfacts.org/product/3017620422003',
  })
})

test('without a serving in grams, amounts are per 100 g; kJ is converted', () => {
  const food = foodFromProduct('96385074', {
    product_name: 'Crackers',
    serving_size: '1 packet',
    nutriments: { 'energy-kj_100g': 2092, proteins_100g: 10 },
  })
  assert.equal(food.serving, '100 g')
  assert.deepEqual(food.nutrients, { calories: 500, protein: 10 })
})

test('products without a name or calories, or with impossible amounts, are not used', () => {
  assert.equal(foodFromProduct('96385074', { nutriments: { 'energy-kcal_100g': 1 } }), null)
  assert.equal(foodFromProduct('96385074', { product_name: 'X', nutriments: {} }), null)
  assert.equal(foodFromProduct('96385074', null), null)
  const food = foodFromProduct('96385074', {
    product_name: 'X',
    nutriments: { 'energy-kcal_100g': 100, proteins_100g: 500 },
  })
  assert.deepEqual(food.nutrients, { calories: 100 })
})
