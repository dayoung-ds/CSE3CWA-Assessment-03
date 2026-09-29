require("dotenv").config();

const express = require("express");
const passport = require("passport");
const GitHubStrategy = require("passport-github2").Strategy;
const db = require("./db");

const app = express();

const PORT = process.env.PORT || 3000;

// Temporary development user for CRUD.
// STEP 6-7 will replace this with the verified application JWT identity.
const DEV_USER_ID = "development-user";

app.use(express.json());

passport.use(
  new GitHubStrategy(
    {
      clientID: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
      callbackURL: process.env.GITHUB_CALLBACK_URL,
    },
    (accessToken, refreshToken, profile, done) => {
      const user = {
        id: String(profile.id),
        username: profile.username,
        displayName: profile.displayName || profile.username,
      };

      return done(null, user);
    }
  )
);

app.use(passport.initialize());

// Public health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Start GitHub OAuth
app.get(
  "/login",
  passport.authenticate("github", {
    scope: ["read:user"],
    session: false,
  })
);

// GitHub OAuth callback
app.get(
  "/auth/github/callback",
  passport.authenticate("github", {
    failureRedirect: "/?login=failed",
    session: false,
  }),
  (req, res) => {
    const username = encodeURIComponent(req.user.username || "GitHub user");

    res.redirect(`/dashboard?oauth=success&user=${username}`);
  }
);

// Temporary OAuth verification page.
// This will be replaced by the protected React dashboard after JWT is added.
app.get("/dashboard", (req, res) => {
  const oauthSuccess = req.query.oauth === "success";
  const username = req.query.user || "GitHub user";

  if (!oauthSuccess) {
    return res.redirect("/");
  }

  res.send(`
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>AI Capsule OAuth Test</title>
      </head>
      <body style="font-family: Arial, sans-serif; padding: 40px;">
        <h1>GitHub OAuth successful</h1>
        <p>Signed in as <strong>${username}</strong>.</p>
        <p>The OAuth flow is working correctly.</p>
        <p>JWT-protected dashboard access will be added next.</p>
      </body>
    </html>
  `);
});

// READ
app.get("/api/capsules", (req, res) => {
  try {
    const capsules = db
      .prepare(`
        SELECT *
        FROM capsules
        WHERE user_id = ?
        ORDER BY created_at DESC, id DESC
      `)
      .all(DEV_USER_ID);

    res.json(capsules);
  } catch (error) {
    console.error("Error reading capsules:", error);
    res.status(500).json({ error: "Failed to retrieve capsules." });
  }
});

// CREATE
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

// UPDATE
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

    db.prepare(`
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
    `).run(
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

// DELETE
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

app.get("/", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>AI Capsule</title>
      </head>
      <body style="font-family: Arial, sans-serif; padding: 40px;">
        <h1>AI Capsule</h1>
        <p>A private library for saving, reviewing and improving AI prompts.</p>
        <a href="/login">Login with GitHub</a>
      </body>
    </html>
  `);
});

app.listen(PORT, () => {
  console.log(`AI Capsule backend running on http://localhost:${PORT}`);
});

