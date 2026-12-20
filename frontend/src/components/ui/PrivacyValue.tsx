import React from 'react';
import { formatINR } from '../../utils/formatters';

interface PrivacyValueProps {
  amount: number;
  visible: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Blur-unblur privacy mask instead of abrupt text replacement.
 */
export const PrivacyValue: React.FC<PrivacyValueProps> = ({
  amount,
  visible,
  className = '',
  style,
}) => {
  return (
    <span
      className={`inline-block font-mono-num transition-all duration-300 ease-out select-none ${className}`}
      style={{
        ...style,
        filter: visible ? 'blur(0px)' : 'blur(8px)',
        opacity: visible ? 1 : 0.45,
        transform: visible ? 'scale(1)' : 'scale(0.985)',
      }}
      aria-label={visible ? formatINR(amount) : 'Hidden amount'}
    >
      {visible ? formatINR(amount) : '₹ 24,500.00'}
    </span>
  );
};
