# 🛳️ Jay's Southern Caribbean Holiday Voyage

Live trip tracker for the team: Valiant Lady, San Juan round-trip, Dec 19–26, 2026.
St. Kitts → Martinique → sea day → Aruba → Curaçao → Christmas at sea → San Juan.

---

## Part 1: One-time setup (do this today, on your computer, ~5 min)

1. On github.com, click **New repository**. Name it something like `caribbean-voyage-2026`, set it to **Public**, and click **Create**.
2. On the new empty repo page, click **uploading an existing file**.
3. Unzip the download. Open the `caribbean-voyage-2026` folder, select **everything inside it** (`index.html`, `journal.js`, `README.md`, and the `assets` and `photos` folders) and drag it all onto the GitHub upload page. Click **Commit changes**.
4. Go to **Settings → Pages**. Under *Build and deployment*, set Source to **Deploy from a branch**, Branch to **main** and folder to **/ (root)**. Click **Save**.
5. Wait 1–2 minutes. Your link is `https://jdisimoni.github.io/caribbean-voyage-2026/`. Share it with the team.

**Preview tricks:** add `?demo` to the end of the link to see the site filled with sample content. Add `?now=2026-12-23T14:00-04:00` to see where the ship will be at any moment.

---

## Part 2: Daily update from your iPhone (~2 minutes, very little data)

### 📸 Add photos (they appear on the site automatically)
1. In Safari, open your repo on github.com and tap into `photos` → `day3` (use today's day number).
2. Tap **Add file → Upload files → Choose your files → Photo Library**.
3. **Save Wi-Fi:** before tapping *Add*, look at the top of the photo picker. If it shows a size option, choose **Medium** or **Small**. 3–6 photos a day is plenty.
4. Tap **Commit changes**.

Photos must be JPG or PNG. If they upload as `.HEIC`, go to iPhone **Settings → Camera → Formats → Most Compatible**.

| Day | Folder | Date | Where |
|---|---|---|---|
| 1 | `photos/day1` | Sat Dec 19 | San Juan (board, sail away 8 PM) |
| 2 | `photos/day2` | Sun Dec 20 | Basseterre, St. Kitts |
| 3 | `photos/day3` | Mon Dec 21 | Fort-de-France, Martinique |
| 4 | `photos/day4` | Tue Dec 22 | At sea |
| 5 | `photos/day5` | Wed Dec 23 | Oranjestad, Aruba |
| 6 | `photos/day6` | Thu Dec 24 | Willemstad, Curaçao (Christmas Eve) |
| 7 | `photos/day7` | Fri Dec 25 | Christmas at sea |
| 8 | `photos/day8` | Sat Dec 26 | Back in San Juan |

### ✏️ Write the day's story
1. Open `journal.js` in the repo and tap the **pencil** (edit) icon.
2. Scroll to that day's block and type between the backticks:
   ```js
   3: {
     title: `Bonjour, Martinique`,
     story: `Croissants for breakfast and a rum tasting.

   A blank line starts a new paragraph. **Double stars** make bold.`,
     favorite: `The view from Fort Saint-Louis`,
     rating: 5,
     photos: [],
   },
   ```
3. Tap **Commit changes**. The site updates in about a minute.

**The only rule:** don't type a backtick ( \` ) inside your text. Apostrophes, emojis and line breaks are all fine.

### 💬 Quick status update (lowest data option)
At the top of `journal.js`, change `status` and `statusUpdated`. That one-liner shows in the big banner at the top of the site.

### Optional: captions
Photos show up without being listed. To add captions or set the order, list them for that day:
```js
photos: ["IMG_4821.jpeg | Sunset from the terrace", "IMG_4830.jpeg"],
```
Use the file name exactly as GitHub shows it (capital letters matter).

---

## What's in the box

| File | What it is | Edit during the trip? |
|---|---|---|
| `journal.js` | Your stories, status, captions | ✅ Yes, daily |
| `photos/dayN/` | Your photos, one folder per day | ✅ Yes, upload here |
| `assets/itinerary.js` | Ports, times, fun facts, bingo squares, title | Rarely |
| `assets/app.js`, `assets/style.css`, `index.html` | The site itself | No |

**Features:** live countdown to sail-away, live ship tracker on the map (moves on the published port schedule), daily log with "sailed / today / upcoming" status, photo wall with day filters and a swipeable full-screen viewer, team spot-it bingo, and a holiday snow button (it snows on its own on Christmas Eve and Christmas Day).

**Heads-up:** the ship position is estimated from the published port times, not GPS. Port times are local (UTC-4). St. Kitts times weren't published, so the tracker assumes about 8 AM–4 PM; update `arriveAt` / `departAt` for Day 2 in `assets/itinerary.js` once you know.
