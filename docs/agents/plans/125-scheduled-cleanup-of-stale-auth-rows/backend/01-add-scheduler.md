# Add the scheduler
Add `@nestjs/schedule` (a version compatible with NestJS 11) to `backend/package.json` dependencies, installing it through docker-compose (for example `docker-compose run --rm citadel_placeholder_app yarn add @nestjs/schedule`), never on the host. Register `ScheduleModule.forRoot()` in `AppModule`'s `imports`, next to `EventEmitterModule.forRoot()`, and update the module's JSDoc to mention it. This step is the scheduling setup that future periodic jobs will reuse.

## Files to Change
- `backend/package.json` / `backend/yarn.lock`: add `@nestjs/schedule`.
- `backend/src/app.module.ts`: import and register `ScheduleModule.forRoot()`.
