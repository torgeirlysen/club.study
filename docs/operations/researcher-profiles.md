# Feed papers, talks and researcher profiles

The Feed's papers and talks, and the profiles behind author names, are
computed by the separate `arxiv-talk` job. It writes `arxiv_feed`,
`paper_talks` and `researchers` with the service role and removes rows its
latest run did not touch. Nothing in the app writes them.

    SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... uv run arxiv-talk push-club

## Claiming a profile

A profile is built from a name, so it needs proof before someone can own it.
`claim-researcher` requires all of:

1. an ORCID iD that Supabase Auth verified for the account,
2. arXiv listing papers for that iD (the author linked it on arXiv),
3. the arXiv name, and at least one of those papers, matching the profile.

Google Scholar has no sign-in or API, and arXiv publishes no author email
addresses, so neither can be used as proof.

### Setup

1. Register a public API client at <https://orcid.org/developer-tools> with the
   redirect URI `https://<project>.supabase.co/auth/v1/callback`.
2. In Supabase, add a custom OIDC provider named `custom:orcid` with issuer
   `https://orcid.org`, the client ID and the secret. Allow sign-in without an
   email, because ORCID does not return one.
3. Turn on manual identity linking in Supabase Auth.
4. Deploy with `supabase functions deploy claim-researcher --no-verify-jwt`.
5. Set `VITE_ORCID_PROVIDER=custom:orcid` in the web app. While it is empty the
   claim controls stay hidden.
