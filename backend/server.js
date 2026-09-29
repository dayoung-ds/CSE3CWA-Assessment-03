require("dotenv").config();

const express = require("express");
const passport = require("passport");
const GitHubStrategy = require("passport-github2").Strategy;
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const db = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(cookieParser());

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

function requireAuth(req, res, next) {
  const token = req.cookies.token;

  if (!token) {
    return res.status(401).json({ error: "Authentication required." });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = {
      id: String(decoded.id),
      username: decoded.username,
      displayName: decoded.displayName,
    };

    next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
}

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
    const token = jwt.sign(
      {
        id: String(req.user.id),
        username: req.user.username,
        displayName: req.user.displayName,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1h",
      }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 1000,
    });

    res.redirect(process.env.NODE_ENV === "production" ? "/dashboard" : "http://localhost:5173/dashboard");
  }
);

// Current authenticated user
app.get("/api/me", requireAuth, (req, res) => {
  res.json({
    id: req.user.id,
    username: req.user.username,
    displayName: req.user.displayName,
  });
});

// Logout
app.post("/api/logout", (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  });

  res.json({ message: "Logged out successfully." });
});

// READ
app.get("/api/capsules", requireAuth, (req, res) => {
  try {
    const capsules = db
      .prepare(`
        SELECT *
        FROM capsules
        WHERE user_id = ?
        ORDER BY created_at DESC, id DESC
      `)
      .all(req.user.id);

    res.json(capsules);
  } catch (error) {
    console.error("Error reading capsules:", error);
    res.status(500).json({ error: "Failed to retrieve capsules." });
  }
});

// CREATE
app.post("/api/capsules", requireAuth, (req, res) => {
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

    const result = db
      .prepare(`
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
      `)
      .run(
        req.user.id,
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
      .get(result.lastInsertRowid, req.user.id);

    res.status(201).json(newCapsule);
  } catch (error) {
    console.error("Error creating capsule:", error);
    res.status(500).json({ error: "Failed to create capsule." });
  }
});

// UPDATE
app.put("/api/capsules/:id", requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid capsule ID." });
    }

    const existingCapsule = db
      .prepare("SELECT * FROM capsules WHERE id = ? AND user_id = ?")
      .get(id, req.user.id);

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
      req.user.id
    );

    const updatedCapsule = db
      .prepare("SELECT * FROM capsules WHERE id = ? AND user_id = ?")
      .get(id, req.user.id);

    res.json(updatedCapsule);
  } catch (error) {
    console.error("Error updating capsule:", error);
    res.status(500).json({ error: "Failed to update capsule." });
  }
});

// DELETE
app.delete("/api/capsules/:id", requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid capsule ID." });
    }

    const result = db
      .prepare("DELETE FROM capsules WHERE id = ? AND user_id = ?")
      .run(id, req.user.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: "Capsule not found." });
    }

    res.json({ message: "Capsule deleted successfully." });
  } catch (error) {
    console.error("Error deleting capsule:", error);
    res.status(500).json({ error: "Failed to delete capsule." });
  }
});

// Temporary authenticated dashboard confirmation.
// React production dashboard will replace this during deployment integration.
app.get("/dashboard", requireAuth, (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>AI Capsule Dashboard</title>
      </head>
      <body style="font-family: Arial, sans-serif; padding: 40px;">
        <h1>AI Capsule Dashboard</h1>
        <p>Signed in as <strong>${req.user.username}</strong>.</p>
        <p>Your application JWT was successfully verified.</p>
        <p>The React dashboard will be connected to this protected route next.</p>
      </body>
    </html>
  `);
});

// Public landing page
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

