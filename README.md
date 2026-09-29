# AI Capsule — CSE3CWA Assessment 3

AI Capsule is a cloud-deployed web application for saving, reviewing, and improving useful AI prompts.

The application uses a React frontend, an Express backend, SQLite persistence, GitHub OAuth authentication, and an application-issued JWT stored in a secure HttpOnly cookie.

## Live Application

https://cse3cwa-assessment-03-23108355.onrender.com

## Features

- GitHub OAuth login
- Application-issued JWT authentication
- Secure and HttpOnly authentication cookie
- Protected dashboard and API routes
- User-specific capsule ownership
- Create, read, update, and delete AI Capsules
- SQLite persistence
- Public health-check endpoint
- Cloud deployment on Render

## Technology Stack

### Frontend

- React
- Vite
- React Router

### Backend

- Node.js
- Express
- Passport
- GitHub OAuth
- JSON Web Token (JWT)
- SQLite
- better-sqlite3

### Deployment

- Render Web Service
- HTTPS production deployment

## Capsule Data

Each AI Capsule can store:

- Project name
- Prompt title
- Prompt version
- Prompt text
- Response summary
- Category
- Usefulness (`Good` or `Needs Improvement`)
- Reviewed status
- Improved status
- Screenshot evidence URL
- Notes

Each capsule is also associated with the authenticated user's ID.

## Authentication Flow

1. The user selects **Login with GitHub**.
2. The application redirects the user through the GitHub OAuth flow.
3. After successful OAuth authentication, the Express backend receives the verified GitHub user identity.
4. Express issues its own application JWT.
5. The JWT is stored in a cookie named `token`.
6. In production, the cookie is configured as `Secure` and `HttpOnly`.
7. Protected routes verify the application JWT before allowing access.
8. The verified JWT identity is used as the `user_id` for capsule ownership.

The application does not accept `user_id` from the browser for CRUD operations.

## API Endpoints

| Method | Endpoint | Authentication | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Health check |
| GET | `/api/me` | Required | Return authenticated user information |
| GET | `/api/capsules` | Required | Retrieve the authenticated user's capsules |
| POST | `/api/capsules` | Required | Create a capsule |
| PUT | `/api/capsules/:id` | Required | Update an owned capsule |
| DELETE | `/api/capsules/:id` | Required | Delete an owned capsule |
| POST | `/api/logout` | Cookie | Clear the authentication cookie |

## Route Protection and Ownership

Protected capsule endpoints use JWT authentication middleware.

For capsule operations, the backend derives the user identity from the verified JWT and scopes database operations using that identity. Update and delete operations require both the capsule ID and the authenticated user's ID.

This prevents a user from modifying or deleting another user's capsule simply by changing a record ID in a request.

## Security Verification

The deployed application was tested against the following cases.

### Public health check

```bash
curl -i https://cse3cwa-assessment-03-23108355.onrender.com/api/health
```

Expected result:

```text
HTTP 200
{"status":"ok"}
```

### Protected API without a JWT

```bash
curl -i https://cse3cwa-assessment-03-23108355.onrender.com/api/capsules
```

Expected result:

```text
HTTP 401
{"error":"Authentication required."}
```

### Protected API with a fake JWT

```bash
curl -i \
  -H "Cookie: token=fake-token-123" \
  https://cse3cwa-assessment-03-23108355.onrender.com/api/capsules
```

Expected result:

```text
HTTP 401
{"error":"Invalid or expired token."}
```

The production `token` cookie was also verified as `Secure` and `HttpOnly`.

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/ltu-23108355/CSE3CWA-Assessment-03.git
cd CSE3CWA-Assessment-03
```

### 2. Configure environment variables

Create `backend/.env`:

```env
PORT=3000
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
GITHUB_CALLBACK_URL=http://localhost:3000/auth/github/callback
JWT_SECRET=your_jwt_secret
NODE_ENV=development
```

Secrets must not be committed to Git.

### 3. Install and build

```bash
npm run build
```

### 4. Start the application

```bash
npm start
```

The production-style application is then available at:

```text
http://localhost:3000
```

For local GitHub OAuth, the OAuth application's callback URL must match:

```text
http://localhost:3000/auth/github/callback
```

## Project Structure

```text
CSE3CWA-Assessment-03/
├── backend/
│   ├── db.js
│   ├── server.js
│   ├── package.json
│   └── package-lock.json
├── frontend/
│   ├── src/
│   ├── package.json
│   └── package-lock.json
├── package.json
├── .gitignore
└── README.md
```

Generated files, dependencies, local database files, and environment secrets are excluded from version control where appropriate.

## Deployment

The application is deployed as a Render Web Service.

Render configuration:

```text
Branch: main
Build Command: npm run build
Start Command: npm start
NODE_ENV: production
```

Production OAuth uses the deployed HTTPS callback:

```text
https://cse3cwa-assessment-03-23108355.onrender.com/auth/github/callback
```

## Assessment Demonstration

The demonstration video shows:

- the deployed HTTPS application
- GitHub OAuth login
- access to the protected dashboard
- creation of an AI Capsule
- reading saved capsule data
- updating a capsule
- deleting a capsule
- JWT-protected API behaviour
- rejection of missing and invalid JWTs
- the `Secure` and `HttpOnly` production authentication cookie
