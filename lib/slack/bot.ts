import { Chat, Message, Thread } from "chat";
import { createSlackAdapter, type SlackEvent } from "@chat-adapter/slack";
import { createMemoryState } from "@chat-adapter/state-memory";

import { runAgent } from "@/lib/agent";
import type { RunMetadata } from "@/lib/observability";
import type { ImageAttachment } from "@/lib/slack/context";

const TEAM_ID_FALLBACK = "default";
const CHANNEL_CONTEXT_LIMIT = 10;
const THREAD_CONTEXT_LIMIT = 100;

const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

type SlackBot = Chat<{ slack: ReturnType<typeof createSlackAdapter> }>;

type SlackRawMessage = SlackEvent & {
  team?: string;
  team_id?: string;
};

const globalForSlackBot = globalThis as typeof globalThis & {
  __ibotSlackBot?: SlackBot;
};

function getRawSlackMessage(message: Message): SlackRawMessage | null {
  if (!message.raw || typeof message.raw !== "object") {
    return null;
  }

  return message.raw as SlackRawMessage;
}

function removeBotMention(text: string): string {
  return text.replace(/<@[A-Z0-9]+(?:\|[^>]+)?>/g, "").trim();
}

function getTeamId(message: Message): string {
  const raw = getRawSlackMessage(message);
  return raw?.team_id || raw?.team || TEAM_ID_FALLBACK;
}

function getPrompt(message: Message): string {
  const raw = getRawSlackMessage(message);
  const rawText = raw?.text?.trim();

  if (rawText) {
    const cleaned = removeBotMention(rawText);
    if (cleaned) {
      return cleaned;
    }
  }

  return message.text.trim();
}

async function collectRecentMessages(
  iterable: AsyncIterable<Message>,
  limit: number
): Promise<Message[]> {
  const messages: Message[] = [];

  for await (const msg of iterable) {
    messages.push(msg);
    if (messages.length >= limit) {
      break;
    }
  }

  return messages.reverse();
}

async function getContextMessages(thread: Thread, raw: SlackRawMessage | null): Promise<Message[]> {
  if (raw?.thread_ts) {
    return collectRecentMessages(thread.messages, THREAD_CONTEXT_LIMIT);
  }

  return collectRecentMessages(thread.channel.messages, CHANNEL_CONTEXT_LIMIT);
}

function formatMessagesForContext(messages: Message[]): string {
  return messages
    .map((msg) => {
      const timeStr = msg.metadata.dateSent.toLocaleString();
      const userName = msg.author.fullName || msg.author.userName || msg.author.userId;
      return `[${timeStr}] ${userName}: ${msg.text}`;
    })
    .join("\n");
}

async function extractImagesFromMessages(messages: Message[]): Promise<ImageAttachment[]> {
  const images: ImageAttachment[] = [];

  for (const message of messages) {
    for (const attachment of message.attachments ?? []) {
      if (attachment.type !== "image") {
        continue;
      }

      const mimeType = attachment.mimeType;
      if (!mimeType || !SUPPORTED_IMAGE_MIME_TYPES.has(mimeType)) {
        continue;
      }

      if (!attachment.fetchData) {
        continue;
      }

      try {
        const data = await attachment.fetchData();
        images.push({
          url: attachment.url || "",
          mimeType,
          base64: data.toString("base64"),
        });
      } catch (error) {
        console.error("Failed to fetch image attachment:", error);
      }
    }
  }

  return images;
}

async function processMention(thread: Thread, message: Message): Promise<void> {
  const sourceMessage = thread.createSentMessageFromMessage(message);
  const raw = getRawSlackMessage(message);

  try {
    await sourceMessage.addReaction("eyes");

    const [channelInfo, contextMessages] = await Promise.all([
      thread.channel.fetchMetadata().catch(() => null),
      getContextMessages(thread, raw),
    ]);

    const images = await extractImagesFromMessages(contextMessages);
    const context = formatMessagesForContext(contextMessages);
    const prompt = getPrompt(message);

    const metadata: RunMetadata = {
      userId: message.author.userId,
      userName: message.author.fullName || message.author.userName,
      channelId: raw?.channel || thread.channelId,
      channelName: channelInfo?.name,
      threadTs: raw?.thread_ts,
      isThread: !!raw?.thread_ts,
    };

    const response = await runAgent(prompt, context, {
      teamId: getTeamId(message),
      images,
      metadata,
    });

    await thread.post(response);

    await sourceMessage.removeReaction("eyes");
    await sourceMessage.addReaction("white_check_mark");
  } catch (error) {
    console.error("Slack mention processing failed:", error);

    try {
      await thread.post(
        "Sorry, I encountered an error while processing your request. Please try again."
      );
      await sourceMessage.removeReaction("eyes");
      await sourceMessage.addReaction("x");
    } catch {
      // Ignore Slack post/reaction failures after primary error.
    }
  }
}

function createSlackBot(): SlackBot {
  const bot = new Chat({
    userName: "ibot",
    adapters: {
      slack: createSlackAdapter(),
    },
    state: createMemoryState(),
  });

  bot.onNewMention(async (thread, message) => {
    await thread.subscribe();
    await processMention(thread, message);
  });

  bot.onSubscribedMessage(async (thread, message) => {
    if (!message.isMention) {
      return;
    }

    await processMention(thread, message);
  });

  return bot;
}

export const slackBot = globalForSlackBot.__ibotSlackBot || createSlackBot();

if (!globalForSlackBot.__ibotSlackBot) {
  globalForSlackBot.__ibotSlackBot = slackBot;
}
