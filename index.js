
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

if (!BOT_TOKEN || !API_KEY) {
  throw new Error("Missing BOT_TOKEN or API_KEY environment variable");
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates
  ]
});

app.get("/api/voice", async (req, res) => {
  const auth = req.headers.authorization;

  if (auth !== `Bearer ${API_KEY}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    await guild.channels.fetch();

    const channels = guild.channels.cache
      .filter(channel =>
        channel.type === ChannelType.GuildVoice ||
        channel.type === ChannelType.GuildStageVoice
      )
      .sort((a, b) => a.rawPosition - b.rawPosition)
      .map(channel => ({
        id: channel.id,
        name: channel.name,
        members: [...channel.members.values()].map(member => ({
          id: member.id,
          name: member.displayName,
          avatar: member.displayAvatarURL({
            extension: "png",
            size: 128
          })
        }))
      }));

    res.json({
      server: guild.name,
      updatedAt: new Date().toISOString(),
      channels
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load voice channels" });
  }
});

app.get("/", (req, res) => {
  res.send("Discord Voice Widget is running");
});

app.listen(PORT, () => {
  console.log(`API listening on port ${PORT}`);
});

client.once("ready", () => {
  console.log(`Discord bot connected as ${client.user.tag}`);
});

client.on("error", (error) => {
  console.error("Discord client error:", error);
});

client.on("shardError", (error) => {
  console.error("Discord shard error:", error);
});

client.on("shardReady", (id) => {
  console.log(`Discord shard ${id} is ready`);
});
client.on("debug", (message) => {
  console.log("Discord debug:", message);
});

client.on("warn", (message) => {
  console.log("Discord warning:", message);
});

client.on("shardDisconnect", (event, id) => {
  console.log("Discord disconnected:", id, event.code);
});

client.on("shardReconnecting", (id) => {
  console.log("Discord reconnecting:", id);
});
console.log("Starting Discord bot login...");

client.login(BOT_TOKEN).catch((error) => {
  console.error("Discord login failed:", error);
  process.exit(1);
});
