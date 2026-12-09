# Backend tests go here.

The planned stack is Vitest (or Jest) + Supertest + mongodb-memory-server.
Because `src/app.js` exports the Express app without calling `listen()`, tests
can import it directly and hit routes without opening a real port or touching
the Atlas database.
