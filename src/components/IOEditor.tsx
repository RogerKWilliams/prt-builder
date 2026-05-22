import { useState } from 'react';

export type IOEntry = {
  id: string;
  ioText: string;
  sourceInjectionText?: string;
  injectionKind?: 'core' | 'supplementary';
};

interface IOEditorProps {
  entry: IOEntry;
  onChange: (id: string, ioText: string) => void;
  onRemove: (id: string) => void;
}

export function IOEditor({ entry, onChange, onRemove }: IOEditorProps) {
  const [showSource, setShowSource] = useState(false);

  const hasSource = !!entry.sourceInjectionText;
  const isEdited =
    hasSource &&
    entry.ioText.trim() !== entry.sourceInjectionText!.trim() &&
    entry.ioText.trim().length > 0;

  return (
    <div className="io-editor">
      {hasSource && !isEdited && (
        <div className="io-editor__source-ref">
          <span className="io-editor__source-label">
            FRT injection{entry.injectionKind ? ` (${entry.injectionKind})` : ''}:
          </span>
          <span className="io-editor__source-text">{entry.sourceInjectionText}</span>
        </div>
      )}
      {hasSource && isEdited && (
        <div className="io-editor__source-collapsed">
          <button
            type="button"
            className="io-editor__show-source"
            onClick={() => setShowSource(!showSource)}
          >
            {showSource ? 'Hide source injection' : 'Show source injection'}
          </button>
          {showSource && (
            <span className="io-editor__source-text">{entry.sourceInjectionText}</span>
          )}
        </div>
      )}
      <div className="io-editor__row">
        <input
          type="text"
          className="io-editor__input"
          placeholder="Intermediate objective text..."
          value={entry.ioText}
          onChange={(e) => onChange(entry.id, e.target.value)}
        />
        <button
          type="button"
          className="io-editor__remove"
          onClick={() => onRemove(entry.id)}
          title="Remove"
        >
          &times;
        </button>
      </div>
    </div>
  );
}
