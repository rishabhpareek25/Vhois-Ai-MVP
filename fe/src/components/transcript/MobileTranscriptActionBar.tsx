type Props = {
  onInfo: () => void;
  onSpeakers: () => void;
};

export function MobileTranscriptActionBar({ onInfo, onSpeakers }: Props) {
  return (
    <nav className="tx-mobile-bar" aria-label="Transcript actions">
      <button type="button" onClick={onInfo}>
        Info
      </button>
      <button type="button" onClick={onSpeakers}>
        Speakers
      </button>
    </nav>
  );
}
