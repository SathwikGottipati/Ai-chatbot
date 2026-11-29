import {
  BarVisualizer,
  RoomContext,
  useVoiceAssistant,
} from "@livekit/components-react";
import type { Room } from "livekit-client";

function AgentBars() {
  const { state, audioTrack } = useVoiceAssistant();
  return (
    <BarVisualizer
      className="agent-bars"
      state={state}
      trackRef={audioTrack}
      barCount={5}
      options={{ minHeight: 12, maxHeight: 100 }}
      aria-hidden="true"
    />
  );
}

export default function LiveKitVisualizer({ room }: { room: Room }) {
  return (
    <RoomContext.Provider value={room}>
      <AgentBars />
    </RoomContext.Provider>
  );
}
