import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import './SendArea.css';

interface SendAreaProps {
  isConnected: boolean;
}

export default function SendArea({ isConnected }: SendAreaProps) {
  const [sendText, setSendText] = useState('');
  const [hexMode, setHexMode] = useState(false);

  const handleSend = async () => {
    if (!sendText.trim()) {
      return;
    }

    try {
      let dataToSend = sendText;

      if (hexMode) {
        // 将十六进制字符串转换为字节
        const hexString = sendText.replace(/\s/g, '');
        if (!/^[0-9A-Fa-f]*$/.test(hexString)) {
          alert('十六进制格式错误');
          return;
        }
        const bytes = [];
        for (let i = 0; i < hexString.length; i += 2) {
          bytes.push(parseInt(hexString.substr(i, 2), 16));
        }
        dataToSend = String.fromCharCode(...bytes);
      }

      await invoke('send_data', { data: dataToSend });
    } catch (error) {
      alert(`发送失败: ${error}`);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      handleSend();
    }
  };

  return (
    <div className="send-area">
      <div className="send-header">
        <h3>发送区</h3>
        <div className="send-options">
          <label>
            <input
              type="checkbox"
              checked={hexMode}
              onChange={(e) => setHexMode(e.target.checked)}
            />
            十六进制
          </label>
        </div>
      </div>
      <textarea
        className="send-content"
        value={sendText}
        onChange={(e) => setSendText(e.target.value)}
        onKeyPress={handleKeyPress}
        placeholder={hexMode ? "输入十六进制数据 (例如: 48656C6C6F)" : "输入要发送的数据..."}
        disabled={!isConnected}
      />
      <div className="send-actions">
        <button
          className="btn-send"
          onClick={handleSend}
          disabled={!isConnected || !sendText.trim()}
        >
          发送 (Ctrl+Enter)
        </button>
        <button
          className="btn-clear-send"
          onClick={() => setSendText('')}
          disabled={!sendText}
        >
          清空
        </button>
      </div>
    </div>
  );
}
