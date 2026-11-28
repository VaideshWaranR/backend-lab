const express = require("express");
const { Pool } = require("pg");
const { createClient } = require("redis");

const app = express();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
});
const redis = createClient({ url: process.env.REDIS_URL });

async function init() {
  await redis.connect();
  await pool.query(
    "CREATE TABLE IF NOT EXISTS items (id serial PRIMARY KEY , name text)",
  );
  await pool.query(`INSERT INTO items (name)
    SELECT 'item-' || g FROM generate_series(1, 1000) g
    WHERE NOT EXISTS (SELECT 1 FROM items)`);
}

app.get("/health", (req, res) => {
  return res.status(200).json({ ok: true });
});

app.get("/items/:id", async (req, res) => {
  try {
    const key = `item:${req.params.id}`;
    const cached = await redis.get(key);
    if (cached) return res.json(JSON.parse(cached));
    const { rows } = await pool.query(
      "SELECT id,name FROM items WHERE id= $1",
      [req.params.id],
    );
    if (!rows.length)
      return res.json(404).json({
        error: "not found ",
      });
    await redis.set(key, JSON.stringify(rows[0]), { expiration: 60 });
    return res.json(rows[0]);
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

init().then(() => {
  app.listen(8000, () => {
    console.log("API on 8000 PORT started");
  });
});
