require("dotenv").config();

const express = require("express");
const db = require("./db");

const app = express();

const PORT = process.env.PORT || 3000;

// Temporary development user.
// This will be replaced by the authenticated user from the verified JWT.
const DEV_USER_ID = "development-user";

app.use(express.json());

// Public health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// READ - Get all capsules owned by the current user
app.get("/api/capsules", (req, res) => {
  try {
    const capsules = db
      .prepare(
        `
        SELECT *
        FROM capsules
        WHERE user_id = ?
        ORDER BY created_at DESC, id DESC
        `
      )
      .all(DEV_USER_ID);

    res.json(capsules);
  } catch (error) {
    console.error("Error reading capsules:", error);
    res.status(500).json({ error: "Failed to retrieve capsules." });
  }
});

// CREATE - Create a capsule for the current user
app.post("/api/capsules", (req, res) => {
  try {
    const {
      project_name,
      prompt_title,
      prompt_version,
      prompt_text,
      response_summary,
      category,
      usefulness,
      reviewed,
      improved,
      screenshot_url,
      notes,
    } = req.body;

    if (!project_name || !prompt_title || !prompt_text) {
      return res.status(400).json({
        error: "project_name, prompt_title and prompt_text are required.",
      });
    }

    const statement = db.prepare(`
      INSERT INTO capsules (
        user_id,
        project_name,
        prompt_title,
        prompt_version,
        prompt_text,
        response_summary,
        category,
        usefulness,
        reviewed,
        improved,
        screenshot_url,
        notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = statement.run(
      DEV_USER_ID,
      project_name.trim(),
      prompt_title.trim(),
      prompt_version || null,
      prompt_text.trim(),
      response_summary || null,
      category || null,
      usefulness ?? null,
      reviewed ? 1 : 0,
      improved ? 1 : 0,
      screenshot_url || null,
      notes || null
    );

    const newCapsule = db
      .prepare("SELECT * FROM capsules WHERE id = ? AND user_id = ?")
      .get(result.lastInsertRowid, DEV_USER_ID);

    res.status(201).json(newCapsule);
  } catch (error) {
    console.error("Error creating capsule:", error);
    res.status(500).json({ error: "Failed to create capsule." });
  }
});

// UPDATE - Update a capsule owned by the current user
app.put("/api/capsules/:id", (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid capsule ID." });
    }

    const existingCapsule = db
      .prepare("SELECT * FROM capsules WHERE id = ? AND user_id = ?")
      .get(id, DEV_USER_ID);

    if (!existingCapsule) {
      return res.status(404).json({ error: "Capsule not found." });
    }

    const {
      project_name,
      prompt_title,
      prompt_version,
      prompt_text,
      response_summary,
      category,
      usefulness,
      reviewed,
      improved,
      screenshot_url,
      notes,
    } = req.body;

    if (!project_name || !prompt_title || !prompt_text) {
      return res.status(400).json({
        error: "project_name, prompt_title and prompt_text are required.",
      });
    }

    db.prepare(
      `
      UPDATE capsules
      SET
        project_name = ?,
        prompt_title = ?,
        prompt_version = ?,
        prompt_text = ?,
        response_summary = ?,
        category = ?,
        usefulness = ?,
        reviewed = ?,
        improved = ?,
        screenshot_url = ?,
        notes = ?
      WHERE id = ? AND user_id = ?
      `
    ).run(
      project_name.trim(),
      prompt_title.trim(),
      prompt_version || null,
      prompt_text.trim(),
      response_summary || null,
      category || null,
      usefulness ?? null,
      reviewed ? 1 : 0,
      improved ? 1 : 0,
      screenshot_url || null,
      notes || null,
      id,
      DEV_USER_ID
    );

    const updatedCapsule = db
      .prepare("SELECT * FROM capsules WHERE id = ? AND user_id = ?")
      .get(id, DEV_USER_ID);

    res.json(updatedCapsule);
  } catch (error) {
    console.error("Error updating capsule:", error);
    res.status(500).json({ error: "Failed to update capsule." });
  }
});

// DELETE - Delete a capsule owned by the current user
app.delete("/api/capsules/:id", (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid capsule ID." });
    }

    const result = db
      .prepare("DELETE FROM capsules WHERE id = ? AND user_id = ?")
      .run(id, DEV_USER_ID);

    if (result.changes === 0) {
      return res.status(404).json({ error: "Capsule not found." });
    }

    res.json({ message: "Capsule deleted successfully." });
  } catch (error) {
    console.error("Error deleting capsule:", error);
    res.status(500).json({ error: "Failed to delete capsule." });
  }
});

app.listen(PORT, () => {
  console.log(`AI Capsule backend running on http://localhost:${PORT}`);
});

