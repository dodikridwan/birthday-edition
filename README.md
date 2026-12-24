<div align="center">

# Birthday Edition

![Birthday Edition Preview](./assets/preview.jpg)

Say happy birthday to someone special in a special way.

[preview](https://birthday-edition-daisy.rootquarterlys.workers.dev/) &nbsp;·&nbsp; [support](https://trakteer.id/dodikridwan/tip)

</div>

## Scenes

1. **4-Digit PIN**: Works with on-screen keypad, touch, or physical keyboard input.
2. **Pull-Cord Room Lights**: Live local clock, physics-based right-side pull cord, and randomized multi-bulb filament flicker.
3. **Vinyl Player (Track A)**: Animated tonearm drop that starts background audio.
4. **Memory Gallery**: Displays 2 to 5 photos and an optional view-only video clip with analog film grain and typewriter captions.
5. **Birthday Cake & 5 Candles**: Strike a match to light all five candles, pause for a 10-second wish, then blow them out by holding the button or using your microphone. Transitions into Track B once extinguished.
6. **Celebration Moment**: Birthday greeting with the cake and the exact timestamp the wish was made.
7. **Handwritten Letter Stack**: Up to 8 customizable torn-paper sheets, plus a full-letter reader and PNG export.
8. **Closing Keepsake**: Single glowing candle over a fading photo backdrop, with options to save the letter, relight the candles, or replay from the start.

## Project Structure

```text
birthday-edition/
├── index.html
├── styles.css
├── config.js
├── audio.js
├── app.js
├── assets/
│   ├── nama.js          # Recipient name, nickname, birth date, and sender
│   ├── halaman2.js      # Scene 2 dark & lit room copy
│   ├── pin/
│   │   └── pin.js       # 4-digit PIN (default: 1234)
│   ├── surat/
│   │   └── surat.js     # Scene 7 letter pages (up to 8 sheets)
│   ├── img/             # img1.jpg - img5.jpg
│   ├── video/           # vid1.mp4 (optional)
│   ├── music/           # song1.mp3 & song2.mp3 (optional)
│   └── preview.jpg      # README banner image
├── LICENSE
└── README.md
```

## How to Customize the `.js` Files

Open any config file in a plain text editor (VS Code, Notepad, or GitHub's web editor). Only change the values inside the quotes `"..."` and keep the property names and trailing commas intact.

### 1. Recipient & Sender (`assets/nama.js`)

```js
window.TARGET_PROFILE = {
  name: "Daisy",              // Displayed on the PIN screen, vinyl label, and ending
  fullName: "Daisy Astoria",  // Displayed on the full letter sheet
  nickname: "sayang",         // Used in Scene 6 ("Happy Birthday, sayang!")
  birthDateLabel: "11 November",
  yearLabel: "2026",
  from: "Your Name",          // Signature at the bottom of the letter
};
```

### 2. PIN Code (`assets/pin/pin.js`)

The PIN is stored as a SHA-256 hash (`codeHash`) so the digits are not exposed in plain text when viewing source files. The default hash matches `1234`.

```js
window.PIN_CONFIG = {
  codeHash: "03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4",
  eyebrow: "KHUSUS UNTUKMU",
  prompt: "Masukkan 4 digit kode rahasia",
  hint: "",
  errorMessage: "Kode belum cocok, coba lagi.",
};
```

To generate a SHA-256 hash for your own 4-digit PIN (for example `1111`), run this in PowerShell:

```powershell
$bytes = [System.Text.Encoding]::UTF8.GetBytes("1111")
([System.Security.Cryptography.SHA256]::Create().ComputeHash($bytes) | ForEach-Object { $_.ToString("x2") }) -join ""
```

Paste the resulting 64-character string into `codeHash` in both `assets/pin/pin.js` and `config.js` (`pinHash`). If you prefer a plain PIN instead, remove `codeHash` and set `code: "1111"`.

### 3. Scene 2 Text (`assets/halaman2.js`)

Edit the lines shown before (`dark`) and after (`lit`) the pull cord is tugged. The top `INT. DARK ROOM` clock line updates automatically from the viewer's local time.

```js
window.SCENE2_CONFIG = {
  dark: {
    greeting: "Happy birthday, sweetheart!",
    line1: "kinda dark in here",
    line2: "give that cord a little pull to light the room up.",
  },
  lit: {
    greeting: "Yay, thank you for turning the lights on!",
    line1: "much better now that I can see you.",
    line2: "I made a little something for you.",
    buttonLabel: "Click here, babe",
  },
};
```

### 4. Letter Sheets (`assets/surat/surat.js`)

Supports up to 8 active sheets inside `pages`. Use `\n\n` inside `body` for a new paragraph, leave `note` empty (`""`) if you do not need a P.S. line, or set `enabled: false` to hide a sheet without deleting it.

```js
{
  heading: "Hari ini,",
  body: "First paragraph.\n\nSecond paragraph.",
  note: "p.s. optional side note.",
}
```

### 5. Photos, Video & Music (`config.js`)

- **Photos**: Replace `img1.jpg`–`img4.jpg` (up to `img5.jpg`) inside `assets/img/`, then update each `caption` under `media` in `config.js`.
- **Video (optional)**: Drop `vid1.mp4` into `assets/video/`, then set `enabled: true` on the video entry in `config.js` and edit its `caption`.
- **Music (optional)**: Drop `song1.mp3` (Vinyl through Cake) and `song2.mp3` (after blowing out the candles) into `assets/music/`, then set `audio.trackA.src` and `audio.trackB.src` in `config.js`. Leave them empty (`""`) to use the built-in synthesized piano fallback.

## Deployment

Because everything is plain static files, no build step or bundler configuration is needed.

### GitHub Pages

1. Push the repository to GitHub.
2. Open **Settings** > **Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Choose `main` and `/ (root)`, then click **Save**.
5. Your site will be live at `https://<username>.github.io/<repo-name>/` in about a minute.

### Vercel

1. Sign in to [Vercel](https://vercel.com) and click **Add New...** > **Project**.
2. Import your GitHub repository.
3. Keep **Framework Preset** on **Other** and leave **Build Command** and **Output Directory** empty.
4. Click **Deploy**.

### Cloudflare Workers

1. Sign in to the [Cloudflare Dashboard](https://dash.cloudflare.com) and open **Workers & Pages**.
2. Click **Create** > **Import a repository**, then select your GitHub repo.
3. Leave **Build command** empty, turn off **Enable Preview builds** (or set Preview command to `npx wrangler versions upload --name birthday-edition --assets=. --compatibility-date=2026-01-01`), and set **Deploy command** to:

```bash
npx wrangler deploy --name birthday-edition --assets=. --compatibility-date=2026-01-01
```

4. Click **Save and Deploy**.

To deploy straight from your terminal instead, run:

```bash
npx wrangler deploy --assets=. --name birthday-edition --compatibility-date=2026-01-01
```

## Built With

- **HTML5, CSS3 & Vanilla JavaScript**: Zero dependencies, no bundler required
- **Web Audio API**: Custom MP3 playback, synthesized piano/celesta fallback, sound effects, and microphone blow detection
- **HTML5 Canvas 2D**: Confetti, matchbox sparks, and high-resolution PNG letter export
- **Inline SVG**: Fairy lights, pendulum pull-cord animation, vinyl player, and 5-candle cake
- **[Caveat](https://fonts.google.com/specimen/Caveat)** & **[IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono)**: Google Fonts for handwritten letter pages and typewriter copy

## Contributing

Bug fixes, small polish PRs, and layout improvements are welcome. Keep the project dependency-free and static-host friendly.

1. Fork the repository
2. Create a branch (`git checkout -b fix/your-change`)
3. Commit your changes (`git commit -m 'Describe your change'`)
4. Push to your branch (`git push origin fix/your-change`)
5. Open a Pull Request

## Support

If this project came in handy, feel free to star the repo or leave a tip on Trakteer:

[![Support me on Trakteer](https://img.shields.io/badge/Trakteer-Support%20me-be1e2d?style=for-the-badge&logoColor=white)](https://trakteer.id/dodikridwan/tip)

## License

Distributed under the [MIT License](./LICENSE).

---

> Find me on [Telegram](https://t.me/dodikridwan) · [Instagram](https://instagram.com/dodikridwan)
