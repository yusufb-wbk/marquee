"use client";

import { useState } from "react";

import { Message } from "@/components/message";
import { QueuedShow } from "@/components/queued-show";

type QueuedEpisode = {
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  airDate: string | null;
};

type NextCard =
  | { state: "ready"; episode: QueuedEpisode }
  | { state: "caught_up" }
  | { state: "error"; message: string };

/** What a card shows after you mark its episode; kept until the page reloads. */
export type MarkedNext =
  | { state: "ready"; episode: QueuedEpisode }
  | { state: "finished"; ended: boolean; last: QueuedEpisode };

type Override = { next: MarkedNext; sortDate: string };

export type QueueItem = {
  showId: number;
  title: string;
  posterUrl: string | null;
  next: NextCard;
};

export function UpNextQueue({
  csrf,
  hadWatching,
  unavailable = 0,
  today,
  items,
}: {
  csrf: string;
  hadWatching: boolean;
  unavailable?: number;
  today: string;
  items: QueueItem[];
}) {
  // A marked card follows its next episode: it stays in Ready to watch if that one is
  // out, moves to Coming up if not, or says Ended or Caught up until you reload.
  const [overrides, setOverrides] = useState<Record<number, Override>>({});
  const visible = items.map((item) => {
    const override = overrides[item.showId];
    return override ? { ...item, next: override.next, sortDate: override.sortDate } : { ...item, sortDate: null };
  });

  const notice =
    unavailable > 0 ? (
      <Message
        tone="notice"
        title={
          unavailable === 1
            ? "1 show could not be loaded right now"
            : `${unavailable} shows could not be loaded right now`
        }
      >
        TMDB is busy. Reload in a minute to see {unavailable === 1 ? "it" : "them"}.
      </Message>
    ) : null;

  if (visible.length === 0) {
    return (
      notice ?? (
        <p className="text-muted">
          {hadWatching ? "Nothing is dated for the next year." : "Nothing is queued."}
        </p>
      )
    );
  }

  type Shown = (typeof visible)[number];
  const airDateOf = (item: Shown) =>
    item.next.state === "ready" ? (item.next.episode.airDate ?? "") : "";
  // A finished card keeps the place of the episode you just marked.
  const sortDateOf = (item: Shown) => item.sortDate ?? airDateOf(item);
  // Coming up: not aired yet, soonest first. Ready: aired, newest first, so new
  // episodes of current shows sit above old backlog.
  const comingUp = visible
    .filter((item) => airDateOf(item) > today)
    .sort((left, right) => airDateOf(left).localeCompare(airDateOf(right)));
  const ready = visible
    .filter((item) => airDateOf(item) <= today)
    .sort((left, right) => sortDateOf(right).localeCompare(sortDateOf(left)));

  const renderList = (list: Shown[]) => (
    <ul className="grid gap-3 lg:grid-cols-2">
      {list.map((item) => (
        <li key={item.showId}>
          <QueuedShow
            csrf={csrf}
            showId={item.showId}
            title={item.title}
            posterUrl={item.posterUrl}
            next={item.next}
            today={today}
            onMarked={(next, marked) => {
              setOverrides((current) => ({
                ...current,
                [item.showId]: { next, sortDate: marked.airDate ?? "" },
              }));
            }}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="grid gap-8">
      {notice}
      {comingUp.length > 0 ? (
        <section className="grid gap-3">
          <SectionHeading title="Coming up" count={comingUp.length} />
          {renderList(comingUp)}
        </section>
      ) : null}
      {ready.length > 0 ? (
        <section className="grid gap-3">
          <SectionHeading title="Ready to watch" count={ready.length} />
          {renderList(ready)}
        </section>
      ) : null}
    </div>
  );
}

function SectionHeading({ title, count }: { title: string; count: number }) {
  return (
    <h2 className="flex items-baseline gap-2 font-display text-2xl">
      {title}
      <span className="font-sans text-sm tabular-nums text-muted">{count}</span>
    </h2>
  );
}
