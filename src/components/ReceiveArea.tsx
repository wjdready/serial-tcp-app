import { useEffect, useRef } from 'react';
import './ReceiveArea.css';

interface ReceiveAreaProps {
  messages: string[];
  onClear: () => void;
}

export default function ReceiveArea({ messages, onClear }: ReceiveAreaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.scrollTop = textareaRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="receive-area">
      <div className="receive-header">
        <h3>接收区</h3>
        <button className="btn-clear" onClick={onClear}>
          清空
        </button>
      </div>
      <textarea
        ref={textareaRef}
        className="receive-content"
        value={messages.join('')}
        readOnly
        placeholder="等待接收数据..."
      />
    </div>
  );
}
