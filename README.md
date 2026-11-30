# Interview Arena

A place to practice coding interview problems by competing against other people instead of grinding alone.

You can solve problems on your own, challenge a friend to a duel, play ranked matches to climb the ladder, or join small tournaments. There's also a coach page that looks at how you've been doing and suggests what to work on next.

This is still a work in progress.

## Built with

Next.js, React, TypeScript, Tailwind, Prisma and PostgreSQL.

## Running it

You'll need Node.js and a PostgreSQL database.

1. Copy `.env.example` to `.env.local` and fill in the values.
2. Install and set up the database:

   ```
   npm install
   npm run db:migrate
   npm run db:seed
   ```

3. Start the app:

   ```
   npm run dev
   ```

Then open http://localhost:3000.
