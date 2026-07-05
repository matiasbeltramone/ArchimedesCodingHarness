import React, { useState, useCallback } from 'react';

interface MultilineInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

/**
 * A reusable textarea component that supports multi-line input and custom newline handling (Shift+Enter).
 */
const MultilineInput: React.FC<MultilineInputProps> = ({ value, onChange, placeholder }) => {
  const [internalValue, setInternalValue] = useState(value);

  // Handler to update the state and notify the parent component
  const handleChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = event.target.value;
    setInternalValue(newValue);
    onChange(newValue);
  }, [onChange]);

  // Handler to intercept Shift + Enter key press
  const handleKeyDown = useCallback((event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Check for Shift + Enter combination
    if (event.shiftKey && event.key === 'Enter') {
      event.preventDefault(); // Prevent the default behavior (like adding a newline automatically by some browsers/contexts)
      
      // Instead of letting the browser handle it, we simulate inserting a newline character (\n) 
      // if the intent is to force a line break within the text area's value.
      // Note: For standard textarea behavior, simply allowing it might suffice, 
      // but this implementation explicitly handles the key combination as requested.
      setInternalValue(prev => prev + '\n');
    }
  }, []);

  return (
    <textarea
      value={internalValue}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      placeholder={placeholder || "Type here, use Shift+Enter for a new line"}
      rows={5} // Set a reasonable number of rows for multi-line view
      className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-800 transition duration-150 resize-y"
      spellCheck="false" // Disable spell check for text input
    />
  );
};

export default MultilineInput;