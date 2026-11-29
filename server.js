const express = require("express");
const { Pool } = require("pg");
const { createClient } = require("redis");
const os = require("os");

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
    SELECT 'item-' || g FROM generate_series(1, 1000000) g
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
    await redis.set(key, JSON.stringify(rows[0]), { EX: 60 });
    return res.json(rows[0]);
  } catch (e) {
    return res.status(404).json({ error: e.message });
  }
});
app.get("/hot", async (req, res) => {
  const cached = await redis.get("hot");
  if (cached) return res.json(cached);
  const body = await loadHot();
  return res.send(body);
});
app.get("/search", async (req, res) => {
  const name = req.query?.name;
  if (!name) return res.status(400).json({ error: "name required" });
  const { rows } = await pool.query(
    " SELECT id,name from items where name = $1",
    [`${name}`],
  );
  return res.json(rows);
});
async function loadHot() {
  for (let i = 0; i < 100; i++) {
    const cached = await redis.get("hot");
    if (cached) return cached; // someone filled it
    const got = await redis.set("lock:hot", "1", { NX: true, PX: 5000 });
    if (got) {
      await redis.incr("db_hits");
      const { rows } = await pool.query(
        "SELECT id, name FROM items, pg_sleep(1) WHERE id = 1",
      );
      const body = JSON.stringify(rows[0]);
      await redis.set("hot", body, { EX: 60 });
      await redis.del("lock:hot");
      return body;
    }
    await new Promise((r) => setTimeout(r, 20)); // wait, then re-check
  }
  throw new Error("timeout waiting for cache");
}
init().then(() => {
  app.listen(8000, () => {
    console.log("API on 8000 PORT started");
  });
});
