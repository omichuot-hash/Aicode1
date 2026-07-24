import React from 'react';
import { themeTokens } from './theme';

export type CueStatus = 'draft' | 'ai_proposed' | 'human_reviewed' | 'approved' | 'qc_failed' | 'qc_passed' | 'locked' | 'released';

interface BadgeProps {
  status: CueStatus;
  label?: string;
}

export const StatusBadge: React.FC<BadgeProps> = ({ status, label }) => {
  const getColors = (st: CueStatus) => {
    switch (st) {
      case 'approved':
      case 'qc_passed':
      case 'released':
        return { bg: 'rgba(87, 197, 154, 0.15)', text: themeTokens.colors.status.success, border: 'rgba(87, 197, 154, 0.3)' };
      case 'qc_failed':
        return { bg: 'rgba(255, 107, 122, 0.15)', text: themeTokens.colors.status.danger, border: 'rgba(255, 107, 122, 0.3)' };
      case 'ai_proposed':
        return { bg: 'rgba(111, 211, 255, 0.15)', text: themeTokens.colors.status.aiProposed, border: 'rgba(111, 211, 255, 0.3)' };
      case 'locked':
        return { bg: 'rgba(227, 184, 102, 0.15)', text: themeTokens.colors.status.locked, border: 'rgba(227, 184, 102, 0.3)' };
      default:
        return { bg: 'rgba(170, 180, 196, 0.15)', text: themeTokens.colors.status.draft, border: 'rgba(170, 180, 196, 0.3)' };
    }
  };

  const style = getColors(status);

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 8px',
        borderRadius: '4px',
        fontSize: '12px',
        fontWeight: 600,
        backgroundColor: style.bg,
        color: style.text,
        border: `1px solid ${style.border}`,
        textTransform: 'uppercase',
        letterSpacing: '0.05em'
      }}
    >
      {label || status.replace('_', ' ')}
    </span>
  );
};
