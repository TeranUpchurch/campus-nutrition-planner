# Server tests

Plain `node:test` with `node:assert`, no test framework or database: run `npm test`
from `server/` (or the repo root). Tests start the app or one router on a random
local port (`helpers.js`) and passes in-memory stores and stand-in AI and school
replies, so nothing reaches MongoDB, Anthropic or a school site.
