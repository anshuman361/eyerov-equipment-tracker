const express = require("express");
const { pool } = require("../db");
const { requireAuth } = require("../middleware/auth");

const ALLOWED_STATUSES = ["Available", "Deployed", "Maintenance", "Offline"];

function createEquipmentRouter(io) {
  const router = express.Router();

  // List all equipment (with optional status/search filters)
  router.get("/", async (req, res) => {
    try {
      const { status, q } = req.query;
      const conditions = [];
      const params = [];

      if (status && ALLOWED_STATUSES.includes(status)) {
        params.push(status);
        conditions.push(`e.status = $${params.length}`);
      }
      if (q && q.trim()) {
        params.push(`%${q.trim()}%`);
        conditions.push(
          `(e.name ILIKE $${params.length} OR e.type ILIKE $${params.length})`,
        );
      }

      const whereClause = conditions.length
        ? `WHERE ${conditions.join(" AND ")}`
        : "";
      const result = await pool.query(
        `SELECT e.id, e.name, e.type, e.status, e.created_at, e.updated_at, u.name AS updated_by_name
         FROM equipment e
         LEFT JOIN users u ON e.updated_by = u.id
         ${whereClause}
         ORDER BY e.updated_at DESC, e.id DESC`,
        params,
      );
      return res.json(result.rows);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Failed to fetch equipment" });
    }
  });

  // Create equipment (protected)
  router.post("/", requireAuth, async (req, res) => {
    try {
      const { name, type, status = "Available" } = req.body;
      if (!name?.trim() || !type?.trim()) {
        return res.status(400).json({ error: "Name and type are required" });
      }
      if (!ALLOWED_STATUSES.includes(status)) {
        return res
          .status(400)
          .json({
            error: `Invalid status. Allowed: ${ALLOWED_STATUSES.join(", ")}`,
          });
      }

      const result = await pool.query(
        `INSERT INTO equipment (name, type, status, updated_by)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, type, status, created_at, updated_at`,
        [name.trim(), type.trim(), status, req.user.id],
      );
      const item = { ...result.rows[0], updated_by_name: req.user.name };
      io.emit("equipment:created", item);
      return res.status(201).json(item);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Failed to create equipment" });
    }
  });

  // Update equipment (protected)
  router.put("/:id", requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        return res.status(400).json({ error: "Invalid equipment ID" });
      }

      const { name, type, status } = req.body;
      if (status && !ALLOWED_STATUSES.includes(status)) {
        return res
          .status(400)
          .json({
            error: `Invalid status. Allowed: ${ALLOWED_STATUSES.join(", ")}`,
          });
      }

      const existing = await pool.query(
        "SELECT * FROM equipment WHERE id = $1",
        [id],
      );
      if (existing.rowCount === 0) {
        return res.status(404).json({ error: "Equipment not found" });
      }

      const nextName = name?.trim() || existing.rows[0].name;
      const nextType = type?.trim() || existing.rows[0].type;
      const nextStatus = status || existing.rows[0].status;

      const result = await pool.query(
        `UPDATE equipment
         SET name = $1, type = $2, status = $3, updated_by = $4, updated_at = NOW()
         WHERE id = $5
         RETURNING id, name, type, status, created_at, updated_at`,
        [nextName, nextType, nextStatus, req.user.id, id],
      );
      const item = { ...result.rows[0], updated_by_name: req.user.name };
      io.emit("equipment:updated", item);
      return res.json(item);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Failed to update equipment" });
    }
  });

  // Delete equipment (protected)
  router.delete("/:id", requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        return res.status(400).json({ error: "Invalid equipment ID" });
      }

      const result = await pool.query(
        "DELETE FROM equipment WHERE id = $1 RETURNING id",
        [id],
      );
      if (result.rowCount === 0) {
        return res.status(404).json({ error: "Equipment not found" });
      }

      io.emit("equipment:deleted", { id });
      return res.status(204).send();
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Failed to delete equipment" });
    }
  });

  return router;
}

module.exports = createEquipmentRouter;
