// Name: Advanced Twitch Listener
// ID: advancedTwitchListener

(function (Scratch) {
  "use strict";

  if (!Scratch.extensions.unsandboxed) {
    throw new Error("Must run unsandboxed.");
  }

  const { BlockType, ArgumentType, Cast } = Scratch;

  class AdvancedTwitchListener {
    constructor() {
      this.streamer = null;
      this.ws = null;

      this.latestMessage = "";
      this.latestUsername = "";
      this.latestColor = "";
      this.latestBadges = {};

      this.newMessage = false;
      this.waitResolvers = [];

      this.live = false;
      this.uptime = "Offline";
      this.viewerCount = 0;
      this.title = "";
      this.game = "";

      this.refreshInterval = null;
    }

    getInfo() {
      return {
        id: "advancedTwitchListener",
        name: "Advanced Twitch",
        color1: "#9146FF",
        blocks: [
          {
            opcode: "setStream",
            blockType: BlockType.COMMAND,
            text: "set stream to [STREAMER]",
            arguments: {
              STREAMER: {
                type: ArgumentType.STRING,
                defaultValue: "twitch"
              }
            }
          },
          {
            opcode: "isLive",
            blockType: BlockType.BOOLEAN,
            text: "is streamer live?"
          },
          {
            opcode: "getUptime",
            blockType: BlockType.REPORTER,
            text: "stream uptime"
          },
          {
            opcode: "getViewerCount",
            blockType: BlockType.REPORTER,
            text: "viewer count"
          },
          {
            opcode: "getTitle",
            blockType: BlockType.REPORTER,
            text: "stream title"
          },
          {
            opcode: "getGame",
            blockType: BlockType.REPORTER,
            text: "stream game"
          },
          "---",
          {
            opcode: "getLatestMessage",
            blockType: BlockType.REPORTER,
            text: "latest chat message"
          },
          {
            opcode: "getLatestUsername",
            blockType: BlockType.REPORTER,
            text: "latest message username"
          },
          {
            opcode: "getLatestColor",
            blockType: BlockType.REPORTER,
            text: "latest message color"
          },
          {
            opcode: "isMod",
            blockType: BlockType.BOOLEAN,
            text: "latest user is mod?"
          },
          {
            opcode: "isSub",
            blockType: BlockType.BOOLEAN,
            text: "latest user is subscriber?"
          },
          {
            opcode: "isVIP",
            blockType: BlockType.BOOLEAN,
            text: "latest user is vip?"
          },
          {
            opcode: "isBroadcaster",
            blockType: BlockType.BOOLEAN,
            text: "latest user is broadcaster?"
          },
          {
            opcode: "whenNewMessage",
            blockType: BlockType.HAT,
            text: "when new chat message received"
          },
          {
            opcode: "waitForMessage",
            blockType: BlockType.COMMAND,
            text: "wait for new chat message"
          }
        ]
      };
    }

    async fetchStreamData() {
      if (!this.streamer) return;

      try {
        const uptimeRes = await fetch(
          "https://decapi.me/twitch/uptime/" + this.streamer
        );
        const uptimeText = await uptimeRes.text();

        if (
          uptimeText.toLowerCase().includes("offline") ||
          uptimeText.toLowerCase().includes("does not exist")
        ) {
          this.live = false;
          this.uptime = "Offline";
          this.viewerCount = 0;
          this.title = "";
          this.game = "";
          return;
        }

        this.live = true;
        this.uptime = uptimeText;

        const viewers = await fetch(
          "https://decapi.me/twitch/viewercount/" + this.streamer
        );
        this.viewerCount = await viewers.text();

        const title = await fetch(
          "https://decapi.me/twitch/title/" + this.streamer
        );
        this.title = await title.text();

        const game = await fetch(
          "https://decapi.me/twitch/game/" + this.streamer
        );
        this.game = await game.text();
      } catch (e) {
        this.live = false;
      }
    }

    connectChat() {
      if (this.ws) this.ws.close();

      this.ws = new WebSocket("wss://irc-ws.chat.twitch.tv:443");

      this.ws.onopen = () => {
        this.ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands twitch.tv/membership");
        this.ws.send("PASS SCHMOOPIIE");
        this.ws.send("NICK justinfan" + Math.floor(Math.random() * 100000));
        this.ws.send("JOIN #" + this.streamer.toLowerCase());
      };

      this.ws.onmessage = (event) => {
        const raw = event.data;

        if (raw.startsWith("PING")) {
          this.ws.send("PONG :tmi.twitch.tv");
          return;
        }

        const messages = raw.split("\r\n");

        for (const msg of messages) {
          if (!msg.includes("PRIVMSG")) continue;

          const textMatch = msg.match(/PRIVMSG #[^ ]+ :(.+)/);
          if (!textMatch) continue;

          this.latestMessage = textMatch[1];

          const userMatch = msg.match(/display-name=([^;]+)/);
          this.latestUsername = userMatch ? userMatch[1] : "unknown";

          const colorMatch = msg.match(/color=([^;]*)/);
          this.latestColor = colorMatch ? colorMatch[1] : "#FFFFFF";

          const badgeMatch = msg.match(/badges=([^;]*)/);
          this.latestBadges = {};
          if (badgeMatch && badgeMatch[1]) {
            const badges = badgeMatch[1].split(",");
            badges.forEach(b => {
              const [name] = b.split("/");
              this.latestBadges[name] = true;
            });
          }

          this.newMessage = true;

          this.waitResolvers.forEach(r => r());
          this.waitResolvers = [];

          Scratch.vm.runtime.startHats(
            "advancedTwitchListener_whenNewMessage"
          );
        }
      };
    }

    setStream(args) {
      const name = Cast.toString(args.STREAMER).trim();
      if (!name) return;

      this.streamer = name;

      this.fetchStreamData();
      this.connectChat();

      if (this.refreshInterval)
        clearInterval(this.refreshInterval);

      this.refreshInterval = setInterval(() => {
        this.fetchStreamData();
      }, 60000);
    }

    isLive() {
      return this.live;
    }

    getUptime() {
      if (!this.streamer)
        return "The current stream doesn't exist.";
      return this.uptime;
    }

    getViewerCount() {
      return this.viewerCount;
    }

    getTitle() {
      return this.title;
    }

    getGame() {
      return this.game;
    }

    getLatestMessage() {
      if (!this.streamer)
        return "The current stream doesn't exist.";
      return this.latestMessage;
    }

    getLatestUsername() {
      if (!this.streamer)
        return "The current stream doesn't exist.";
      return this.latestUsername;
    }

    getLatestColor() {
      return this.latestColor;
    }

    isMod() {
      return !!this.latestBadges.moderator;
    }

    isSub() {
      return !!this.latestBadges.subscriber;
    }

    isVIP() {
      return !!this.latestBadges.vip;
    }

    isBroadcaster() {
      return !!this.latestBadges.broadcaster;
    }

    whenNewMessage() {
      if (this.newMessage) {
        this.newMessage = false;
        return true;
      }
      return false;
    }

    waitForMessage() {
      return new Promise(resolve => {
        this.waitResolvers.push(resolve);
      });
    }
  }

  Scratch.extensions.register(new AdvancedTwitchListener());
})(Scratch);
