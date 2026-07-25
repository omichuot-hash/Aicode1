import React, { useState } from 'react';
import { themeTokens } from '../facade/theme';
import { StatusBadge, CueStatus } from '../facade/Badge';

export interface SubtitleCueData {
  id: string;
  sequence_num: number;
  start_time_ms: number;
  end_time_ms: number;
  source_text: string;
  target_text: string;
  speaker: string;
  status: CueStatus;
  cps: number;
}

interface VirtualizedSubtitleTableProps {
  cues: SubtitleCueData[];
  onCueChange?: (id: string, newTargetText: string) => void;
  selectedCueId?: string;
  onSelectCue?: (id: string) => void;
}

const ROW_HEIGHT = 44;
const VISIBLE_CONTAINER_HEIGHT = 440;

export const VirtualizedSubtitleTable: React.FC<VirtualizedSubtitleTableProps> = ({
  cues,
  onCueChange,
  selectedCueId,
  onSelectCue
}) => {
  const [scrollTop, setScrollTop] = useState(0);

  const totalCues = cues.length;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 2);
  const endIndex = Math.min(totalCues, Math.ceil((scrollTop + VISIBLE_CONTAINER_HEIGHT) / ROW_HEIGHT) + 2);

  const visibleCues = cues.slice(startIndex, endIndex);

  const formatMs = (ms: number) => {
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    const h = Math.floor(m / 60);
    const remSec = s % 60;
    const remMs = ms % 1000;
    return `${h.toString().padStart(2, '0')}:${(m % 60).toString().padStart(2, '0')}:${remSec.toString().padStart(2, '0')}.${remMs.toString().padStart(3, '0')}`;
  };

  return (
    <div
      style={{
        backgroundColor: themeTokens.colors.canvas,
        border: `1px solid ${themeTokens.colors.border}`,
        borderRadius: '8px',
        overflow: 'hidden',
        fontFamily: themeTokens.typography.fontFamily
      }}
    >
      {/* Table Header */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '60px 140px 140px 1fr 1fr 70px 110px',
          backgroundColor: themeTokens.colors.surface1,
          borderBottom: `1px solid ${themeTokens.colors.border}`,
          padding: '10px 12px',
          fontWeight: 600,
          fontSize: '12px',
          color: themeTokens.colors.brandGold,
          textTransform: 'uppercase'
        }}
      >
        <div>#</div>
        <div>Start</div>
        <div>End</div>
        <div>Source Text</div>
        <div>Vietnamese Target</div>
        <div>CPS</div>
        <div>Status</div>
      </div>

      {/* Virtualized Body */}
      <div
        onScroll={e => setScrollTop(e.currentTarget.scrollTop)}
        style={{
          height: `${VISIBLE_CONTAINER_HEIGHT}px`,
          overflowY: 'auto',
          position: 'relative'
        }}
      >
        <div style={{ height: `${totalCues * ROW_HEIGHT}px`, position: 'relative' }}>
          {visibleCues.map((cue, relativeIdx) => {
            const actualIdx = startIndex + relativeIdx;
            const isSelected = selectedCueId === cue.id;

            return (
              <div
                key={cue.id}
                onClick={() => onSelectCue && onSelectCue(cue.id)}
                style={{
                  position: 'absolute',
                  top: `${actualIdx * ROW_HEIGHT}px`,
                  left: 0,
                  right: 0,
                  height: `${ROW_HEIGHT}px`,
                  display: 'grid',
                  gridTemplateColumns: '60px 140px 140px 1fr 1fr 70px 110px',
                  alignItems: 'center',
                  padding: '0 12px',
                  backgroundColor: isSelected ? themeTokens.colors.surface3 : (actualIdx % 2 === 0 ? themeTokens.colors.surface1 : themeTokens.colors.surface2),
                  borderBottom: `1px solid ${themeTokens.colors.border}`,
                  fontSize: '13px',
                  color: themeTokens.colors.textPrimary,
                  cursor: 'pointer'
                }}
              >
                <div style={{ fontFamily: themeTokens.typography.monoFamily, color: themeTokens.colors.textSecondary }}>
                  {cue.sequence_num}
                </div>
                <div style={{ fontFamily: themeTokens.typography.monoFamily, fontSize: '12px' }}>
                  {formatMs(cue.start_time_ms)}
                </div>
                <div style={{ fontFamily: themeTokens.typography.monoFamily, fontSize: '12px' }}>
                  {formatMs(cue.end_time_ms)}
                </div>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: '8px' }}>
                  {cue.source_text}
                </div>
                <div>
                  <input
                    type="text"
                    value={cue.target_text}
                    onChange={e => onCueChange && onCueChange(cue.id, e.target.value)}
                    style={{
                      width: '100%',
                      backgroundColor: 'transparent',
                      border: isSelected ? `1px solid ${themeTokens.colors.brandGold}` : '1px solid transparent',
                      color: themeTokens.colors.textPrimary,
                      fontSize: '13px',
                      borderRadius: '4px',
                      padding: '2px 4px'
                    }}
                  />
                </div>
                <div
                  style={{
                    fontFamily: themeTokens.typography.monoFamily,
                    fontSize: '12px',
                    color: cue.cps > 17 ? themeTokens.colors.status.danger : themeTokens.colors.textSecondary
                  }}
                >
                  {cue.cps.toFixed(1)}
                </div>
                <div>
                  <StatusBadge status={cue.status} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
