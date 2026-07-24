import React, { useState } from 'react';
import { themeTokens } from './theme';
import { StatusBadge, CueStatus } from './Badge';

export interface QCIssue {
  rule: string;
  severity: 'warning' | 'error';
  message: string;
}

export interface CueItem {
  id: string;
  sequence_num: number;
  start_time_ms: number;
  end_time_ms: number;
  source_text: string;
  target_text: string;
  status: CueStatus;
  issues?: QCIssue[];
  waiver_reason?: string;
}

interface QCPanelProps {
  cues: CueItem[];
  onApplyWaiver?: (cueId: string, reason: string) => void;
  onApproveCue?: (cueId: string) => void;
}

export const QCPanel: React.FC<QCPanelProps> = ({ cues, onApplyWaiver, onApproveCue }) => {
  const [selectedCueId, setSelectedCueId] = useState<string | null>(null);
  const [waiverText, setWaiverText] = useState<string>('');

  const cuesWithIssues = cues.filter(c => c.issues && c.issues.length > 0);
  const selectedCue = cues.find(c => c.id === selectedCueId);

  const handleWaiverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCueId && waiverText.trim() && onApplyWaiver) {
      onApplyWaiver(selectedCueId, waiverText.trim());
      setWaiverText('');
    }
  };

  return (
    <div
      style={{
        backgroundColor: themeTokens.colors.surface1,
        border: `1px solid ${themeTokens.colors.border}`,
        borderRadius: '8px',
        padding: '16px',
        color: themeTokens.colors.textPrimary,
        fontFamily: themeTokens.typography.fontFamily
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: themeTokens.colors.brandGold }}>
          Vietnamese Subtitle QC Issues ({cuesWithIssues.length})
        </h3>
      </div>

      {cuesWithIssues.length === 0 ? (
        <div style={{ padding: '24px 0', textAlign: 'center', color: themeTokens.colors.status.success }}>
          ✓ All cues passed Vietnamese OTT Quality Control
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          {/* List of issues */}
          <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
            {cuesWithIssues.map(cue => (
              <div
                key={cue.id}
                onClick={() => setSelectedCueId(cue.id)}
                style={{
                  padding: '10px',
                  marginBottom: '8px',
                  backgroundColor: selectedCueId === cue.id ? themeTokens.colors.surface3 : themeTokens.colors.surface2,
                  border: `1px solid ${selectedCueId === cue.id ? themeTokens.colors.brandGold : themeTokens.colors.border}`,
                  borderRadius: '6px',
                  cursor: 'pointer'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontWeight: 600 }}>Cue #{cue.sequence_num}</span>
                  <StatusBadge status={cue.status} />
                </div>
                <div style={{ fontSize: '13px', color: themeTokens.colors.textSecondary, marginBottom: '6px' }}>
                  {cue.target_text}
                </div>
                {cue.issues?.map((issue, idx) => (
                  <div
                    key={idx}
                    style={{
                      fontSize: '12px',
                      color: issue.severity === 'error' ? themeTokens.colors.status.danger : themeTokens.colors.status.warning
                    }}
                  >
                    • [{issue.rule}] {issue.message}
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Issue Inspector & Waiver Actions */}
          <div style={{ backgroundColor: themeTokens.colors.surface2, padding: '12px', borderRadius: '6px', border: `1px solid ${themeTokens.colors.border}` }}>
            {selectedCue ? (
              <div>
                <h4 style={{ margin: '0 0 8px 0', fontSize: '14px' }}>Inspector — Cue #{selectedCue.sequence_num}</h4>
                <div style={{ marginBottom: '12px', fontSize: '13px' }}>
                  <strong>Text:</strong> {selectedCue.target_text}
                </div>

                {selectedCue.waiver_reason && (
                  <div style={{ padding: '8px', backgroundColor: 'rgba(227, 184, 102, 0.1)', border: `1px solid ${themeTokens.colors.brandGold}`, borderRadius: '4px', marginBottom: '12px', fontSize: '12px' }}>
                    <strong>Waiver Applied:</strong> {selectedCue.waiver_reason}
                  </div>
                )}

                {onApplyWaiver && (
                  <form onSubmit={handleWaiverSubmit} style={{ marginTop: '12px' }}>
                    <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px', color: themeTokens.colors.textSecondary }}>
                      Apply QC Waiver Reason:
                    </label>
                    <textarea
                      value={waiverText}
                      onChange={e => setWaiverText(e.target.value)}
                      placeholder="Specify editorial justification for waiver..."
                      style={{
                        width: '100%',
                        height: '60px',
                        backgroundColor: themeTokens.colors.surface1,
                        border: `1px solid ${themeTokens.colors.border}`,
                        color: themeTokens.colors.textPrimary,
                        borderRadius: '4px',
                        padding: '6px',
                        fontSize: '12px',
                        marginBottom: '8px'
                      }}
                    />
                    <button
                      type="submit"
                      disabled={!waiverText.trim()}
                      style={{
                        backgroundColor: themeTokens.colors.brandGold,
                        color: themeTokens.colors.canvas,
                        border: 'none',
                        borderRadius: '4px',
                        padding: '6px 12px',
                        fontWeight: 600,
                        fontSize: '12px',
                        cursor: waiverText.trim() ? 'pointer' : 'not-allowed',
                        opacity: waiverText.trim() ? 1 : 0.5
                      }}
                    >
                      Apply Waiver
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div style={{ color: themeTokens.colors.textSecondary, fontSize: '13px', textAlign: 'center', paddingTop: '40px' }}>
                Select a cue from the left panel to inspect issues or apply a waiver.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
