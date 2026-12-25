#!/usr/bin/env python3
"""Turn an album's lyrics into the numbers for the lyric graphs on an album page.

    python3 _tools/album_lyrics.py /path/to/lyrics.txt

The lyrics file is plain text with every song in album order, each one starting with a line like
"# Song Title". LIWC-22 must be installed and open. Prints intensity and tone for each song, then
arc, pronouns and tense, ready to copy into the post. Lyrics are never saved: keep the lyrics file
outside this repository, because the repository is public.
"""
import csv
import os
import re
import subprocess
import sys
import tempfile

LIWC = "/Applications/LIWC-22.app/Contents/MacOS/LIWC-22-cli"
FILLER = re.compile(r"^(o+h*|a+h*|m+|la|wo+a*h*|wow|uh|yeah|ho)$")
SPELLINGS = [("tch", "C"), ("ch", "C"), ("sh", "C"), ("th", "C"), ("ph", "f"), ("igh", "i"), ("ough", "o"),
             ("augh", "o"), ("gh", ""), ("dge", "J"), ("ck", "k"), ("qu", "kw"), ("x", "ks")]


def sounds(word):
    """(sharp, round) sounds in a word, estimated from English spelling: k, p, t against b, l, m, n, w."""
    w = word.split("'")[0] if word.endswith(("'s", "'ll", "'re", "'ve", "'d", "'m")) else word.replace("'", "")
    for spelling, sound in SPELLINGS:
        w = w.replace(spelling, sound)
    w = re.sub(r"^kn", "n", w)
    w = re.sub(r"^wr", "r", w)
    w = re.sub(r"mb$", "m", w)
    w = re.sub(r"ng$", "N", w)
    w = re.sub(r"(ou|a)l([dkf])", r"\1\2", w)
    w = re.sub(r"c(?=[eiy])", "s", w).replace("c", "k")
    if w not in ("get", "gets", "getting", "give", "girl", "girls", "gives"):
        w = re.sub(r"g(?=[eiy])", "J", w)
    w = re.sub(r"(.)\1", r"\1", w)
    w = re.sub(r"w$", "", w)
    return sum(x in "ptk" for x in w), sum(x in "blmnwN" for x in w)


def intensity(text):
    words = [w for w in re.findall(r"[^\W\d_]+(?:'[^\W\d_]+)*", text.lower()) if not FILLER.match(w)]
    pairs = [sounds(w) for w in words]
    sharp, soft = sum(p[0] for p in pairs), sum(p[1] for p in pairs)
    return round(100 * sharp / (sharp + soft)) if sharp + soft else 0


def liwc(folder, mode, rows, *columns):
    source, result = os.path.join(folder, mode + "_in.csv"), os.path.join(folder, mode + "_out.csv")
    with open(source, "w", encoding="utf-8", newline="") as f:
        csv.writer(f).writerows([["song", "text"]] + rows)
    run = subprocess.run([LIWC, "--mode", mode, "-i", source, *columns, "-o", result],
                         capture_output=True, text=True)
    if not os.path.exists(result):
        sys.exit("LIWC-22 gave no results. Is the app open?\n" + (run.stdout + run.stderr)[-600:])
    with open(result, encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    raw = open(sys.argv[1], encoding="utf-8").read().replace("\u2028", "\n").replace("’", "'")
    parts = re.split(r"(?m)^\s*#\s*(.*)$", raw)[1:]
    songs = [[title.strip(), " ".join(body.split("\n"))] for title, body in zip(parts[::2], parts[1::2])]
    if not songs:
        sys.exit('No songs found. Start each song with a line like "# Song Title".')
    with tempfile.TemporaryDirectory() as folder:
        scores = {r["Row ID"]: r for r in liwc(folder, "wc", songs, "--row-id-indices", "1", "--column-indices", "2")}
        album = liwc(folder, "arc", [["ALBUM", " ".join(s[1] for s in songs)]],
                     "-idind", "1", "-ci", "2", "-segs", "5")[0]

    def total(*names):
        return round(sum(float(r[n]) * float(r["WC"]) / 100 for r in scores.values() for n in names))

    def parts_of(name):
        return [round(float(album[f"{name}_{i}"])) for i in range(1, 6)]

    for title, text in songs:
        print(f"{title}\n    intensity: {intensity(text)}\n    tone: {round(float(scores[title]['Tone']))}")
    print(f"arc:\n  scene: {parts_of('Staging')}\n  plot: {parts_of('PlotProg')}\n  tension: {parts_of('CogTension')}")
    print(f"pronouns: {{i: {total('i')}, they: {total('shehe', 'they')}, you: {total('you')}, we: {total('we')}}}")
    print(f"tense: {{past: {total('focuspast')}, present: {total('focuspresent')}, future: {total('focusfuture')}}}")


if __name__ == "__main__":
    main()
