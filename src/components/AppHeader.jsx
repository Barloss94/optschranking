import LoginBox from './LoginBox';

export default function AppHeader({
  user,
  profile,
  profileLoading,
  profileError,
  onRetryProfile,
  isAdmin,
  season,
  seasons = [],
  onSelectSeason,
  finaleLocked,
  onToggleFinaleLock,
  onUndoDecline,
  undoDisabled,
  onExport,
  onReset
}) {
  return (
    <header
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
        gap: 12,
        flexWrap: 'wrap'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0 }}>OPTSCH RANKING {season?.year || ''}</h1>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span>Seizoen</span>
          <select
            aria-label="Selecteer Rankingseizoen"
            value={season?.id || ''}
            onChange={(event) => onSelectSeason?.(event.target.value)}
            style={{ color: '#fff', background: '#19251d', border: '1px solid #816c38', borderRadius: 8, padding: 8 }}
          >
            {seasons.map((item) => (
              <option key={item.id} value={item.id}>
                {item.year}{item.is_active ? ' · Actief' : ' · Archief'}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <LoginBox user={user} profile={profile} profileLoading={profileLoading} profileError={profileError} onRetryProfile={onRetryProfile} />

        {isAdmin && (
          <>
            <button
              onClick={onToggleFinaleLock}
              style={{
                background: finaleLocked ? '#b71c1c' : '#1b5e20',
                color: '#fff',
                fontWeight: 'bold'
              }}
            >
              {finaleLocked ? '🔒 Deelnemerslijst gelockt' : '🔓 Deelnemerslijst open'}
            </button>

            <button onClick={onUndoDecline} disabled={undoDisabled}>
              ↩️ Undo afmelding
            </button>

            <button onClick={onExport}>📸 Download afbeelding</button>

            <button onClick={onReset} style={{ color: 'red' }}>
              Reset
            </button>
          </>
        )}
      </div>
    </header>
  );
}