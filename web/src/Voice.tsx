import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  MessageCircle,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
} from "lucide-react";
import { type Answer, type Draft, post } from "./api";

const LiveKitVisualizer = lazy(() => import("./LiveKitVisualizer"));

// The user can talk for up to 90 seconds in one go; then the mic turns off.
const TALK_LIMIT_MS = 90_000;
// Short pauses for breath still count as one continuous stretch of talking.
const PAUSE_GRACE_MS = 2_000;

function RestingBars() {
  return (
    <div className="agent-bars resting-bars" aria-hidden="true">
      {[20, 46, 100, 72, 36].map((height, index) => (
        <span key={index} style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}

type Props = {
  compact: boolean;
  onChat: () => void;
  onRequest: (draft: Draft) => void;
  onVoice: () => void;
  onAnswer: (question: string, answer: Answer) => void;
  onError: (error: string) => void;
};

export function Voice({
  onAnswer,
  onError,
  compact,
  onChat,
  onRequest,
  onVoice,
}: Props) {
  const [state, setState] = useState<
    | "off"
    | "connecting"
    | "listening"
    | "thinking"
    | "speaking"
    | "reconnecting"
  >("off");
  const [activeRoom, setActiveRoom] = useState<
    import("livekit-client").Room | null
  >(null);
  const [lastAnswer, setLastAnswer] = useState<Answer | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("default");
  const [mediaReady, setMediaReady] = useState(false);
  const [deviceBusy, setDeviceBusy] = useState(false);
  const starting = useRef(false);
  const muteBusy = useRef(false);
  const [muted, setMuted] = useState(false);
  const [notice, setNotice] = useState("");
  const talkTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pauseTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const endedForSilence = useRef(false);
  // After the 90-second cut-off: "waiting" for Pooja to reply, then "answering".
  const cutOff = useRef<"none" | "waiting" | "answering">("none");
  const resumeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const room = useRef<import("livekit-client").Room | null>(null);
  const audios = useRef<HTMLMediaElement[]>([]);
  const attempt = useRef(0);
  const agentTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const answerCallback = useRef(onAnswer);
  answerCallback.current = onAnswer;

  function clearTalkTimers() {
    clearTimeout(talkTimer.current);
    clearTimeout(pauseTimer.current);
    talkTimer.current = undefined;
  }

  function resetCutOff() {
    cutOff.current = "none";
    clearTimeout(resumeTimer.current);
  }

  function stop() {
    attempt.current += 1;
    clearTimeout(agentTimer.current);
    clearTalkTimers();
    resetCutOff();
    const previousRoom = room.current;
    room.current = null;
    setActiveRoom(null);
    starting.current = false;
    muteBusy.current = false;
    setDeviceBusy(false);
    setMediaReady(false);
    setDevices([]);
    setDeviceId("default");
    void previousRoom?.disconnect();
    audios.current.forEach((element) => element.remove());
    audios.current = [];
    setState("off");
    setMuted(false);
  }

  // End Call: drop everything from this call so the next one starts clean.
  function endCall() {
    stop();
    setLastAnswer(null);
    setNotice("");
    endedForSilence.current = false;
  }

  useEffect(
    () => () => {
      attempt.current += 1;
      clearTimeout(agentTimer.current);
      clearTalkTimers();
      void room.current?.disconnect();
      audios.current.forEach((element) => element.remove());
    },
    [],
  );

  async function start() {
    if (starting.current || room.current) return;
    starting.current = true;
    setLastAnswer(null);
    setNotice("");
    endedForSilence.current = false;
    setState("connecting");
    const currentAttempt = ++attempt.current;
    try {
      const credentials = await post<{ url: string; token: string }>(
        "/voice/token",
      );
      const { Room, RoomEvent, Track, ParticipantKind, ParticipantEvent } =
        await import("livekit-client");
      if (attempt.current !== currentAttempt) return;
      const connection = new Room({
        adaptiveStream: true,
        dynacast: true,
        // Clean up the mic in the browser too; voiceIsolation is used where supported.
        audioCaptureDefaults: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          voiceIsolation: true,
        },
      });
      room.current = connection;
      let microphoneReady = false;
      let transportReady = false;
      const isCurrent = () =>
        attempt.current === currentAttempt && room.current === connection;
      const agentReady = () => {
        if (!isCurrent() || !microphoneReady || !transportReady) return;
        const agent = [...connection.remoteParticipants.values()].find(
          (participant) => participant.kind === ParticipantKind.AGENT,
        );
        const agentState = agent?.attributes["lk.agent.state"];
        if (
          agentState === "thinking" ||
          agentState === "speaking" ||
          agentState === "listening"
        ) {
          clearTimeout(agentTimer.current);
          setState(agentState);
          if (cutOff.current === "waiting" && agentState !== "listening")
            cutOff.current = "answering";
          else if (cutOff.current === "answering" && agentState === "listening")
            resumeMic();
        }
      };
      // Turn the mic back on after a cut-off, ready for the next question.
      const resumeMic = () => {
        resetCutOff();
        void connection.localParticipant
          .setMicrophoneEnabled(true)
          .then(() => {
            if (!isCurrent()) return;
            setMuted(false);
            setNotice("");
          })
          .catch(() => {
            if (isCurrent())
              setNotice(
                "Tap the mic when you’re ready to ask your next question.",
              );
          });
      };
      connection.on(RoomEvent.ParticipantConnected, (participant) => {
        if (participant.kind === ParticipantKind.AGENT) agentReady();
      });
      connection.on(RoomEvent.TrackSubscribed, (track) => {
        if (!isCurrent()) return;
        if (track.kind === Track.Kind.Audio) {
          const audio = track.attach();
          audios.current.push(audio);
          document.body.appendChild(audio);
          void audio
            .play()
            .catch(() =>
              onError(
                "Audio playback was blocked. End the call and try again.",
              ),
            );
        }
      });
      connection.on(RoomEvent.TrackUnsubscribed, (track) =>
        track.detach().forEach((node) => node.remove()),
      );
      connection.on(
        RoomEvent.ParticipantAttributesChanged,
        (_attributes, participant) => {
          if (isCurrent() && participant.kind === ParticipantKind.AGENT)
            agentReady();
        },
      );
      connection.on(RoomEvent.ParticipantDisconnected, (participant) => {
        if (!isCurrent() || participant.kind !== ParticipantKind.AGENT) return;
        stop();
        if (endedForSilence.current)
          setNotice(
            "No voice was heard for 30 seconds, so the call ended. Start again whenever you’re ready.",
          );
        else
          onError(
            "The voice assistant disconnected. Start a new call or continue in chat.",
          );
      });
      connection.on(RoomEvent.Reconnecting, () => {
        transportReady = false;
        if (isCurrent()) setState("reconnecting");
      });
      connection.on(RoomEvent.Reconnected, () => {
        transportReady = true;
        agentReady();
      });
      connection.on(
        RoomEvent.DataReceived,
        (bytes, participant, _kind, topic) => {
          if (!isCurrent()) return;
          if (
            topic === "support.end" &&
            participant?.kind === ParticipantKind.AGENT
          ) {
            endedForSilence.current = true;
            return;
          }
          if (
            topic !== "support.answer" ||
            participant?.kind !== ParticipantKind.AGENT
          )
            return;
          try {
            const payload = JSON.parse(new TextDecoder().decode(bytes));
            if (
              typeof payload.question === "string" &&
              typeof payload.answer?.text === "string" &&
              Array.isArray(payload.answer.articles)
            ) {
              setLastAnswer(payload.answer);
              answerCallback.current(payload.question, payload.answer);
            }
          } catch {
            onError(
              "A voice response could not be displayed. Please try typing.",
            );
          }
        },
      );
      connection.on(RoomEvent.Disconnected, () => {
        if (room.current === connection) stop();
      });
      await connection.connect(credentials.url, credentials.token);
      if (attempt.current !== currentAttempt) {
        await connection.disconnect();
        return;
      }
      transportReady = true;
      setActiveRoom(connection);
      await connection.startAudio();
      if (!isCurrent()) {
        await connection.disconnect();
        return;
      }
      await connection.localParticipant.setMicrophoneEnabled(true);
      if (attempt.current !== currentAttempt) {
        await connection.disconnect();
        return;
      }
      microphoneReady = true;
      setMediaReady(true);
      connection.localParticipant.on(
        ParticipantEvent.IsSpeakingChanged,
        (speaking: boolean) => {
          if (!isCurrent()) return;
          if (!speaking) {
            pauseTimer.current = setTimeout(clearTalkTimers, PAUSE_GRACE_MS);
            return;
          }
          clearTimeout(pauseTimer.current);
          if (talkTimer.current) return;
          talkTimer.current = setTimeout(() => {
            clearTalkTimers();
            if (!isCurrent()) return;
            // Turning the mic off ends the turn, so the agent answers what it heard so far.
            void connection.localParticipant
              .setMicrophoneEnabled(false)
              .then(() => {
                if (!isCurrent()) return;
                setMuted(true);
                setNotice(
                  "You spoke for over 90 seconds. Pooja will answer what she heard, then listen for your next question.",
                );
                cutOff.current = "waiting";
                // If nothing usable was heard, Pooja won't reply; listen again anyway.
                resumeTimer.current = setTimeout(() => {
                  if (isCurrent() && cutOff.current === "waiting") resumeMic();
                }, 10_000);
              });
          }, TALK_LIMIT_MS);
        },
      );
      setDeviceId(connection.getActiveDevice("audioinput") || "default");
      starting.current = false;
      void Room.getLocalDevices("audioinput")
        .then((available) => {
          if (isCurrent()) setDevices(available);
        })
        .catch(() => {
          /* Browser default microphone remains available. */
        });
      agentTimer.current = setTimeout(() => {
        if (!isCurrent()) return;
        onError(
          "Pooja couldn’t join the call. Please try again or type your question.",
        );
        stop();
      }, 45000);
      agentReady();
    } catch (error) {
      if (attempt.current === currentAttempt) {
        onError(
          error instanceof Error
            ? error.message
            : "Voice could not connect. Please try typing.",
        );
        stop();
      }
    }
  }

  async function toggleMute() {
    const connection = room.current;
    if (!connection || !mediaReady || muteBusy.current) return;
    muteBusy.current = true;
    try {
      await connection.localParticipant.setMicrophoneEnabled(muted);
      if (room.current === connection) {
        setMuted(!muted);
        setNotice("");
        resetCutOff();
      }
    } catch {
      if (room.current === connection)
        onError("Microphone access failed. Check your browser permissions.");
    } finally {
      if (room.current === connection) muteBusy.current = false;
    }
  }

  async function selectMicrophone(id: string) {
    const connection = room.current;
    if (!connection) return;
    setDeviceBusy(true);
    try {
      await connection.switchActiveDevice("audioinput", id);
      if (room.current === connection) setDeviceId(id);
    } catch {
      if (room.current === connection)
        onError(
          "Could not switch microphones. Your previous microphone is still selected.",
        );
    } finally {
      if (room.current === connection) setDeviceBusy(false);
    }
  }

  const inCall = state !== "off";
  const connecting = state === "connecting" || state === "reconnecting";
  const status =
    state === "off"
      ? "Let’s talk."
      : state === "connecting"
        ? "Connecting…"
        : state === "reconnecting"
          ? "Reconnecting…"
          : muted
            ? "Microphone muted"
            : state === "speaking"
              ? "Pooja is speaking"
              : state === "thinking"
                ? "Finding an answer…"
                : "I’m listening";

  if (compact && !inCall) return null;

  return (
    <section
      className={`voice-experience${compact ? " voice-compact" : ""}`}
      aria-label="Voice support"
    >
      {!compact && (
        <>
          <div className="voice-stage">
            <div className="visualizer-space">
              {activeRoom ? (
                <Suspense fallback={<RestingBars />}>
                  <LiveKitVisualizer room={activeRoom} />
                </Suspense>
              ) : (
                <RestingBars />
              )}
            </div>
            <h2 role="status">{status}</h2>
            <p className="voice-subtitle">
              {notice
                ? notice
                : !inCall
                  ? "A question, a problem, a place to start."
                  : connecting
                    ? "Getting your voice session ready."
                    : muted
                      ? "You can still hear the assistant."
                      : state === "speaking"
                        ? "Please let Pooja finish, then ask your next question."
                        : state === "thinking"
                          ? "Finding an answer."
                          : "Go ahead. Tell me what you need help with."}
            </p>
            {lastAnswer && (
              <button
                className="voice-caption"
                onClick={() =>
                  lastAnswer.kind === "handoff" && lastAnswer.draft
                    ? onRequest(lastAnswer.draft)
                    : onChat()
                }
              >
                <span>{lastAnswer.text}</span>
                <strong>
                  {lastAnswer.kind === "handoff"
                    ? "Raise a support request"
                    : "Read in chat"}
                  <ArrowUpRight size={14} />
                </strong>
              </button>
            )}
          </div>
          {!inCall && (
            <div className="voice-start-actions">
              <button
                className="start-conversation"
                type="button"
                onClick={() => void start()}
              >
                <Phone size={18} />
                Start conversation
              </button>
              <p>Your microphone turns on when you start.</p>
            </div>
          )}
        </>
      )}
      {inCall && (
        <div className="call-controls" role="group" aria-label="Call controls">
          {compact && (
            <button
              className="compact-call-state"
              type="button"
              onClick={onVoice}
            >
              <span className="call-status-dot" />
              {status}
            </button>
          )}
          <div className="microphone-control">
            <button
              type="button"
              className="call-icon"
              aria-label={muted ? "Unmute microphone" : "Mute microphone"}
              aria-pressed={muted}
              disabled={!mediaReady || connecting || deviceBusy}
              onClick={() => void toggleMute()}
            >
              {muted ? <MicOff size={21} /> : <Mic size={21} />}
            </button>
            {!compact && devices.length > 0 && (
              <label className="microphone-select" title="Choose microphone">
                <ChevronDown size={15} aria-hidden="true" />
                <select
                  aria-label="Microphone"
                  value={deviceId}
                  disabled={!mediaReady || connecting || deviceBusy}
                  onChange={(event) =>
                    void selectMicrophone(event.target.value)
                  }
                >
                  <option value="default">Default microphone</option>
                  {devices
                    .filter((device) => device.deviceId !== "default")
                    .map((device) => (
                      <option key={device.deviceId} value={device.deviceId}>
                        {device.label || "Microphone"}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </div>
          {!compact && (
            <button
              type="button"
              className="call-icon"
              aria-label="Open conversation transcript"
              onClick={onChat}
            >
              <MessageCircle size={21} />
            </button>
          )}
          <button type="button" className="call-end" onClick={endCall}>
            <PhoneOff size={18} />
            <span>{connecting ? "Cancel" : "End call"}</span>
          </button>
        </div>
      )}
      {!compact && (
        <div className="voice-bottom-note">
          <span>Voice by LiveKit</span>
          <button onClick={onChat}>
            Prefer to type?
            <ArrowUpRight size={13} />
          </button>
        </div>
      )}
    </section>
  );
}
