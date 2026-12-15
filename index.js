
const express = require("express");
const {
  Client,
  GatewayIntentBits,
  ChannelType
} = require("discord.js");

const app = express();

const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN;
const API_KEY = process.env.API_KEY;
const GUILD_ID = "1379662826867789915";

let botReady = false;
let guildData = null;

if (!BOT_TOKEN || !API_KEY) {
  console.error("ERROR: BOT_TOKEN or API_KEY is missing!");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates
  ],
  ws: {
    properties: {
      browser: "Discord Voice Widget"
    }
  }
});

// Проверка состояния Discord
async function checkDiscordConnection() {
  try {
    console.log("Checking Discord API...");

    const response = await fetch(
      "https://discord.com/api/v10/gateway",
      { signal: AbortSignal.timeout(10000) }
    );

    console.log("Discord API HTTP status:", response.status);

    if (!response.ok) {
      console.error("Discord API returned an error");
      return;
    }

    console.log("Discord API connection successful");
  } catch (error) {
    console.error("Discord API connection failed:", error.message);
  }
}

// Получение голосовых каналов и участников
async function updateGuildData() {
  const guild = await client.guilds.fetch(GUILD_ID);

  await guild.channels.fetch();

  const channels = guild.channels.cache
    .filter(channel =>
      channel.type === ChannelType.GuildVoice ||
      channel.type === ChannelType.GuildStageVoice
    )
    .sort((a, b) => a.rawPosition - b.rawPosition)
    .map(channel => {
      const members = [...channel.members.values()].map(member => ({
        id: member.id,
        name: member.displayName,
        avatar: member.displayAvatarURL({
          extension: "png",
          size: 128
        })
      }));

      return {
        id: channel.id,
        name: channel.name,
        members
      };
    });

  guildData = {
    server: guild.name,
    updatedAt: new Date().toISOString(),
    channels
  };

  return guildData;
}

// API для виджета
app.get("/", (req, res) => {
  res.send("Discord Voice Widget is running");
});

app.get("/api/voice", async (req, res) => {
  const auth = req.headers.authorization;

  if (auth !== `Bearer ${API_KEY}`) {
    return res.status(401).json({
      error: "Unauthorized"
    });
  }

  if (!botReady) {
    return res.status(503).json({
      error: "Discord bot is not connected yet"
    });
  }

  try {
    const data = await updateGuildData();
    res.json(data);
  } catch (error) {
    console.error("API error:", error);

    res.status(500).json({
      error: "Could not load Discord voice channels"
    });
  }
});

// Discord events
client.once("ready", async () => {
  console.log("--------------------------------");
  console.log("DISCORD BOT CONNECTED!");
  console.log("Bot:", client.user.tag);
  console.log("--------------------------------");

  try {
    await updateGuildData();
    botReady = true;

    console.log("Guild loaded:", guildData.server);
    console.log("Voice channels:", guildData.channels.length);
    console.log("Bot is ready for widget requests");
  } catch (error) {
    console.error("Guild loading failed:", error);
  }
});

client.on("error", error => {
  console.error("Discord client error:", error);
});

client.on("shardError", error => {
  console.error("Discord shard error:", error);
});

client.on("shardDisconnect", (event, id) => {
  console.error("Discord disconnected:", id, event.code);
  botReady = false;
});

client.on("shardReconnecting", () => {
  console.log("Discord reconnecting...");
  botReady = false;
});

client.on("voiceStateUpdate", async () => {
  if (!botReady) return;

  try {
    await updateGuildData();
  } catch (error) {
    console.error("Voice update failed:", error.message);
  }
});

// Start server
app.listen(PORT, () => {
  console.log("API listening on port", PORT);
});

// Start Discord bot
async function startBot() {
  await checkDiscordConnection();

  console.log("Starting Discord bot login...");

  try {
    await Promise.race([
      client.login(BOT_TOKEN),
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error("Discord login timed out after 45 seconds")),
          45000
        )
      )
    ]);

    console.log("Discord login request completed");
  } catch (error) {
    console.error("DISCORD LOGIN FAILED:", error);
    process.exit(1);
  }
}

startBot();

process.on("unhandledRejection", error => {
  console.error("Unhandled rejection:", error);
});

process.on("uncaughtException", error => {
  console.error("Uncaught exception:", error);
  process.exit(1);
});
