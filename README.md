# NutriTrack

A nutrition and calorie tracking application built with React, TypeScript, Node.js, and PostgreSQL.

NutriTrack is a full-stack project focused on making everyday nutrition tracking easier. It brings food logging, calorie tracking, personalized nutrition goals, recipe management, and weight tracking together in one place.

The idea behind the project was to build something practical while working with real-world application requirements such as authentication, database management, API design, and secure handling of user data.

## Features

### Food & Nutrition Tracking
- Log daily meals and keep track of calorie intake.
- Track macronutrients including protein, carbohydrates, and fats.
- Search for food items and view their nutritional information.
- Organize entries into breakfast, lunch, dinner, and snacks.
- Edit or remove previously logged meals.
- Review food logs from previous dates.

### Goals & Progress
- Set daily calorie and macronutrient targets.
- Calculate estimated calorie requirements using BMR and TDEE.
- Choose nutrition goals based on individual requirements.
- Record body weight and monitor changes over time.
- View historical nutrition and progress data.

### Recipes & Food Management
- Create and manage custom recipes.
- Track the nutritional composition of recipes.
- Add saved recipes to daily food logs.
- Reuse recently logged food items.

### Additional Features
- AI-assisted food logging through the Anthropic API.
- User registration, login, and email verification.
- Password reset and account management.
- Session management and authentication controls.
- Export personal nutrition data.
- Responsive interface for different screen sizes.

## Tech Stack

**Frontend**
- React 19
- TypeScript
- Vite
- Tailwind CSS
- TanStack Query
- React Router

**Backend**
- Node.js
- Express.js
- TypeScript
- Drizzle ORM
- Zod

**Database & Security**
- PostgreSQL
- JWT authentication
- Argon2id password hashing
- Refresh token rotation
- Redis-backed rate limiting

**Other Tools**
- Docker
- Nginx
- Vitest
- Supertest
- React Testing Library
- Git and GitHub

## Project Structure

```text
NutriTrack/
├── .github/
│   └── workflows/
├── backend/
│   ├── src/
│   ├── drizzle/
│   ├── tests/
│   └── package.json
├── frontend/
│   ├── src/
│   ├── tests/
│   └── package.json
├── docs/
│   ├── SECURITY.md
│   └── FRONTEND-REDESIGN.md
├── .env.example
├── docker-compose.prod.yml
└── README.md
```

## Getting Started

Want to run NutriTrack locally? Follow the steps below.

### Prerequisites

Make sure you have the following installed:

- Node.js and npm
- PostgreSQL or Docker
- Git

### 1. Clone the repository

```bash
git clone https://github.com/meranaamkhann/NutriTrack.git
cd NutriTrack
```

### 2. Set up the backend

```bash
cd backend
npm install
```

Create a `.env` file using the example configuration:

**Windows PowerShell**
```powershell
Copy-Item .env.example .env
```

**Linux / macOS**
```bash
cp .env.example .env
```

Configure the required environment variables in `backend/.env`, including your database connection and authentication secrets.

Generate a secure JWT secret if needed:

```bash
openssl rand -hex 32
```

Start PostgreSQL using Docker Compose if you are using the provided local database configuration:

```bash
docker compose up -d
```

Run database migrations:

```bash
npm run db:migrate
```

If you want to populate the database with initial data:

```bash
npm run db:seed
```

Start the backend:

```bash
npm run dev
```

The backend will be available at `http://localhost:4000`.

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend will be available at `http://localhost:5173`.

You can now open the application in your browser.

**Note:** Some features, such as email verification and password reset, require SMTP configuration. When SMTP is not configured, development links are printed in the backend console. AI-assisted logging also requires the relevant API configuration.

## Running Tests

NutriTrack includes separate test suites for the frontend and backend.

**Backend tests**

```bash
cd backend
npm test
```

**Frontend tests**

```bash
cd frontend
npm test
```

Additional frontend checks:

```bash
npm run lint
npx tsc -b
```

## Some Technical Decisions

A few parts of NutriTrack were particularly interesting to work on:

- **Authentication:** Implemented access and refresh token handling, hashed refresh tokens, token rotation, and session management.
- **Historical nutrition data:** Food and recipe entries retain nutritional snapshots so that changes to existing items do not unexpectedly alter previous food logs.
- **Duplicate request handling:** Database-level idempotency helps prevent duplicate entries when requests are retried.
- **Data validation:** Zod is used to validate incoming API data, while ownership checks help protect user-specific resources.
- **Deployment:** Docker and Nginx configurations are included for running the application in a production-oriented environment.

## What's Next?

There are still areas I'd like to improve as the project evolves:

- Expand the food database and nutritional information.
- Improve AI-assisted food logging.
- Add more detailed nutrition analytics and visualizations.
- Improve deployment monitoring and database backup strategies.
- Continue strengthening application security and testing.

## Security

Security-related implementation details and known limitations are documented separately in [SECURITY.md](docs/SECURITY.md).

## Author

**Asad Khan**

B.Tech Information Technology

[GitHub](https://github.com/meranaamkhann) | [LinkedIn](https://www.linkedin.com/in/meranaamkhann/)

---

NutriTrack is an independently developed project built to explore full-stack development, backend engineering, database design, and the practical challenges of building a complete application.