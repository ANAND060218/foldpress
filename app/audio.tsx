"use client";
import { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Phone, PhoneOff, Square } from "lucide-react";
import { backend, checked, voiceNote } from "@/lib/cloud";
import { audioData } from "@/lib/book";
import { err } from "./ui";
let owner: symbol | undefined;
export function claimMic() {
  if (owner) throw Error("Leave the call or stop the other recording first.");
  const mine = Symbol();
  owner = mine;
  return () => {
    if (owner === mine) owner = undefined;
  };
}
export function Recorder({
  label,
  accept,
  notify,
}: {
  label: string;
  accept: (clip: string) => Promise<void> | void;
  notify: (s: string) => void;
}) {
  const [state, status] = useState(""),
    [url, set] = useState(""),
    cleanup = useRef<() => void>(() => {}),
    rec = useRef<MediaRecorder | null>(null);
  useEffect(() => () => cleanup.current(), []);
  async function start() {
    let release = () => {},
      live = true,
      media: MediaStream | undefined,
      timeout: ReturnType<typeof setTimeout>;
    const close = () => {
      clearTimeout(timeout);
      media?.getTracks().forEach((t) => t.stop());
      release();
    };
    cleanup.current = () => {
      live = false;
      close();
    };
    try {
      release = claimMic();
      status("Waiting for mic");
      media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!live) {
        close();
        return;
      }
      const r = new MediaRecorder(media, { audioBitsPerSecond: 32000 });
      rec.current = r;
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onerror = () => {
        close();
        if (live) {
          status("");
          notify("Recording stopped unexpectedly.");
        }
      };
      r.onstop = () => {
        close();
        if (!live) return;
        status("");
        const reader = new FileReader();
        reader.onload = () => {
          if (!live) return;
          const v = audioData.safeParse(reader.result);
          if (v.success) set(v.data);
          else notify("Record a shorter clip (limit 160 KB).");
        };
        reader.readAsDataURL(new Blob(chunks, { type: r.mimeType }));
      };
      r.start();
      status("Recording");
      timeout = setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 20000);
    } catch (e) {
      close();
      if (live) {
        status("");
        notify(err(e));
      }
    }
  }
  return (
    <div className="voiceRec">
      {url ? (
        <>
          <audio controls src={url} />
          <div className="row">
            <button
              disabled={!!state}
              onClick={async () => {
                try {
                  status("Saving");
                  await accept(url);
                  set("");
                } catch (e) {
                  notify(err(e));
                } finally {
                  status("");
                }
              }}
            >
              Use recording
            </button>
            <button onClick={() => set("")}>Discard</button>
          </div>
        </>
      ) : (
        <button
          disabled={state === "Waiting for mic"}
          onClick={() =>
            state === "Recording" ? rec.current?.stop() : start()
          }
        >
          {state === "Recording" ? <Square /> : <Mic />}
          {state === "Recording" ? "Stop recording" : state || label}
        </button>
      )}
    </div>
  );
}
export function AudioNote({
  id,
  notify,
}: {
  id: string;
  notify: (s: string) => void;
}) {
  const [src, set] = useState("");
  return src ? (
    <audio controls src={src} />
  ) : (
    <button
      onClick={async () => {
        try {
          set(audioData.parse(await voiceNote(id)));
        } catch {
          notify("Audio unavailable.");
        }
      }}
    >
      Load voice note
    </button>
  );
}
type Peer = { id: string; byline: string; heartbeat: string };
export function Call({
  room,
  name,
  notify,
}: {
  room: string;
  name: string;
  notify: (s: string) => void;
}) {
  const [live, update] = useState(""),
    [muted, mute] = useState(true),
    [roster, setRoster] = useState<
      { id: string; byline: string; self: boolean; state: "connected" | "connecting" }[]
    >([]),
    [lobby, setLobby] = useState<Peer[]>([]),
    stop = useRef<() => void>(() => {}),
    stream = useRef<MediaStream | null>(null);
  useEffect(() => {
    if (!backend || live) return;
    let alive = true;
    const loadLobby = async () => {
      try {
        const rows = (await checked(
          backend!
            .from("peers")
            .select("id,byline,heartbeat")
            .eq("room", room)
            .gt("heartbeat", new Date(Date.now() - 25000).toISOString())
            .limit(8),
        )) as Peer[];
        if (alive) setLobby(rows);
      } catch {}
    };
    void loadLobby();
    const t = setInterval(loadLobby, 6000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [room, live]);
  useEffect(() => () => stop.current(), []);
  async function join() {
    const c = backend!,
      id = crypto.randomUUID();
    let closed = false,
      unlock = () => {},
      timer: ReturnType<typeof setInterval>,
      working = false,
      round = 0;
    const links = new Map<
      string,
      { pc: RTCPeerConnection; audio: HTMLAudioElement }
    >();
    function drop(key: string) {
      const link = links.get(key);
      link?.pc.close();
      if (link) {
        link.audio.pause();
        link.audio.srcObject = null;
      }
      links.delete(key);
    }
    function end() {
      if (closed) return;
      closed = true;
      clearInterval(timer);
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      unlock();
      for (const key of links.keys()) drop(key);
      void checked(c.from("peers").delete().eq("id", id)).catch(() => {});
      update("");
      setRoster([]);
      mute(true);
    }
    stop.current = end;
    function connect(peer: string) {
      const pc = new RTCPeerConnection({
          iceServers: [
            { urls: "stun:stun.l.google.com:19302" },
            { urls: "stun:stun1.l.google.com:19302" },
          ],
        }),
        audio = new Audio();
      links.set(peer, { pc, audio });
      pc.ontrack = (e) => {
        audio.srcObject = e.streams[0];
        audio.play().catch(() => notify("Allow audio playback and rejoin."));
      };
      stream
        .current!.getTracks()
        .forEach((track) => pc.addTrack(track, stream.current!));
      return pc;
    }
    async function send(pc: RTCPeerConnection, target: string) {
      await pc.setLocalDescription();
      if (pc.iceGatheringState !== "complete")
        await new Promise<void>((resolve) => {
          pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === "complete") resolve();
          };
          setTimeout(resolve, 2500);
        });
      if (!closed)
        await checked(
          c.from("peer_offers").insert({
            sender: id,
            recipient: target,
            offer: JSON.stringify(pc.localDescription),
          }),
        );
    }
    async function poll() {
      if (working || closed) return;
      working = true;
      try {
        if (round++ % 3 === 0)
          await checked(
            c
              .from("peers")
              .update({ heartbeat: new Date().toISOString() })
              .eq("id", id)
              .select("id")
              .single(),
          );
        const all = (await checked(
          c
            .from("peers")
            .select("id,byline,heartbeat")
            .eq("room", room)
            .gt("heartbeat", new Date(Date.now() - 25000).toISOString())
            .limit(9),
        )) as Peer[];
        if (closed) return;
        if (!all.some((v) => v.id === id) || all.length > 8)
          throw Error("Room unavailable or full.");
        for (const key of links.keys())
          if (!all.some((p) => p.id === key)) drop(key);
        for (const other of all)
          if (!closed && id < other.id && !links.has(other.id))
            await send(connect(other.id), other.id);
        const offers = (await checked(
          c.from("peer_offers").select("sender,offer").eq("recipient", id),
        )) as { sender: string; offer: string }[];
        for (const entry of offers) {
          if (closed || !all.find((p) => p.id === entry.sender)) continue;
          const pc = links.get(entry.sender)?.pc || connect(entry.sender);
          if (!pc.remoteDescription) {
            const desc = JSON.parse(entry.offer);
            await pc.setRemoteDescription(desc);
            if (desc.type === "offer") await send(pc, entry.sender);
          }
        }
        if (closed) return;
        const connected = all.filter(
          (p) => links.get(p.id)?.pc.connectionState === "connected",
        );
        setRoster(
          all.map((p) => ({
            id: p.id,
            byline: p.byline,
            self: p.id === id,
            state:
              p.id === id || links.get(p.id)?.pc.connectionState === "connected"
                ? "connected"
                : "connecting",
          })),
        );
        update(
          connected.length
            ? all.length + " in call"
            : all.length > 1
              ? "Connecting (" + all.length + " in call)…"
              : "Waiting for others",
        );
      } catch {
        if (!closed) {
          end();
          notify("Call ended. Check your room and network.");
        }
      } finally {
        working = false;
      }
    }
    try {
      unlock = claimMic();
      update("Joining muted…");
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getAudioTracks().forEach((t) => (t.enabled = false));
      if (closed) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      await checked(
        c
          .from("peers")
          .delete()
          .eq("room", room)
          .lt("heartbeat", new Date(Date.now() - 180000).toISOString()),
      );
      await checked(
        c.from("peers").insert({ room, id, byline: name.slice(0, 40) }),
      );
      if (closed) {
        await checked(c.from("peers").delete().eq("id", id));
        return;
      }
      timer = setInterval(poll, 2300);
      void poll();
    } catch (e) {
      end();
      notify(err(e));
    }
  }
  return (
    <div className="callWrap">
      <div className="call row">
        {live ? (
          <>
            <small>{live}</small>
            <button
              disabled={!stream.current}
              onClick={() => {
                stream.current
                  ?.getAudioTracks()
                  .forEach((t) => (t.enabled = muted));
                mute(!muted);
              }}
            >
              {muted ? <MicOff /> : <Mic />}
              {muted ? "Unmute" : "Mute"}
            </button>
            <button onClick={() => stop.current()}>
              <PhoneOff />
              Leave
            </button>
          </>
        ) : (
          <button
            onClick={join}
            title="Peer-to-peer audio call. Joins muted."
          >
            <Phone />
            {lobby.length ? "Join audio (" + lobby.length + " live)" : "Join audio"}
          </button>
        )}
      </div>
      {(live ? roster : lobby.map((p) => ({ id: p.id, byline: p.byline, self: false, state: "connected" as const }))).length > 0 && (
        <div className="callRoster" aria-label="People in audio call">
          {(live
            ? roster
            : lobby.map((p) => ({
                id: p.id,
                byline: p.byline,
                self: false,
                state: "connected" as const,
              }))
          ).map((p) => (
            <span className="callPeer" key={p.id}>
              <span
                className={
                  "callDot " + (p.state === "connected" ? "on" : "wait")
                }
              />
              <b>{(p.byline || "M")[0].toUpperCase()}</b>
              <span>
                {p.byline}
                {p.self ? " (you)" : ""}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
