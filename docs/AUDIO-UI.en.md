# Compact library and direct audio outputs (1.3 beta)

[Español](AUDIO-UI.es.md) · [Main guide](GUIDE.en.md)

The library has compact pads and a list view, with search, collections and shortcuts. Icons are assigned locally from filename/category hints (voice, laughter, alarms, chill, instruments, games and music). They are suggestions, not audio recognition or extracted cover art. Renaming a sound can change its suggested icon. The original audio remains unchanged.

The bottom mixer stays visible:

- **To game:** music sent through the configured virtual output.
- **Only me:** independent local headphone volume. The headphone button mutes only local listening.
- **My voice:** microphone gain, up to 200%. Its button enables/disables physical microphone capture. Music send never controls voice gain.

Use **Activate for games** in the sidebar to connect voice and music. Check the real voice meter, then use Help to record six seconds from the virtual microphone. Adjust your voice gain before increasing music. **Clear voice**, in Audio settings, applies a 75 Hz high-pass filter and gentle compression; switch it off to compare with the unprocessed microphone. No cloud speech service is involved. Filters can change the voice's character; they cannot recover a bad input recording.

## Playback changes and limits

Local output now uses `AudioContext.destination` with device selection through `AudioContext.setSinkId`. The game mix crosses one local MediaStream into a second AudioContext that renders directly to the virtual device. The outputs no longer play live streams through HTML audio elements, eliminating that intermediate player's buffering path. Source files still use Electron's media decoder; their playback rate is held at 1×. See [Chrome's direct audio device routing documentation](https://developer.chrome.com/blog/audiocontext-setsinkid/).

This addresses a plausible buffering path for the reported temporary acceleration; the original intermittent symptom was not reproduced or proven to originate there. Virtual drivers, Windows device formats and game voice processing can still affect audio. PulsePad does not alter driver sample-rate settings automatically.

Tests check real Web Audio stream levels, a 440 Hz tone in the second output context before/after suspension, media-time progression during repeated routing, 1× rate enforcement, pause/seek, isolated output errors, saved profiles and an 80-sound library at the minimum window size. An additional local probe of the real CABLE Input → CABLE Output bridge captured the reference tone at 439.45 Hz, RMS 0.0807 and 48 kHz (440 Hz source). This establishes signal through VB-CABLE on this PC; it does not verify physical microphone quality or reception in a running game. If a game cuts music, check its noise suppression, automatic gain, sensitivity and push-to-talk settings, then compare with the local virtual-mic recording.

The application includes its own SVG/PNG/ICO brand asset, window icon, executable icon, installer icon and favicon. Builds remain unsigned. Library files and profile settings are preserved.

Hosted CI uses explicit silent output devices because the runner has no physical audio endpoint. The local device and VB-CABLE checks are separate from that CI path.
