import React from 'react';

function renderInlineBold(line) {
  const parts = [];
  const regex = /\*\*(.*?)\*\*/g;
  let lastIdx = 0;
  let match;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      parts.push(line.slice(lastIdx, match.index));
    }
    parts.push(
      <strong key={match.index} style={{ fontWeight: 600, color: '#f3f4f6' }}>
        {match[1]}
      </strong>
    );
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < line.length) {
    parts.push(line.slice(lastIdx));
  }
  return parts.length > 0 ? parts : [line];
}

export function MarkdownBlock({ text }) {
  if (!text) return null;

  const lines = text.split('\n');
  return (
    <div className="ai-content" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} style={{ height: '6px' }} />;

        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} style={{ margin: '10px 0 4px 0', color: 'var(--accent-cyan)', fontSize: '14px' }}>
              {line.slice(4)}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={idx} style={{ margin: '12px 0 6px 0', color: 'var(--accent-cyan)', fontSize: '16px' }}>
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith('* ') || line.startsWith('- ')) {
          return (
            <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', paddingLeft: '6px' }}>
              <span
                style={{
                  marginTop: '8px',
                  width: '5px',
                  height: '5px',
                  borderRadius: '50%',
                  background: 'var(--accent-cyan)',
                  flexShrink: 0,
                }}
              />
              <span>{renderInlineBold(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}
