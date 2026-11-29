---
name: "August Voice Support"
description: "A white voice stage with real audio response and a compact support workflow."
colors:
  ink: "#22252b"
  muted: "#656b75"
  line: "#e7e9ed"
  accent: "#171717"
  accent-hover: "#353535"
  surface: "#fff"
  soft: "#f3f4f6"
  host: "#f5f6f8"
  bars: "#111"
  bars-rest: "#d6d6d2"
  control: "#f0f0ee"
  control-hover: "#e8e8e5"
  capsule: "#fafaf8"
  capsule-border: "#dededb"
  call-end: "#b3261e"
  call-end-bg: "#fce9e7"
  error: "#fff1ed"
  error-ink: "#983c24"
  field-border: "#dce0e7"
  composer-border: "#d8dce4"
  composer-focus: "#244fdd"
  message-bg: "#edf2ff"
  message-ink: "#203a7c"
  status: "#edf3ed"
  status-ink: "#42634b"
typography:
  display:
    fontFamily: "\"DM Sans\", sans-serif"
    fontSize: "26px"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "\"DM Sans\", sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.02em"
  title:
    fontFamily: "\"DM Sans\", sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: "\"DM Sans\", sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: "\"DM Sans\", sans-serif"
    fontSize: "12px"
    fontWeight: 400
  action:
    fontFamily: "\"DM Sans\", sans-serif"
    fontSize: "14px"
    fontWeight: 500
  metadata:
    fontFamily: "\"DM Sans\", sans-serif"
    fontSize: "11px"
    fontWeight: 400
rounded:
  badge: "4px"
  field: "6px"
  control: "7px"
  composer: "10px"
  compact-call: "12px"
  frame: "16px"
  launcher: "18px"
  pill: "999px"
  circle: "50%"
spacing:
  tight: "5px"
  small: "8px"
  control: "12px"
  compact: "16px"
  content: "20px"
  voice: "22px"
  roomy: "24px"
  wide: "40px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "11px 14px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "11px 14px"
  start-conversation:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    typography: "{typography.action}"
    rounded: "{rounded.pill}"
    padding: "12px 25px"
  navigation-active:
    backgroundColor: "{colors.control}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "10px"
  status-chip:
    backgroundColor: "{colors.status}"
    textColor: "{colors.status-ink}"
    rounded: "{rounded.badge}"
    padding: "4px 7px"
  widget-frame:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.frame}"
    width: "100%"
  voice-bars:
    backgroundColor: "{colors.bars}"
    rounded: "{rounded.pill}"
    width: "32px"
  call-controls:
    backgroundColor: "{colors.capsule}"
    rounded: "{rounded.pill}"
    padding: "8px"
    width: "100%"
  composer:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.composer}"
    padding: "12px 12px 8px"
---

# Design System: August Voice Support

## Overview

**Creative North Star: "The Open Voice Stage"**

The user-selected LiveKit reference establishes a white stage, five rounded black bars, compact navigation, and a restrained call-control capsule. August’s supplied logo anchors the header. DM Sans, generous space around the voice response, and small utility controls keep attention on the conversation. The name above describes this selected direction; it is not a separately commissioned brand identity.

This record is extracted from the implemented React components and stylesheet. The voice stage shares a bounded messenger with source-backed chat, help articles, and request review. The preview host remains visually subordinate. Browser access was previously denied: there are no current visual captures, and rendered spacing, responsiveness, logo appearance, and live audio behavior have not been visually verified. Code inspection and a passing build do not constitute visual approval.

**Key Characteristics:**
- White and near-black voice stage with quiet neutral surfaces.
- The supplied August logo, preserved as an image asset.
- Five bars driven by actual agent audio and state during a call.
- Compact controls, persistent conversation, and a movable widget.

## Colors

Near-black actions and bars sit on white; warm-gray call controls and cool-gray supporting surfaces give quiet separation. The frontmatter is normative. Sidecar tonal ramps are synthesized preview aids, not additional implemented colors.

### Primary

- **Near-black action** (`accent`, `accent-hover`): start, submit, send, launcher, caret, and general keyboard focus. The start pill has its own slightly different hover fill in code.
- **Black audio response** (`bars`): resting bars, highlighted bars, and speaking bars. Inactive live bars use `bars-rest`.

### Secondary

- **Quiet blue** (`message-bg`, `message-ink`, `composer-focus`): existing typed-message styling and composer focus, confined to the chat workflow.
- **Muted green** (`status`, `status-ink`): request badges. Connected and resolved indicators also use small green cues with text labels.
- **Call red** (`call-end`, `call-end-bg`): termination. Muted microphone and errors have separate red treatments; color is accompanied by labels or icons.
- **Warm error** (`error`, `error-ink`): errors in chat, voice, and request review.

### Neutral

- **White stage** (`surface`): the messenger, stage, fields, and inverse action text.
- **Charcoal and gray** (`ink`, `muted`): main text and supporting descriptions.
- **Quiet surfaces** (`soft`, `host`, `control`, `control-hover`, `capsule`): utility hovers, preview surround, microphone group, and call capsule.
- **Fine boundaries** (`line`, `capsule-border`, `field-border`, `composer-border`): navigation separators and editable or grouped controls.

Brand color is carried by the supplied logo rather than a recreated CSS swatch. Preserve the logo’s original artwork; no independent raspberry action token is implemented.

**The Real Response Rule.** Audio-reactive bars and status text must represent the actual call; the resting silhouette is static.

## Typography

DM Sans with a sans-serif fallback is the single implemented family. There is no serif welcome or mathematical type scale. Keep the tone direct and conversational.

- **Display:** the voice invitation and live status; the short-viewport override reduces it to 22px.
- **Headline:** help and requests headings.
- **Title:** common third-level headings; request and review contexts have local size overrides.
- **Body:** messages, with preserved line breaks and long-word wrapping. Help article copy uses 14px text with 1.85 line height.
- **Label:** navigation and call actions; primary and secondary buttons use 13px, weight 500.
- **Action:** the start-conversation pill.
- **Metadata:** subtitle-adjacent and utility information. The subtitle itself is 13px / 1.6. Some notices and request badges use 9–10px; these describe existing code, not a minimum for new content.

## Layout

The same vertical messenger powers `/embed` and the iframe. It fills 100dvh, has a maximum width of 1100px, and acts as an inline-size query container. The header has a 78px minimum height and 14px 22px padding. A horizontal Voice / Chat / Help / Requests navigation follows; Help is pushed toward the right on ordinary widths. Voice is the initial view. Chat, help, and request content scroll inside the remaining height.

The voice surface uses 22px horizontal insets. Its stage flexes to fill space, centers the bars and short status, and has a 260px minimum height. The visualizer space uses `clamp(120px, 23dvh, 190px)`. At rest, five bars have respective heights of 20%, 46%, 100%, 72%, and 36%; the bar group is 240px by 142px with 12px gaps. The action or active call capsule sits below the stage, followed by LiveKit attribution and a typing link. The stage scrolls when vertical space is constrained.

At container widths of 650px and above, the voice inset becomes 40px, the visualizer space becomes 290px high, and bars expand to a 350px by 210px group with 48px bar widths and 16px gaps. At viewport heights of 620px or below, the stage minimum becomes 190px, visualizer space 90px, and bar group height 85px. At container widths of 380px or below, navigation becomes evenly distributed with 40px minimum-height tabs, voice insets reduce to 16px, and controls tighten. At viewport widths of 360px or below, support content uses 16px side insets. The preview host simplifies at 600px.

The preview dock is a single fixed, movable group: expanded size is at most 460px by 704px, limited to the viewport minus 24px with a 52px lower bound. This size includes the frame, a 12px gap, and the 52px launcher; it is not the iframe’s content size. The frame contains a 32px minimum-height drag handle. Closed size is 52px square. Position is clamped with up to 12px viewport insets and saved by its bottom-right corner. Dragging works from the handle or launcher; arrow keys move 16px, Shift+arrows 40px, and Home restores the default 24px-right / 22px-bottom position. Resize and open/close preserve the corner where possible.

Chat content uses roughly 20px side insets; the composer remains outside its scrolling region. Request category and priority remain a two-column grid with a 12px gap. Do not describe that pair as a mobile stack.

## Elevation & Depth

The messenger interior is flat: white space, subtle fills, and one-pixel separators provide structure. The floating frame alone receives a substantial ambient shadow (`0 12px 48px #17233d26, 0 2px 8px #17233d0c`); its launcher uses `0 4px 14px #17171724`. Keep these shadows tied to the movable host layer rather than adding them to every support row.

Global keyboard focus uses a 2px action-colored outline with a 3px offset. Search and microphone-selector wrappers use a 2px offset; the chat composer keeps its explicit blue focus outline. The drag handle places focus inside its boundary so clipping does not hide it.

**The Bounded Surface Rule.** Keep the stage, scrollable support content, and active call controls within the shared messenger.

## Shapes

Pills define the voice interaction: fully rounded bars, start action, call capsule, microphone group, and end action. Microphone and transcript controls are circular, 42px square. Utility buttons, navigation, and standard actions use modest rounded corners. Fields are slightly tighter; the composer, compact call strip, floating frame, and launcher progressively increase in radius. Chat user bubbles use an asymmetric lower-right corner (`12px 12px 3px 12px`). Article and request lists remain divider-separated rows.

## Components

**Brand and header.** Use `web/public/august-logo.png`, the user-supplied August artwork, with alt text “August.” The preview header renders it at 140px by 40px; the messenger uses 116px by 32px. Current CSS uses object-fit cover and centered positioning. Header utility actions include new conversation when relevant and minimize inside the iframe. Logo appearance remains subject to the stated visual-verification limitation.

**Navigation.** Four compact icon-and-label buttons expose the active destination through `aria-current`. The active tab uses a neutral fill and weight 600; hover uses a lighter fill. Preserve the labels at small widths and keep the container-based responsive treatment.

**Voice bars and state.** Off-call and lazy-loading fallback use the static five-bar silhouette. In a connected room, LiveKit’s BarVisualizer receives the actual agent audio track and state, with five bars and a 12–100 height range. Bar height transitions take 90ms linear; background transitions take 160ms ease. A visible status heading announces connecting, reconnecting, listening, thinking, speaking, or muted state. Reduced-motion CSS removes bar transitions and CSS animations; audio-driven heights may still update.

**Start and call capsule.** Start conversation is a near-black pill with a phone icon and a 50px minimum height. The microphone starts only after activation. In-call controls group microphone mute, an available-device selector, transcript access, and a red End call action; connecting uses Cancel. Mute exposes `aria-pressed`, changes icon and tone, and retains a text status. Controls disable while media is unavailable, connecting, or switching devices. Native microphone selection has a visible wrapper focus ring. The capsule uses a 42px control height and a one-pixel boundary.

**Persistent call and answer caption.** Switching to chat, help, or requests keeps an active call visible as a compact rounded strip with status, mute, and termination. Off-call compact mode is absent. A recent voice answer is clamped to two lines and links to the full answer and sources or request review. Minimizing resets the voice component and disconnects capture; returning to another section alone does not end the call.

**Standard actions and fields.** Primary actions use the near-black token and white text; secondary actions use white with a fine border. Both have 42px minimum height and 11px 14px padding. Disabled controls use half opacity. Request fields are white, bordered, labeled, and use 12px text. Keep explicit busy and error feedback with the form.

**Chat composer and messages.** A bordered, rounded composer surrounds the textarea and owns its focus treatment. A small voice switch and 30px send control sit beneath the text. The textarea supports Enter to send and Shift+Enter for a newline. User messages use a light-blue bubble; assistant answers stay open on white and retain source links, feedback, and reviewed handoff. Suggested questions belong to the empty chat state.

**Request status and lists.** Small green status chips always contain text. Requests and help articles use rows with fine separators, not elevated cards. Long titles and message content wrap. Review, success, error, and empty states retain explicit explanatory copy.

**Floating container.** Use the framed iframe, drag handle, and launcher as one group. While dragging, iframe pointer events are disabled to preserve the gesture. Closing restores focus to the launcher and stops voice capture. Preserve the keyboard movement instructions and focus treatment.

## Do's and Don'ts

### Do:
- **Do** use the supplied logo asset and preserve the neutral voice-stage hierarchy.
- **Do** connect visualizer movement and status copy to actual audio and agent state.
- **Do** retain source links, reviewed requests, visible keyboard focus, and text alternatives.
- **Do** keep the expanded dock and launcher on screen as a single movable group.
- **Do** describe code-only verification honestly until permitted visual inspection is available.

### Don't:
- **Don't** replace the supplied logo with a typed approximation or invented mark.
- **Don't** simulate a live call with decorative looping bars or fake participants.
- **Don't** add camera or screen-sharing controls to this audio support flow.
- **Don't** put chat suggestion cards on the voice landing stage.
- **Don't** make speech necessary to complete the support workflow.
