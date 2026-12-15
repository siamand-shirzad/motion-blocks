// Huddle: a live audio room that lives in a pill. Collapsed, it shows who is
// talking and a Join button; press Join and the pill opens, as one object,
// into the room: everyone's avatar, a ring that pulses around whoever is
// speaking, and mic, camera, screen-share and leave controls. Leave folds it
// back. Toggles are real <button>s with aria-pressed and the speaker is
// announced politely. Layout follows the writing direction.

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Headphones, Mic, MicOff, PhoneOff, ScreenShare, Video, VideoOff } from "lucide-react";

import { cn } from "@/lib/cn";

export type HuddlePerson = { name: string; tone: string };

export type HuddleProps = {
  room?: string;
  people?: HuddlePerson[];
  /** Seconds before the next person speaks. */
  turn?: number;
  /** Corner radius of the open room in px. */
  corner?: number;
  /** How lively it opens, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const DEFAULT_PEOPLE: HuddlePerson[] = [
  { name: "Priya Shah", tone: "var(--chart-4)" },
  { name: "Tomás Ruiz", tone: "var(--chart-2)" },
  { name: "Lena Brooks", tone: "var(--chart-3)" },
];

const initials = (n: string) =>
  n
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);

function Avatar({ person, size, speaking, muted }: { person: HuddlePerson; size: number; speaking?: boolean; muted?: boolean }) {
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      {speaking && (
        <motion.span
          aria-hidden
          className="absolute -inset-1 rounded-full border-2 border-success"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: [0.9, 0.4, 0.9], scale: [1, 1.08, 1] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
      <span
        className="flex size-full items-center justify-center rounded-full font-semibold text-primary-foreground ring-2 ring-card"
        style={{ background: person.tone, fontSize: size * 0.36 }}
      >
        {initials(person.name)}
      </span>
      {muted && (
        <span className="absolute -bottom-0.5 -end-0.5 flex size-4 items-center justify-center rounded-full bg-card shadow-card">
          <MicOff className="size-2.5 text-destructive" />
        </span>
      )}
    </span>
  );
}

export function Huddle({ room = "design-crit", people = DEFAULT_PEOPLE, turn = 2.4, corner = 22, bounce = 30, className }: HuddleProps) {
  const [joined, setJoined] = useState(false);
  const [mic, setMic] = useState(true);
  const [video, setVideo] = useState(false);
  const [share, setShare] = useState(false);
  const [speaker, setSpeaker] = useState(0);

  const all: HuddlePerson[] = joined ? [...people, { name: "You", tone: "var(--primary)" }] : people;

  // Pass the conversation around the room; you speak now and then if your mic is on.
  useEffect(() => {
    const id = window.setInterval(() => {
      setSpeaker((s) => {
        const n = joined ? people.length + 1 : people.length;
        let next = (s + 1 + Math.floor(Math.random() * 2)) % n;
        if (joined && next === people.length && !mic) next = 0;
        return next;
      });
    }, turn * 1000);
    return () => window.clearInterval(id);
  }, [turn, joined, mic, people.length]);

  const spring = { type: "spring" as const, stiffness: 340, damping: 32 - bounce * 0.2 };
  const tool = "flex size-10 items-center justify-center rounded-full bg-muted transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
  const speaking = all[speaker % all.length];

  return (
    <motion.div
      layout
      transition={spring}
      style={{ borderRadius: joined ? corner : 999 }}
      className={cn("relative overflow-hidden border bg-card shadow-raised", joined ? "w-72 p-3" : "p-1.5 ps-2", className)}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {!joined ? (
          <motion.div key="pill" layout="position" className="flex items-center gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="flex -space-x-2 rtl:space-x-reverse">
              {people.map((p, i) => (
                <Avatar key={p.name} person={p} size={30} speaking={i === speaker % people.length} />
              ))}
            </div>
            <div className="min-w-0 text-start">
              <div className="text-xs font-semibold">#{room}</div>
              <div className="text-[11px] text-muted-foreground">{people.length} in huddle</div>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setJoined(true)}
              className="flex h-10 items-center gap-1.5 rounded-full bg-success px-4 text-sm font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <Headphones className="size-4" /> Join
            </motion.button>
          </motion.div>
        ) : (
          <motion.div key="room" layout="position" className="flex flex-col gap-3" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.2 }}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">#{room}</span>
              <span className="flex items-center gap-1.5 text-muted-foreground" aria-live="polite">
                <span className="size-1.5 rounded-full bg-success motion-safe:animate-pulse" />
                {speaking.name === "You" ? "You're" : `${speaking.name.split(" ")[0]} is`} speaking
              </span>
            </div>
            <div className="flex justify-around">
              {all.map((p, i) => (
                <motion.div
                  key={p.name}
                  className="flex w-14 flex-col items-center gap-1.5"
                  initial={{ opacity: 0, y: 10, scale: 0.8 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ ...spring, delay: 0.05 + i * 0.05 }}
                >
                  <Avatar person={p} size={44} speaking={i === speaker % all.length} muted={p.name === "You" && !mic} />
                  <span className="w-full truncate text-center text-[11px] text-muted-foreground">{p.name.split(" ")[0]}</span>
                </motion.div>
              ))}
            </div>
            <div className="flex items-center justify-center gap-2">
              <motion.button type="button" whileTap={{ scale: 0.88 }} aria-pressed={!mic} aria-label={mic ? "Mute microphone" : "Unmute microphone"} onClick={() => setMic(!mic)} className={cn(tool, !mic && "text-destructive")}>
                {mic ? <Mic className="size-4" /> : <MicOff className="size-4" />}
              </motion.button>
              <motion.button type="button" whileTap={{ scale: 0.88 }} aria-pressed={video} aria-label={video ? "Turn camera off" : "Turn camera on"} onClick={() => setVideo(!video)} className={cn(tool, video && "bg-primary text-primary-foreground hover:bg-primary")}>
                {video ? <Video className="size-4" /> : <VideoOff className="size-4" />}
              </motion.button>
              <motion.button type="button" whileTap={{ scale: 0.88 }} aria-pressed={share} aria-label="Share screen" onClick={() => setShare(!share)} className={cn(tool, share && "bg-primary text-primary-foreground hover:bg-primary")}>
                <ScreenShare className="size-4" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  setJoined(false);
                  setVideo(false);
                  setShare(false);
                  setMic(true);
                }}
                className="flex h-10 items-center gap-1.5 rounded-full bg-destructive px-4 text-sm font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <PhoneOff className="size-4" /> Leave
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
