import React, { useEffect, useRef } from 'react';

export default function NumericInput({ value, onValueChange, min = 0, max, decimal = false, className = '', ...props }) {
  const inputRef = useRef(null);

  useEffect(() => {
    const numeric = Number(value);
    let message = '';
    if (value !== '' && value != null && Number.isFinite(numeric)) {
      if (numeric < min) message = `Masukkan angka minimal ${min}.`;
      if (max != null && numeric > max) message = `Masukkan angka maksimal ${max}.`;
    }
    inputRef.current.setCustomValidity(message);
  }, [max, min, value]);

  return (
    <input
      {...props}
      ref={inputRef}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      pattern={decimal ? '[0-9]+([.][0-9]+)?' : '[0-9]+'}
      className={className}
      value={value ?? ''}
      onChange={(event) => {
        const next = decimal ? event.target.value.replace(',', '.') : event.target.value;
        if ((decimal ? /^\d*\.?\d*$/ : /^\d*$/).test(next)) onValueChange(next);
      }}
    />
  );
}
