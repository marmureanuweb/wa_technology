### WA TECHNOLOGY 

## Problem
- Our platform serves over 5,000 requests per second for promotional banners. Currently, the system is a
  simple node.js API that queries a MongoDB database on every request. During peak traffic, the database
  CPU spikes, and latency exceeds 500ms, leading to lost conversion opportunities.

## Goal
- Re-architect the banner delivery service for extreme scalability and write a core component of the new
implementation.

## Authentication
- The API will be authenticated using JWT
- `Authorization: Bearer dev-token-123`

## Solution
- Use Redis as a cache layer to store the banner data.
- Use Bun for development and production.
- Use Fastify for API development.
- Use MongoDB for database storage.
- Use Docker Compose for development and production.

### How to run
Ideally, you should use docker-compose to run the application, and `bun` for development.

- `bun install` // install dependencies
- `docker-compose up` // start the application
- `bun run dev` // run the application in development mode
- `bun start` // run the application
- `bun test` // run tests
- `bun precommit` // run pre-commit hooks

### Tech Stack
- Node.js
- Fastify
- MongoDB
- Redis
- Docker

### Testing
- `bun test`
