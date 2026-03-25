# Nodebase MVP

This is a runnable MVP for the Nodebase AI automation platform architecture.

## Included

- Next.js App Router frontend (dashboard + workflow details)
- Prisma data model (workflow, version, execution, steps)
- tRPC API endpoint scaffolding
- Trigger endpoint (`/api/trigger`) to run workflow executions
- DAG execution engine with topological sorting and step persistence

## Quick Start

1. Copy environment variables:

   `copy .env.example .env`

2. Push schema:

   `npm run db:push`

3. Start app:

   `npm run dev`

4. Open `http://localhost:3000`

## MVP Flow

1. Create a workflow from the homepage.
2. Open workflow details.
3. Click **Run Workflow**.
4. View execution status and step count update.

## Notes

- AI and action nodes are mocked in runtime for MVP behavior.
- Replace SQLite with Neon Postgres in production by changing Prisma datasource.
