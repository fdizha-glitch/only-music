import { useState, useCallback } from 'react';

interface Props {
  onSearch: (query: string) => void;
  loading: boolean;
}

export function SearchBar({ onSearch, loading }: Props) {
  const [value, setValue] = useState('');

  const submit = useCallback(() => {
    const q = value.trim();
    if (q) onSearch(q);
  }, [value, onSearch]);

  return (
    <div className="search-bar">
      <input
        className="search-input"
        type="text"
        placeholder="Search for videos…"
        value={value}
        maxLength={200}
        onChange={e => setValue(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && submit()}
        disabled={loading}
        aria-label="Search query"
      />
      <button
        className="btn btn-primary"
        onClick={submit}
        disabled={loading || !value.trim()}
        aria-label="Search"
      >
        {loading ? <span className="spinner" /> : 'Search'}
      </button>
    </div>
  );
}
