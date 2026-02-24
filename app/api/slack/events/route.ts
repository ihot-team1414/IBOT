import { after } from "next/server";

import { slackBot } from "@/lib/slack/bot";

export async function POST(request: Request) {
  return slackBot.webhooks.slack(request, {
    waitUntil: (task) => after(() => task),
  });
}
