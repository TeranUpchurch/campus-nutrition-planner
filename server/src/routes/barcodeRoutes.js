const { Router } = require('express')
const { publicRateLimit } = require('../middleware/publicRateLimit')
const { createBarcodeService } = require('../services/barcodeService')

/** GET /api/barcode/:code: a packaged food from Open Food Facts (plan task M13). */
function createBarcodeRouter({ service = createBarcodeService() } = {}) {
  const router = Router()
  // Stricter than other public reads: each new code is a request to a third party.
  router.use('/barcode', publicRateLimit({ limit: 20 }))
  router.get('/barcode/:code', async (req, res) => {
    try {
      const { food } = await service.lookup(req.params.code)
      res.set('Cache-Control', 'private, max-age=3600')
      if (!food)
        return res
          .status(404)
          .json({ message: 'No product with nutrition facts for this barcode.' })
      return res.json({ food })
    } catch (error) {
      if (error.message === 'BARCODE_INVALID')
        return res
          .status(400)
          .json({ message: 'Check the barcode: it should be 8, 12, 13 or 14 digits.' })
      // Never pass upstream details on; say only that the lookup is unavailable.
      console.warn(`Barcode lookup failed: ${error.message.slice(0, 80)}`)
      return res
        .status(503)
        .json({ message: 'Barcode lookup is unavailable right now. Please enter the food below.' })
    }
  })
  return router
}

module.exports = { createBarcodeRouter }
