---
# Copy this file into _posts/ and name it YYYY-MM-DD-album-title.md (for example 2026-12-20-the-keys.md).
# Put the cover image in assets/images/covers/ and point `cover` at it.
# Optional: put extra pictures in assets/images/stills/album-title/ (01.jpg, 02.jpg, ...); they appear above the review.
# Optional: pictures in assets/images/cover-art/album-title/ (01.jpg, 02.jpg, ...) take turns with the cover, 4 seconds each.
title: "Album Title"
artist: "Artist Name"
year: 2026
released: # only if the artist has two albums in the same year: "2026-09" (keep the quotes) puts the newer one first on the Music page
layout: album
classes: wide
categories: music
cover: /assets/images/covers/album-title.jpg
tags: []
# The album and each song get a tier from S (best) to F. Anything left blank is not shown on the page.
# favorite / least_favorite / overrated / underrated must match a track title below exactly.
tier: # the whole album: S, A, B, C, D or F (once filled in, the album moves from Coming Soon to Reviewed on the Music page)
favorite:
least_favorite:
favorite_feature: # optional: the guest artist I liked most
overrated: # a song title, or "None"
underrated: # a song title, or "None"
plays_date: December 2026
bubbles: # optional: true also shows the bubble picture (bigger = more plays)
bubble_color: # optional, like "#2127b5" (keep the quotes); blank uses the main color of the cover
palette: # optional, like ["#181c3e", "#1f2cc2"]; blank picks the 6 main colors of the cover for the squares beside it
lyric_color: # optional, same idea for the lyric graphs; blank uses the second color of the cover
tracks:
  - title: "Track Title (feat. Someone)"
    plays: # Spotify plays, numbers only (no commas); used for the popularity bars
    tier: # S, A, B, C, D or F
    rank: # optional: 1 for my favorite song, 2 for the next... rank every song to get the Taste Map with the dashed line
    intensity: # optional: sharp sounds (k, p, t) out of all sharp and round sounds (b, l, m, n, w), out of 100
    tone: # optional: the Tone score from LIWC-22, 0 to 100
    comment:
# Optional lyric graphs. Delete any part you don't want, or all of it if there are no lyrics.
# _tools/album_lyrics.py works out every number below, plus intensity and tone, from a text file of the lyrics.
# LIWC-22 gives percents: multiply each by WC and divide by 100 for every song, then add the songs up.
# pronouns = its i, you and we results; they = its shehe and they results added together.
# tense = the FocusPast, FocusPresent and FocusFuture results from LIWC-22.
# arc = the Narrative Arc results from LIWC-22 for the whole album, all songs in one text and in order: five Staging,
# PlotProg and CogTension numbers.
arc:
  scene: [0, 0, 0, 0, 0]
  plot: [0, 0, 0, 0, 0]
  tension: [0, 0, 0, 0, 0]
pronouns: {i: 0, they: 0, you: 0, we: 0}
tense: {past: 0, present: 0, future: 0}
# Optional: colors, and things with a color, from the lyrics. One line per color per song, in rainbow order.
# shade is a color code, or "rainbow". Delete this whole part if there are no lyrics.
colors:
  - {word: "sun", shade: "#ffcf3f", song: "Track Title (feat. Someone)"}
---

Write your review here.
