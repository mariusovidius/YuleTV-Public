# Yule TV

Yule TV is a hands-free Christmas pub quiz for a room full of people. Start the show once, guess out loud and let the answers, explanations and next rounds appear automatically.

## Quick start

Use Node.js 24 and npm. Windows with Microsoft Edge is the tested setup for Chromecast video.

    npm ci
    node build-guest.mjs
    npm start

Open [Yule TV on this computer](http://127.0.0.1:1225/). On Windows you can also double-click **Start Yule TV.cmd** after installing dependencies. The built-in Christmas show works without an API key.

## Home network setup

The default is loopback only. For phone controls and Chromecast, set the YULE_LAN_IP environment variable to the server’s private IPv4 address before starting it. For example, in PowerShell, enter the address when prompted.

    $env:YULE_LAN_IP = Read-Host 'Server LAN address'
    npm start

Use a trusted home network. Any device on the same /24 can control the quiz, access songs in the configured folders and request paid topics if a key is present. Keep ports 1225 and 1226 private. For public hosting, deploy only the generated guest-site/dist directory.

## Put the quiz on the TV

Tap **Cast** in Yule TV on any phone or computer connected to the home network. Select a TV, wait for the connection to finish, then tap **Start channel** if the quiz is off. Leave **Display mode** on **Auto · Direct first** for the fastest updates. Open **Cast** again to see which mode is active. To change TVs, choose **Cast → Stop casting** first. If the TV is missing, wake it and tap **Refresh list**. The existing Chrome tab mirroring option remains available from [Chrome’s own menu](https://support.google.com/chrome/answer/3228332?co=GENIE.Platform%3DDesktop).

**Direct display** uses the [DashCast receiver](https://github.com/madmod/dashcast) to open the quiz on the Chromecast. The server sends the receiver a local display address specific to this session and accepts the display connection only from the selected TV. The TV renders the text and artwork itself. Once the quiz loads, short messages from the same server that drives the remote keep it up to date. No video encoding is needed.

**1080p video** starts automatically if the direct page fails to acknowledge its first frame. You can also select this mode before choosing a TV if direct display gives you trouble. The PC renders a dedicated copy of the quiz and sends it as a 1920 × 1080 video at 30 fps. The quiz cards and snow are rendered separately so the snow stays smooth even when a screen capture takes longer. Smooth audio uses a 6.4-second starting buffer. Short delay trades some of that buffer for faster control response. Allow extra time on slower networks.

Keep the server awake. You can close the phone browser once the show is on. Both modes are silent on the TV, with optional effects and music on the controlling device. An idle preview closes after five minutes if the channel is off.

## Play at home or share a quiz

Press **Start channel** for Christmas trivia. The 502-card bank contains 342 trivia questions, 72 **Um, Actually…** statements, 40 riddles, 24 picture clues and 24 **Connections** puzzles. Riddles stay open-ended. The other rounds offer four choices. In **Um, Actually…**, spot the one incorrect detail in gold. In **Connections**, a second and third clue appear as the clock runs down.

Move the mouse or tap the screen to bring back the controls. Use Settings to change the rounds, choose scenery or set a sleep timer. Tour changes the scene every four cards. The defaults give the room 30 seconds to think and 15 seconds to read the answer.

Open **Music** to start the original Fireside Jazz loop or switch on quiz sound effects. While casting, any home remote can change the TV mix. The controls adjust music and effect levels within Yule TV and leave the TV’s own volume alone.

For your saved music, create a folder named `%USERPROFILE%\Music\Yule TV`. Create the three following subfolders and copy your MP3s directly into **Christmas Coffeehouse**, **Christmas Hits** or **Classic Christmas**. Yule TV watches the three folders. Open **Music → Home playlists** and tap a playlist to start it. **Refresh** scans for changes immediately. Playlists shuffle as they loop. The arrows skip tracks and the drop-down selects a song. Tracks and their names are available to devices on your trusted home network, including the selected TV. The files stay on this computer when you stop casting. They are excluded from the public build.

For a temporary queue while casting, choose **Music → Add MP3s** for your own files. The first starts playing and the playlist loops in order. Select a title to switch tracks or choose Fireside Jazz to go back to the built-in loop. The home server holds up to 30 MP3s in memory, up to 24 MB and 20 minutes per track and 100 MB in total. Clear the playlist or end the cast to remove them. The public site never receives these files.

The three YouTube Music links open a separate player. You can also save a playlist ID in this browser. To use YouTube Music while the quiz is running, play it on a separate speaker. Starting the YouTube Music cast on the same Chromecast takes over the screen. Control that playback separately.

The static guest build runs independently in each visitor’s browser. It excludes the home music library, Cast controls and API calls.

| Key | Action |
| --- | --- |
| Space | Play or pause |
| Left / Right | Previous or next |
| A | Reveal or hide the answer |
| F | Full screen |
| M | Toggle effects |

**Pause** freezes playback. **Off** cancels pending research, ends casting and returns to Christmas. Closing the last viewer turns the show off. A connected TV counts as a viewer. Stop the server with Ctrl+C in the launcher window.

## Request a guest round

Open **Topics**, type a subject and press **Generate five questions**. The quiz continues while OpenAI researches the topic. Question four offers another five on the same subject. Ignore it to return to Christmas after the fifth answer. To end a guest round early, choose **Topics → Back to Christmas**.

**API charges** apply to requested topics and accepted extensions. Each click requests one batch with web search, including two spare candidates. The server keeps five questions with different answers and a URL from the search results for each one. Tap the source under the answer to check a detail. The model can make mistakes. The normal Christmas channel does not call OpenAI.

The server uses `OPENAI_API_KEY` when present at startup. Otherwise it reads `%LOCALAPPDATA%\YuleTV\private\API key.txt` on demand. To use the optional fallback file on Windows, create the private folder outside the project and save only the key in the file. This is a plain-text file restricted to the Windows user. Keep it out of this project. The default model is `gpt-5.4-mini`. Set `YULE_OPENAI_MODEL` to select another Responses API model that supports [web search](https://developers.openai.com/api/docs/guides/tools-web-search/) and structured output.

## What runs on this PC

Anyone on the trusted home subnet who can open port 1225 can control the channel and request paid topics. Keep it private. The server binds to the selected address and IPv4 loopback. The local event stream keeps screens in sync. Port 1226 previews the isolated public build, with no controls for the host or access to the key. Run `node build-guest.mjs` after changing the quiz, then publish only the guest-site/dist folder. The local preview changes do not automatically update the hosted site.

The village, aurora and fireside artwork was generated for this site. The 24 Christmas picture puzzles were rendered in advance locally using [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp/releases/tag/master-1288-addada6) and [SD-Turbo](https://huggingface.co/stabilityai/sd-turbo). The optional regeneration script expects the tools and model under `%LOCALAPPDATA%\YuleTV\art`. Live playback needs only the pictures. To replace a picture, stop the show and run `.\make-art.ps1 -Only bauble -Seed 5678` from this folder in PowerShell. Review the resulting image before playing. This overwrites that picture. Use a hard refresh to bypass the browser cache.

The picture clues draw on the [Lauscha Glass Museum’s account of Christmas ornaments](https://glasmuseum-lauscha.de/christbaum.html), [the Library of Congress history of Christmas lighting](https://www.loc.gov/everyday-mysteries/categories/technology/item/who-invented-electric-christmas-lights/), [the Met’s Neapolitan Christmas display](https://www.metmuseum.org/exhibitions/listings/2013/christmas-tree), [the Smithsonian’s stocking legend](https://www.smithsonianmag.com/arts-culture/the-legend-of-the-christmas-stocking-160854441/) and [the Church of England’s account of Stir-up Sunday](https://www.churchofengland.org/news-and-stories/join-great-british-bake-winner-jasmine-mitchell-stir-sunday).

Both casting modes use dns-packet and castv2. Only the video fallback needs Microsoft Edge in headless mode, Playwright and FFmpeg. It uses NVIDIA hardware encoding when available and tries software encoding when the hardware probe fails. Install dependencies with `npm ci` from the YuleTV folder with the ffmpeg-static installation script enabled. The server keeps a short video buffer in memory for the selected TV. Use `npm test` to check the decks and generator safeguards. Font and icon licenses are in `licenses`.

## Selected background reading

The international rounds draw on accounts of [Christmas in Norway](https://www.visitnorway.com/typically-norwegian/christmas/), [Finnish markets](https://www.visitfinland.com/en/articles/finnish-christmas-markets/), [Danish celebrations](https://www.visitdenmark.com/denmark/inspiration/christmas/traditions), [Czech traditions](https://www.visitczechia.com/en-us/news/2020/08/n-christmas-traditions), [Irish customs](https://www.ireland.com/en-us/magazine/culture/christmas-traditions/) and [Kraków’s Nativity scenes](https://ich.unesco.org/en/RL/nativity-scene-szopka-tradition-in-krakow-01362).

For more history, see [the V&A’s first Christmas card](https://www.vam.ac.uk/articles/the-first-christmas-card/), [the first televised royal Christmas broadcast](https://www.royal.uk/christmas-broadcast-1957) and [the Library of Congress on Christmas lighting](https://blogs.loc.gov/inside_adams/2010/12/illuminating-our-holidays/).
