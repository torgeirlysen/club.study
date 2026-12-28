# Product direction: what people pay attention to

Notes from 28 December 2026. The first section is the maintainer's goal. The
rest are proposals that have not been decided.

## Goal

Show which papers people are discussing, reading and presenting.

- It should surface talks you never thought you would see, and show which
  papers people paid attention to.
- The maintainer of club.study is the first user.
- Sites such as [Hexagon](https://hexagonmath.org), which accepts AI-generated
  papers, are on the rise. When papers are cheap to produce, the time people
  choose to spend on one says more.

## Where things stand

| Signal | Have now | Missing |
| --- | --- | --- |
| Presenting | Talks by a paper's authors, with recordings where found | Talks on someone else's paper |
| Reading | Clubs scheduling papers and people saving them, visible only to those with access | More users, and permission to share |
| Discussing | Discussion inside clubs | Public discussion: blogs, MathOverflow, seminar pages |

On the `author-talks` branch, the Feed opens on "Active now": papers with a known
talk, latest talk first, whatever their publication date. The maintainer chose
this default on 28 December 2026. All new papers are one click away. Each paper
says how many times it was presented, with dates, places and links to the source. Announced talks are listed but not
counted.
Only talks count as activity so far, not reading or discussion.

## Proposals

One-line description: "See which papers people are reading, discussing and
presenting."

### Show what happened, not a score

Say "Presented 4 times, read by 2 clubs", with a link to each source. Do not
combine the signals into one attention score.

Talks work this way now. Reading and discussion do not yet.

### More kinds of activity in "Active now"

Add what clubs read and discuss, once they can opt in to sharing it.

### "Outside your field"

A row of recorded talks from other subjects. Collecting recordings by source,
such as YouTube channels and institute archives, gives more breadth than
searching author by author.

### Privacy

- Reading is private by default.
- Clubs opt in to sharing.
- Only counts are shown, unless the people involved agree to be named.
- A count appears only above a minimum number, so it cannot reveal one person.

### Never treat a missing talk as a bad sign

Coverage favours well-connected people and institutions with good websites, and
talks come weeks or months after the paper. "No talk found" means only that.

## Suggested order

1. Add more recording sources and "Outside your field".
2. Add talks and reading groups on other people's papers.

## Open decisions

- Should the daily web search for talks by author wait until after these steps?
  It is running now, at up to 1,000 authors a day.
- What is the minimum number before a reading count is shown?
