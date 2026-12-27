import { PlayIcon } from "lucide-react";
import { useState } from "react";

import { KatexText } from "@/components/katex-text";
import { Button } from "@/components/ui/button";
import { formatTalkDate, type TalkRow } from "@/features/talks/api";
import { normalizeHttpUrl } from "@/lib/http-url";

const COLLAPSED_COUNT = 3;

export function TalkList({ talks }: { talks: TalkRow[] }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? talks : talks.slice(0, COLLAPSED_COUNT);

  return (
    <>
      <ul className="divide-y rounded-md border">
        {visible.map((talk, index) => {
          const talkUrl = safeUrl(talk.talk_url);
          const recordingUrl = safeUrl(talk.recording_url);

          return (
            <li
              key={`${talk.talk_url} ${talk.talk_date} ${index}`}
              className="flex flex-wrap items-center justify-between gap-3 p-3"
            >
              <div className="min-w-0 flex-1 basis-56">
                {talkUrl ? (
                  <a
                    href={talkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm hover:underline"
                  >
                    <KatexText text={talk.title} />
                  </a>
                ) : (
                  <KatexText text={talk.title} className="text-sm" />
                )}
                <p className="text-sm text-muted-foreground">
                  {talk.speaker} · {formatTalkDate(talk.talk_date)}
                </p>
              </div>
              {recordingUrl ? (
                <WatchButton url={recordingUrl} />
              ) : null}
            </li>
          );
        })}
      </ul>
      {talks.length > COLLAPSED_COUNT ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="mt-2"
          onClick={() => setShowAll((current) => !current)}
        >
          {showAll ? "Show fewer" : `Show all ${talks.length} talks`}
        </Button>
      ) : null}
    </>
  );
}

/** The newest recording among sorted talks, for rows too small for a list. */
export function WatchLatest({ talks }: { talks: TalkRow[] }) {
  const url = talks.map((talk) => safeUrl(talk.recording_url)).find(Boolean);
  return url ? <WatchButton url={url} /> : null;
}

function WatchButton({ url }: { url: string }) {
  return (
    <Button asChild size="sm" variant="outline">
      <a href={url} target="_blank" rel="noreferrer">
        <PlayIcon className="size-4" />
        Watch
      </a>
    </Button>
  );
}

function safeUrl(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    return normalizeHttpUrl(value);
  } catch {
    return null;
  }
}
