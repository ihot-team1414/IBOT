This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## IHOT Command Canvas bridge

IBOT is the only service that talks directly to Slack. IHOT Command can read configured Canvas checklists and update their checked state through `GET` and `PATCH /api/ihot-command/canvases`.

Configure these server-side environment variables:

- `IHOT_COMMAND_API_KEY`: a long random shared key also configured in IHOT Command.
- `IHOT_COMMAND_CANVASES`: comma-separated Canvas IDs. An optional label can precede an ID, for example `Build:F123ABC,CAD:F456DEF`.

The Slack app needs `files:read`, `canvases:read`, and `canvases:write`, and IBOT must have access to every configured Canvas. Existing bot scopes remain unchanged.
