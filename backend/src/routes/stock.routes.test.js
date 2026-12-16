const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const app = require("../app");

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

async function getStocks(query = "") {
  const response = await fetch(`${baseUrl}/api/stocks${query}`);
  return {
    status: response.status,
    body: await response.json()
  };
}

test("returns the original stock array when no query is supplied", async () => {
  const { status, body } = await getStocks();

  assert.equal(status, 200);
  assert.ok(Array.isArray(body));
  assert.equal(body.length, 5);
  assert.equal(body[0].symbol, "RELIANCE");
});

test("searches stock symbols and names case-insensitively", async () => {
  const { status, body } = await getStocks("?search=tAtA");

  assert.equal(status, 200);
  assert.deepEqual(body.map((stock) => stock.symbol), ["TCS"]);
});

test("filters sectors case-insensitively", async () => {
  const { status, body } = await getStocks("?sector=it");

  assert.equal(status, 200);
  assert.deepEqual(
    body.map((stock) => stock.symbol),
    ["TCS", "INFY"]
  );
});

test("filters by inclusive price range", async () => {
  const { status, body } = await getStocks("?minPrice=1650&maxPrice=1750");

  assert.equal(status, 200);
  assert.deepEqual(
    body.map((stock) => stock.symbol),
    ["INFY", "HDFCBANK"]
  );
});

test("combines search, sector, price filters, and pagination", async () => {
  const { status, body } = await getStocks(
    "?search=s&sector=IT&minPrice=1600&maxPrice=4000&page=1&limit=1"
  );

  assert.equal(status, 200);
  assert.deepEqual(body, {
    data: [
      {
        id: 2,
        symbol: "TCS",
        name: "Tata Consultancy Services",
        price: 3800,
        sector: "IT",
        exchange: "NSE"
      }
    ],
    pagination: {
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2
    }
  });
});

test("uses default pagination values when only page is supplied", async () => {
  const { status, body } = await getStocks("?page=1");

  assert.equal(status, 200);
  assert.equal(body.pagination.page, 1);
  assert.equal(body.pagination.limit, 10);
  assert.equal(body.pagination.total, 5);
});

test("rejects malformed, contradictory, repeated, and unknown parameters", async (t) => {
  const invalidQueries = [
    "?minPrice=-1",
    "?page=1.5",
    "?limit=0",
    "?minPrice=2000&maxPrice=1000",
    "?page=1&page=2",
    "?unknown=value"
  ];

  for (const query of invalidQueries) {
    await t.test(query, async () => {
      const { status, body } = await getStocks(query);
      assert.equal(status, 400);
      assert.equal(typeof body.error, "string");
    });
  }
});

test("returns 404 for an unknown stock symbol", async () => {
  const response = await fetch(`${baseUrl}/api/stocks/UNKNOWN`);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Stock not found" });
});
