const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function initDb() {
  const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  await pool.query(schema);

  // Seed default operator user (Bonus login)
  const adminEmail = process.env.SEED_USER_EMAIL || "operator@eyerov.com";
  const adminPass = process.env.SEED_USER_PASSWORD || "eyerov123";
  const existing = await pool.query("SELECT id FROM users WHERE email = $1", [
    adminEmail,
  ]);

  if (existing.rowCount === 0) {
    const hash = await bcrypt.hash(adminPass, 10);
    await pool.query(
      "INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, $3, $4)",
      [adminEmail, hash, "ROV Operator", "operator"],
    );
  }

  // Seed initial sample equipment if table is empty
  const eqCount = await pool.query(
    "SELECT COUNT(*)::int AS count FROM equipment",
  );
  if (eqCount.rows[0].count === 0) {
    await pool.query(
      `INSERT INTO equipment (name, type, status) VALUES
       ('TUNA-01 Underwater ROV', 'ROV', 'Available'),
       ('SONAR-X2 Multibeam', 'Sonar', 'Deployed'),
       ('Tether Reel 300m', 'Cable', 'Maintenance'),
       ('Thruster Pod T200', 'Actuator', 'Available')`,
    );
  }
}

module.exports = { pool, initDb };
