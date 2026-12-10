BKR Robot app - install on Android (Galaxy A56)

1) Upload ALL the files in this folder (index.html, manifest.webmanifest, sw.js, icon-192.png, icon-512.png) to an HTTPS host (GitHub Pages recommended).
2) Open the link in Chrome on the phone.
3) Chrome menu (three dots) -> "Add to Home screen" -> Install.
4) BKR appears as an app icon and opens full screen.

---------------------------------------------------------------
v3 (2026-12-10) - what is new. Everything old still works the same.
Upload these files to the SAME GitHub repo (replace index.html and sw.js).

- 100 face expressions (the 9 old ones look exactly the same). See them all in Test panel.
- Personality & memory (Settings): your name, personality, remembers chats on this phone,
  answers questions it was asked before even with no internet.
- Idle life: shows moods on his own when nobody talks (can be turned off).
- Talks on his own now and then (off by default).
- "Hey BKR" without pressing the mic: Settings > Voice > "Always listening for the wake word".
- Games: say "let's play" / "يلا نلعب" (guess the number, rock paper scissors, riddles).
- Songs: Settings > Songs > Add songs from the phone. Say "play ..." / "dance to ..." / "stop music".
- Alarms: "remind me in 10 minutes", "wake me up at 7:30", "فكرني بعد 5 دقايق".
  They ring only while the app is open.
- Follow me (off by default): the robot turns toward your face. Test with STOP ready.
- AI provider "On-device AI": only works if Chrome on the phone supports it.

---------------------------------------------------------------
v4 phase 1 (2026-12-10)
Upload: index.html, vision.js (NEW file), sw.js, README.txt.

- End game: say "End game" (or stop / exit / خلاص / انهي اللعبة), or tap the red "✕ End game" button at the top.
- Hi Bakkar: understands "Hi Bakkar", "Hi Bakr", "Hey Baker", "يا بكر"... Turn on:
  Settings > Voice > "Always listening for the wake word".
- Tracking rebuilt with a new face tracker (vision.js, runs on the phone):
  the eyes and the white shine inside them follow you; when the robot body is connected,
  the body turns toward you (Settings > "Turn the robot toward my face", on by default).
  The first start needs internet to download the tracker, after that it works offline.

---------------------------------------------------------------
v5 (2026-12-10) - everything from the big list
Upload: index.html, vision.js, plus.js (NEW), sw.js, README.txt  (optional: ahly.png)

Say it (English or Arabic) or use the Test panel:
- 10 modes: "bubble gum", "pen mode", "programmer mode", "press conference", "pharaoh",
  "astronaut", "Al Ahly", "snorkel", "magician", "scientist".
- Favourites: "what's your favorite color / team / food / drink / place / person / animal / movie…"
- Evaluator answers: "are you smarter than ChatGPT?", "why should we choose you?", "do you have feelings?",
  "what if the internet goes off?", "future of robotics in Egypt" (long press-conference answer),
  "interview demo" (a journalist voice asks, BKR answers).
- Camera: "take a photo", "record a video" (say "stop" or tap ■ Stop; he keeps you in the middle),
  "show the gallery". Hand gestures: ✌️ photo, 👍 proud, ✋ stop/hello, 🤟 love, ☝️ idea.
- Friends: "we have a new friend!" (photo → is it good? → type your name). He greets friends he knows.
  "who am I?", "show my friends".
- Explore: "explore" turns 4 times (360°) and tells you what he sees. "what do you see?" = only in front.
  Needs a Gemini/OpenAI key + internet. Calibrate "Time for a 90° turn" in Settings.
- Head & face games: "snake", "flappy bird", "breakout", "staring contest", "copy my face", "dodge", "head games".
  ⇄ / ⇅ buttons flip the direction if it moves the wrong way. "End game" or ✕ ends.
- "desk mode" (big clock), "controller" (drive the body: joystick or tilt the phone, kid mode),
  "follow my hand", "weather".
- Tap the face 4 times fast: blasters. Lift the robot: "Where are you taking me?". Asleep: he dreams.

---------------------------------------------------------------
v6 (2026-12-10) - smoother
Upload: index.html, vision.js, vision-worker.js (NEW), plus.js, sw.js, README.txt
- Face and hand recognition moved to a background worker (vision-worker.js), so the eyes no longer stutter.
- Camera frames are shrunk before recognition; hand gestures check 4 times a second.
- Screen sharpness capped at 1.5x, and lowered automatically if the phone is slow.
