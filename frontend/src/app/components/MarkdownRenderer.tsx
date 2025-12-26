import React from 'react';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

/**
 * A component that renders markdown-like content with proper styling.
 * Handles headings, lists, bold, italic, and inline code.
 */
const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, className = '' }) => {
  const lines = content.split('\n');

  // Parse inline markdown: **bold**, *italic*, `code`
  const parseInline = (text: string): React.ReactNode[] => {
    const elements: React.ReactNode[] = [];
    let remaining = text;
    let key = 0;

    while (remaining.length > 0) {
      // Bold: **text**
      const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
      // Italic: *text* (but not **)
      const italicMatch = remaining.match(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/);
      // Code: `text`
      const codeMatch = remaining.match(/`(.+?)`/);

      // Find the earliest match
      const matches = [
        boldMatch && { type: 'bold', match: boldMatch, index: boldMatch.index! },
        italicMatch && { type: 'italic', match: italicMatch, index: italicMatch.index! },
        codeMatch && { type: 'code', match: codeMatch, index: codeMatch.index! },
      ].filter(Boolean) as { type: string; match: RegExpMatchArray; index: number }[];

      if (matches.length === 0) {
        elements.push(remaining);
        break;
      }

      // Sort by index to get earliest match
      matches.sort((a, b) => a.index - b.index);
      const earliest = matches[0];

      // Add text before the match
      if (earliest.index > 0) {
        elements.push(remaining.slice(0, earliest.index));
      }

      // Add the styled element
      const content = earliest.match[1];
      switch (earliest.type) {
        case 'bold':
          elements.push(
            <strong key={key++} style={{ fontWeight: 600, color: '#1f2937' }}>
              {content}
            </strong>
          );
          break;
        case 'italic':
          elements.push(
            <em key={key++} style={{ fontStyle: 'italic' }}>
              {content}
            </em>
          );
          break;
        case 'code':
          elements.push(
            <code
              key={key++}
              style={{
                background: '#f3f4f6',
                padding: '2px 6px',
                borderRadius: '4px',
                fontFamily: 'monospace',
                fontSize: '0.875em',
              }}
            >
              {content}
            </code>
          );
          break;
      }

      // Continue with remaining text
      remaining = remaining.slice(earliest.index + earliest.match[0].length);
    }

    return elements;
  };

  const renderLine = (line: string, index: number): React.ReactNode => {
    // Main heading: #
    if (line.startsWith('# ')) {
      return (
        <h2
          key={index}
          style={{
            fontSize: '1.25rem',
            fontWeight: 700,
            color: '#1f2937',
            marginTop: index > 0 ? '24px' : '0',
            marginBottom: '12px',
            paddingBottom: '8px',
            borderBottom: '2px solid #00adef',
          }}
        >
          {parseInline(line.slice(2))}
        </h2>
      );
    }

    // Section heading: ##
    if (line.startsWith('## ')) {
      const text = line.slice(3);
      return (
        <h3
          key={index}
          style={{
            fontSize: '1.1rem',
            fontWeight: 600,
            color: '#374151',
            marginTop: '20px',
            marginBottom: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {parseInline(text)}
        </h3>
      );
    }

    // Sub-heading: ###
    if (line.startsWith('### ')) {
      const text = line.slice(4);
      return (
        <h4
          key={index}
          style={{
            fontSize: '1rem',
            fontWeight: 600,
            color: '#4b5563',
            marginTop: '16px',
            marginBottom: '8px',
          }}
        >
          {parseInline(text)}
        </h4>
      );
    }

    // Numbered list: 1. or 1)
    const numberedMatch = line.match(/^(\d+)[.)]\s+(.+)$/);
    if (numberedMatch) {
      return (
        <div
          key={index}
          style={{
            display: 'flex',
            gap: '12px',
            marginBottom: '8px',
            paddingLeft: '4px',
          }}
        >
          <span
            style={{
              color: '#00adef',
              fontWeight: 600,
              minWidth: '20px',
            }}
          >
            {numberedMatch[1]}.
          </span>
          <span style={{ flex: 1 }}>{parseInline(numberedMatch[2])}</span>
        </div>
      );
    }

    // Bullet list: - or *
    if (line.match(/^[-*]\s+/)) {
      const text = line.replace(/^[-*]\s+/, '');
      return (
        <div
          key={index}
          style={{
            display: 'flex',
            gap: '12px',
            marginBottom: '8px',
            paddingLeft: '4px',
          }}
        >
          <span
            style={{
              color: '#ff8c00',
              fontSize: '1.2em',
              lineHeight: 1,
            }}
          >
            •
          </span>
          <span style={{ flex: 1, lineHeight: 1.6 }}>{parseInline(text)}</span>
        </div>
      );
    }

    // Empty line
    if (!line.trim()) {
      return <div key={index} style={{ height: '12px' }} />;
    }

    // Regular paragraph
    return (
      <p key={index} style={{ marginBottom: '8px', lineHeight: 1.6 }}>
        {parseInline(line)}
      </p>
    );
  };

  return (
    <div className={className} style={{ fontSize: '0.925rem', color: '#374151' }}>
      {lines.map((line, index) => renderLine(line, index))}
    </div>
  );
};

export default MarkdownRenderer;

