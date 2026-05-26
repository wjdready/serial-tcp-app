import { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import Editor from 'react-simple-code-editor';
import { highlight, languages } from 'prismjs';
import 'prismjs/components/prism-json';
import 'prismjs/themes/prism-tomorrow.css';
import './SendArea.css';

interface SendAreaProps {
  isConnected: boolean;
}

export default function SendArea({ isConnected }: SendAreaProps) {
  const [sendText, setSendText] = useState('');
  const [hexMode, setHexMode] = useState(false);
  const [removeComments, setRemoveComments] = useState(true);
  const [autoMinify, setAutoMinify] = useState(false);
  const [highlightEnabled, setHighlightEnabled] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  const [fontSize, setFontSize] = useState(14);
  const editorRef = useRef<HTMLDivElement>(null);

  // 移除注释（支持 // 和 /* */ 风格）
  const stripComments = (text: string): string => {
    // 移除单行注释 //
    let result = text.replace(/\/\/.*$/gm, '');
    // 移除多行注释 /* */
    result = result.replace(/\/\*[\s\S]*?\*\//g, '');
    return result;
  };

  // 智能压缩：移除多余空格，但保留字符串内的空格
  const minifyJSON = (text: string): string => {
    try {
      const parsed = JSON.parse(text);
      return JSON.stringify(parsed);
    } catch {
      // 如果不是有效 JSON，进行简单的空格压缩
      // 保留引号内的内容
      const parts: string[] = [];
      let inString = false;
      let stringChar = '';
      let current = '';

      for (let i = 0; i < text.length; i++) {
        const char = text[i];
        const prevChar = i > 0 ? text[i - 1] : '';

        if ((char === '"' || char === "'") && prevChar !== '\\') {
          if (!inString) {
            inString = true;
            stringChar = char;
            // 添加之前累积的非字符串部分（去除多余空格）
            if (current.trim()) {
              parts.push(current.trim());
            }
            current = char;
          } else if (char === stringChar) {
            inString = false;
            current += char;
            parts.push(current);
            current = '';
          } else {
            current += char;
          }
        } else {
          current += char;
        }
      }

      if (current.trim()) {
        parts.push(current.trim());
      }

      return parts.join(' ');
    }
  };

  // 处理发送数据
  const processData = (text: string): string => {
    let processed = text;

    // 移除注释
    if (removeComments) {
      processed = stripComments(processed);
    }

    // 自动压缩
    if (autoMinify) {
      processed = minifyJSON(processed);
    }

    return processed.trim();
  };

  const handleSend = async () => {
    if (!sendText.trim()) {
      return;
    }

    try {
      let dataToSend = processData(sendText);

      if (hexMode) {
        // 将十六进制字符串转换为字节
        const hexString = dataToSend.replace(/\s/g, '');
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

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const getPreviewData = (): string => {
    return processData(sendText);
  };

  // Ctrl + 滚轮缩放
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        setFontSize((prev) => {
          const delta = e.deltaY > 0 ? -1 : 1;
          const newSize = prev + delta;
          return Math.max(10, Math.min(24, newSize)); // 限制在 10-24px
        });
      }
    };

    const element = editorRef.current;
    if (element) {
      element.addEventListener('wheel', handleWheel, { passive: false });
      return () => element.removeEventListener('wheel', handleWheel);
    }
  }, []);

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
          <label>
            <input
              type="checkbox"
              checked={removeComments}
              onChange={(e) => setRemoveComments(e.target.checked)}
            />
            移除注释
          </label>
          <label>
            <input
              type="checkbox"
              checked={autoMinify}
              onChange={(e) => setAutoMinify(e.target.checked)}
            />
            自动压缩
          </label>
          <label>
            <input
              type="checkbox"
              checked={highlightEnabled}
              onChange={(e) => setHighlightEnabled(e.target.checked)}
            />
            代码高亮
          </label>
          <button
            className="btn-preview"
            onClick={() => setShowPreview(!showPreview)}
          >
            {showPreview ? '隐藏预览' : '显示预览'}
          </button>
        </div>
      </div>

      <div className="send-content-wrapper" ref={editorRef}>
        {highlightEnabled && !hexMode ? (
          <Editor
            value={sendText}
            onValueChange={setSendText}
            highlight={(code: string) => highlight(code, languages.json, 'json')}
            padding={15}
            style={{
              fontFamily: '"Courier New", monospace',
              fontSize: fontSize,
              backgroundColor: '#1e1e1e',
              color: '#d4d4d4',
              minHeight: '100%',
              outline: 'none',
            }}
            textareaClassName="code-editor-textarea"
            placeholder="输入要发送的数据...&#10;支持多行和注释"
          />
        ) : (
          <textarea
            className="send-content"
            value={sendText}
            onChange={(e) => setSendText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              hexMode
                ? '输入十六进制数据 (例如: 48656C6C6F)'
                : '输入要发送的数据...\n支持多行和注释'
            }
            spellCheck={false}
            style={{ fontSize: `${fontSize}px` }}
          />
        )}
      </div>

      {showPreview && (
        <div className="send-preview">
          <div className="preview-header">预览（实际发送内容）</div>
          <pre className="preview-content">{getPreviewData()}</pre>
        </div>
      )}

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
