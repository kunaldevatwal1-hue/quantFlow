const express = require("express");
const stocks = require("../data/stocks");

const router = express.Router();
const allowedQueryParameters = new Set([
  "search",
  "sector",
  "minPrice",
  "maxPrice",
  "page",
  "limit"
]);

function getQueryString(query, name) {
  const value = query[name];
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${name} must be a non-empty string`);
  }

  return value.trim();
}

function getPrice(query, name) {
  const value = getQueryString(query, name);
  if (value === undefined) {
    return undefined;
  }

  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) {
    throw new Error(`${name} must be a non-negative number`);
  }

  const price = Number(value);
  if (!Number.isFinite(price)) {
    throw new Error(`${name} must be a non-negative number`);
  }
  return price;
}

function getPositiveInteger(query, name) {
  const value = getQueryString(query, name);
  if (value === undefined) {
    return undefined;
  }

  if (!/^\d+$/.test(value)) {
    throw new Error(`${name} must be a positive integer`);
  }

  const integer = Number(value);
  if (!Number.isSafeInteger(integer) || integer < 1) {
    throw new Error(`${name} must be a positive integer`);
  }
  return integer;
}

function parseStockQuery(query) {
  const unknownParameters = Object.keys(query).filter(
    (name) => !allowedQueryParameters.has(name)
  );
  if (unknownParameters.length > 0) {
    throw new Error(`Unknown query parameter: ${unknownParameters[0]}`);
  }

  const filters = {
    search: getQueryString(query, "search"),
    sector: getQueryString(query, "sector"),
    minPrice: getPrice(query, "minPrice"),
    maxPrice: getPrice(query, "maxPrice"),
    page: getPositiveInteger(query, "page"),
    limit: getPositiveInteger(query, "limit")
  };

  if (
    filters.minPrice !== undefined &&
    filters.maxPrice !== undefined &&
    filters.minPrice > filters.maxPrice
  ) {
    throw new Error("minPrice must be less than or equal to maxPrice");
  }

  return filters;
}

router.get("/api/stocks", (req, res) => {
  let filters;
  try {
    filters = parseStockQuery(req.query);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }

  let results = stocks.filter((stock) => {
    const matchesSearch =
      filters.search === undefined ||
      stock.symbol.toLowerCase().includes(filters.search.toLowerCase()) ||
      stock.name.toLowerCase().includes(filters.search.toLowerCase());
    const matchesSector =
      filters.sector === undefined ||
      stock.sector.toLowerCase() === filters.sector.toLowerCase();
    const matchesMinPrice =
      filters.minPrice === undefined || stock.price >= filters.minPrice;
    const matchesMaxPrice =
      filters.maxPrice === undefined || stock.price <= filters.maxPrice;

    return (
      matchesSearch && matchesSector && matchesMinPrice && matchesMaxPrice
    );
  });

  const hasPagination =
    filters.page !== undefined || filters.limit !== undefined;
  if (!hasPagination) {
    return res.json(results);
  }

  const page = filters.page ?? 1;
  const limit = filters.limit ?? 10;
  const total = results.length;
  const totalPages = Math.ceil(total / limit);
  const start = (page - 1) * limit;
  results = results.slice(start, start + limit);

  return res.json({
    data: results,
    pagination: {
      page,
      limit,
      total,
      totalPages
    }
  });
});

router.get("/api/stocks/:symbol", (req, res) => {
  const stock = stocks.find(
    (item) => item.symbol.toLowerCase() === req.params.symbol.toLowerCase()
  );

  if (!stock) {
    return res.status(404).json({ error: "Stock not found" });
  }

  return res.json(stock);
});

module.exports = router;
