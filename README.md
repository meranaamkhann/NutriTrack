NutriTrack

A full-stack nutrition and calorie tracking application built to make everyday food tracking, goal management, and nutritional progress easier to understand.

NutriTrack helps users track their daily calorie intake, monitor macronutrients, manage food and recipe logs, and follow their nutrition goals through a centralized dashboard.

The application combines a React-based frontend with a TypeScript backend and PostgreSQL database, with additional support for AI-assisted food logging.

Features

Nutrition & Food Tracking

Daily calorie and macronutrient tracking.

Food search and nutritional information.

Log meals with quantities and individual serving units.

Organize food entries by meal: Breakfast, Lunch, Dinner, and Snacks.

Edit and delete previously logged entries.

Navigate between dates to review historical food logs.

Quickly reuse recently logged foods.

Personalized Nutrition Goals

Calculate estimated calorie requirements using BMR and TDEE.

Guided onboarding to establish initial nutrition targets.

Support for weight loss, maintenance, and other nutrition goals.

Customize daily calorie targets manually.

Maintain historical records of goal changes.

Recipes & AI-Assisted Logging

Create and manage custom recipes.

Calculate nutritional values for recipes.

Add recipes directly to the daily food diary.

AI-assisted food logging through natural-language input.

Review AI-generated food entries before saving them.

Progress Monitoring

Track body weight over time.

Monitor calorie and macronutrient trends.

Review historical nutrition records.

Export personal tracking data.

Authentication & Account Management

User registration and login.

JWT-based authentication and session management.

Secure password hashing using Argon2id.

Email verification and password reset.

Change email address and password.

View and manage active sessions.

Account deletion with re-authentication.

Admin-level access controls and audit logging.

Application Experience

Responsive React interface.

Cached server state using TanStack Query.

Optimistic updates with rollback on failed requests.

Loading skeletons and toast notifications.

Metric and imperial unit preferences.

Tech Stack

Layer

Technologies

Frontend

React 19, TypeScript, Vite

Styling

Tailwind CSS 4

Routing

React Router

Data Fetching

TanStack Query

Backend

Node.js, Express.js, TypeScript

Database

PostgreSQL

ORM

Drizzle ORM

Authentication

JWT, Argon2id

Validation

Zod

Email

Nodemailer, SMTP

AI Integration

Anthropic API

Rate Limiting

Express Rate Limit, Redis

Testing

Vitest, Supertest, React Testing Library

Development

Git, Docker

Project Structure

NutriTrack/
│
├── backend/
│   ├── src/
│   │   ├── db/
│   │   ├── routes/
│   │   ├── services/
│   │   └── server.ts
│   ├── drizzle/
│   ├── tests/
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   ├── tests/
│   ├── package.json
│   └── vite.config.ts
│
├── docs/
│   └── SECURITY.md
│
└── README.md

Getting Started

Follow these steps to run NutriTrack locally.

Prerequisites

Make sure you have the following installed:

Node.js

npm

PostgreSQL or Docker

Git

1. Clone the repository

git clone https://github.com/meranaamkhann/NutriTrack.git
cd NutriTrack

2. Configure the database and backend

Navigate to the backend directory:

cd backend

Start the PostgreSQL database using Docker Compose:

docker compose up -d

Alternatively, configure an existing PostgreSQL instance using the settings documented in .env.example.

Create your environment file:

cp .env.example .env

On Windows PowerShell, use:

Copy-Item .env.example .env

Configure the required environment variables in .env. Generate a secure JWT access secret rather than using a placeholder:

openssl rand -hex 32

Install dependencies:

npm install

Generate database migrations and apply them:

npm run db:generate
npm run db:migrate

Start the backend development server:

npm run dev

The backend runs at:

http://localhost:4000

3. Configure the frontend

Open a separate terminal:

cd frontend
npm install
npm run dev

The frontend development server runs at:

http://localhost:5173

Open the URL in your browser, register an account, and start using NutriTrack.

Note: For local development, email verification and password-reset links are printed in the backend console when SMTP is not configured. Refer to backend/.env.example for optional email and AI provider configuration.

Available Scripts

Backend

Command

Description

npm run dev

Start development server

npm run build

Compile TypeScript

npm start

Start compiled server

npm test

Run backend tests

npm run db:generate

Generate database migrations

npm run db:migrate

Apply database migrations

npm run db:studio

Open Drizzle Studio

npm run db:seed

Seed database

Frontend

Command

Description

npm run dev

Start Vite development server

npm run build

Type-check and build frontend

npm run preview

Preview production build

npm run test

Run frontend tests

npm run lint

Run Oxlint

Testing

Testing is included on both the frontend and backend.

The test suites cover areas such as:

Nutrition calculations and goal management.

Authentication and session handling.

Food and recipe logging.

Data ownership and authorization.

Duplicate submission protection.

API validation and error handling.

Frontend interactions and user workflows.

The project's security documentation currently records 92 passing backend tests and 36 passing frontend tests.

Run the test suites independently:

cd backend
npm test

cd frontend
npm test

Security Considerations

Security has been considered throughout the application, particularly around authentication, user data, and API access.

Some implemented protections include:

Argon2id password hashing.

HttpOnly and SameSite refresh-token cookies.

Input validation and sanitization.

Database-level duplicate submission protection.

Account-level login protection and rate limiting.

Ownership checks for user-specific resources.

Administrative audit logging.

Protection against sensitive information appearing in application logs.

For a more detailed breakdown of security decisions, resolved findings, and remaining considerations, see SECURITY.md.

Current Limitations

NutriTrack is an actively developed project. Some integrations and production-readiness requirements still need additional verification.

The Anthropic integration has not yet been validated against a live AI provider.

Redis-backed rate limiting requires testing against a real Redis deployment.

Automated database backups and production monitoring are not included.

Two-factor authentication is not currently implemented.

Independent penetration testing has not been conducted.

Future Improvements

Potential areas for further development include:

More comprehensive nutrition analytics.

Additional food database integrations.

Expanded nutritional recommendations.

Improved AI-assisted meal recognition and logging.

Production deployment monitoring and infrastructure improvements.

Author

Asad Khan

B.Tech Information Technology

GitHub: @meranaamkhann

LinkedIn: Asad Khan

NutriTrack is a personal full-stack development project focused on building a practical nutrition tracking application while exploring backend engineering, database design, authentication, API development, and frontend application architecture.