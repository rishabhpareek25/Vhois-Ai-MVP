type Props = {
  onExtend: () => void;
  extending?: boolean;
  onSignInLater: () => void;
};

export function SessionExtendModal({ onExtend, extending, onSignInLater }: Props) {
  return (
    <div className="session-extend-backdrop" role="presentation">
      <div className="session-extend-modal" role="dialog" aria-labelledby="session-extend-title">
        <h2 id="session-extend-title">Session expiring</h2>
        <p>
          Your sign-in is about to expire. Extend your session to keep your recording, upload, and edits intact.
        </p>
        <div className="session-extend-actions">
          <button type="button" className="btn btn-primary" disabled={extending} onClick={onExtend}>
            {extending ? "Extending…" : "Extend session"}
          </button>
          <button type="button" className="btn btn-ghost" disabled={extending} onClick={onSignInLater}>
            Sign in again later
          </button>
        </div>
      </div>
    </div>
  );
}
