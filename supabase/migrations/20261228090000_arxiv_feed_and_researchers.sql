-- Recent arXiv papers, talks their authors gave on them, and researcher
-- profiles. The arxiv-talk job fills all three with the service role; the app
-- only reads them.
--
-- arxiv_feed describes a paper with the same columns as public.papers, but is
-- a separate table on purpose: a papers row is visible only to people who can
-- already reach it, because it shows what a private club or person reads.
-- Adding a feed paper to a list or club creates its papers row as usual.
create table public.arxiv_feed (
  -- Unversioned, and without the subject class in old ids: math/0601001.
  arxiv_id text primary key check (
    arxiv_id ~ '^([0-9]{4}\.[0-9]{4,5}|[a-z-]+/[0-9]{7})$'
  ),
  title text not null check (char_length(btrim(title)) between 1 and 500),
  authors jsonb not null check (private.paper_authors_are_valid(authors)),
  abstract text check (char_length(abstract) <= 100000),
  -- For each author, the researchers.id of their profile, or null.
  author_ids jsonb not null check (
    jsonb_typeof(author_ids) = 'array'
    and jsonb_array_length(author_ids) = jsonb_array_length(authors)
  ),
  categories text[] not null,
  -- Year, month and number from the arXiv id, so newest first is a plain sort.
  submission_order bigint not null,
  -- Separate occasions: a course, or one talk listed twice, counts once.
  recorded_count integer not null check (recorded_count >= 0),
  listed_count integer not null check (listed_count >= 0),
  talk_count integer generated always as (recorded_count + listed_count) stored,
  -- Latest talk already given; null when all are only announced.
  latest_talk text,
  -- Lowercase title, authors and speakers with accents removed.
  search_text text not null,
  search tsvector generated always as (
    to_tsvector('simple'::regconfig, search_text)
  ) stored,
  synced_at timestamptz not null default now()
);

create index arxiv_feed_search_idx on public.arxiv_feed using gin (search);
create index arxiv_feed_categories_idx
on public.arxiv_feed using gin (categories);
create index arxiv_feed_newest_idx
on public.arxiv_feed (submission_order desc, arxiv_id);
create index arxiv_feed_latest_talk_idx
on public.arxiv_feed (
  latest_talk desc nulls last, submission_order desc, arxiv_id
)
where talk_count > 0;

create table public.paper_talks (
  id text primary key check (char_length(id) between 1 and 200),
  arxiv_id text not null
    references public.arxiv_feed (arxiv_id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 1000),
  speaker text not null check (char_length(btrim(speaker)) between 1 and 300),
  -- The seminar, conference or institute, when known.
  event text check (char_length(btrim(event)) between 1 and 300),
  -- Some archives give only a year or month, so this is a partial ISO date.
  talk_date text check (talk_date ~ '^[0-9]{4}(-[0-9]{2}(-[0-9]{2})?)?$'),
  talk_url text not null check (
    talk_url ~* '^https?://' and char_length(talk_url) <= 2048
  ),
  recording_url text check (
    recording_url ~* '^https?://' and char_length(recording_url) <= 2048
  ),
  -- 'linked': the organizers named the paper. 'matched': found by the matcher.
  basis text not null check (basis in ('linked', 'matched')),
  synced_at timestamptz not null default now()
);

create index paper_talks_arxiv_id_idx on public.paper_talks (arxiv_id);

-- One row per name with at least one known talk. arXiv metadata has names
-- only, so people who share a name can share a row.
create table public.researchers (
  id text primary key check (
    char_length(id) between 3 and 120 and id ~ '^[^\s/?#]+$'
  ),
  name text not null check (char_length(btrim(name)) between 1 and 300),
  -- Newest first, each with the talks this person gave on it.
  papers jsonb not null check (jsonb_typeof(papers) = 'array'),
  -- Talks that matched no paper.
  other_talks jsonb not null check (jsonb_typeof(other_talks) = 'array'),
  paper_count integer not null check (paper_count >= 0),
  presented_count integer not null check (presented_count >= 0),
  recorded_count integer not null check (recorded_count >= 0),
  synced_at timestamptz not null default now()
);

-- Who has proven that a profile is theirs. Written only by the
-- claim-researcher function, after it has checked the ORCID iD that Supabase
-- Auth verified against arXiv's own list of that person's papers.
create table public.researcher_claims (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  -- No foreign key: a claim must survive the profile being rebuilt.
  -- Not unique: two people who share a name can each claim the shared profile.
  researcher_id text not null,
  orcid text not null unique check (
    orcid ~ '^[0-9]{4}-[0-9]{4}-[0-9]{4}-[0-9]{3}[0-9X]$'
  ),
  -- The papers arXiv lists for this ORCID iD, as arxiv_feed ids.
  arxiv_ids text[] not null check (cardinality(arxiv_ids) > 0),
  verified_at timestamptz not null default now()
);

create index researcher_claims_researcher_idx
on public.researcher_claims (researcher_id);

alter table public.arxiv_feed enable row level security;
alter table public.paper_talks enable row level security;
alter table public.researchers enable row level security;
alter table public.researcher_claims enable row level security;

create policy "arxiv feed select for signed-in users"
on public.arxiv_feed for select to authenticated using (true);

create policy "paper talks select for signed-in users"
on public.paper_talks for select to authenticated using (true);

create policy "researchers select for signed-in users"
on public.researchers for select to authenticated using (true);

create policy "researcher claims select for signed-in users"
on public.researcher_claims for select to authenticated using (true);

create policy "researcher claims delete own"
on public.researcher_claims for delete to authenticated
using (user_id = (select auth.uid()));

revoke all on
  public.arxiv_feed,
  public.paper_talks,
  public.researchers,
  public.researcher_claims
from public, anon, authenticated;
grant select on
  public.arxiv_feed,
  public.paper_talks,
  public.researchers,
  public.researcher_claims
to authenticated;
grant delete on public.researcher_claims to authenticated;
grant select, insert, update, delete on
  public.arxiv_feed,
  public.paper_talks,
  public.researchers,
  public.researcher_claims
to service_role;
