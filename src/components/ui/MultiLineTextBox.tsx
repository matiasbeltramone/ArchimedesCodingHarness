import React, { useState, useCallback } from 'react';

export interface MultiLineTextBoxProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'onBlur'> {
  label: string;
  value?: string;
  placeholder?: string;
  rows?: number;
  cols?: number;
  onChange?: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onBlur?: (event: React.FocusEvent<HTMLTextAreaElement>) => void;
  name?: string;
}

/**
 * @param {MultiLineTextBoxProps} props
 * @returns {JSX.Element}
 */
const MultiLineTextBox: React.FC<MultiLineTextBoxProps> = ({
  label,
  value = '',
  placeholder,
  rows = 5,
  cols = 50,
  onChange,
  onBlur,
  name,
  ...rest
}) => {
  const [internalValue, setInternalValue] = useState(value);

  // Use useCallback to memoize the change handler for performance
  const handleChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInternalValue(event.target.value);
    if (onChange) {
      onChange(event);
    }
  }, [onChange]);

  // Use useCallback to memoize the blur handler
  const handleBlur = useCallback((event: React.FocusEvent<HTMLTextAreaElement>) => {
    if (onBlur) {
      onBlur(event);
    }
  }, [onBlur]);

  return (
    <div className="relative">
      {/* Label */}
      <label htmlFor={name} className="block text-white mb-2 font-medium">{label}</label>

      {/* Glassmorphism Container */}
      <div
        className="relative bg-white/10 backdrop-blur-lg border border-white/20 rounded-xl shadow-xl transition-all duration-300 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500"
        {...rest}
      >
        <textarea
          id={name}
          name={name}
          rows={rows}
          cols={cols}
          value={internalValue}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          className="w-full resize-y bg-transparent text-white placeholder-gray-400 focus:outline-none p-3" // p-3 for padding, resize-y to allow vertical resizing
          style={{ minHeight: `${rows * 25}px` }} // Optional hint for height based on rows
        />
      </div>
    </div>
  );
};

export default MultiLineTextBox;