import { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import CodeMirror from '@uiw/react-codemirror';
import { json5 } from 'codemirror-json5';
import JSON5 from 'json5';
import { EditorView } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { createTheme } from '@uiw/codemirror-themes';
import './SendArea.css';

// 使用与 vscDarkPlus 完全相同的颜色值
const vscDarkTheme = createTheme({
  theme: 'dark',
  settings: {
    background: '#1e1e1e',
    foreground: '#d4d4d4',
    caret: '#aeafad',
    selection: '#264f78',
    selectionMatch: '#264f78',
    lineHighlight: '#2a2a2a',
    gutterBackground: '#1e1e1e',
    gutterForeground: '#858585',
  },
  styles: [
    { tag: t.comment, color: '#858585' },                   // 注释 - 灰色
    { tag: t.lineComment, color: '#858585' },               // 单行注释 - 灰色
    { tag: t.blockComment, color: '#858585' },              // 多行注释 - 灰色
    { tag: t.propertyName, color: '#9cdcfe' },              // JSON 键名 - 浅蓝色
    { tag: t.string, color: '#ce9178' },                    // 字符串值 - 橙色
    { tag: t.number, color: '#b5cea8' },                    // 数字 - 浅绿色
    { tag: [t.bool, t.null], color: '#569cd6' },            // 布尔值和null - 蓝色
    { tag: [t.paren, t.bracket, t.brace], color: '#ffd700' },   // 括号 - 金色
    { tag: t.punctuation, color: '#d4d4d4' },               // 标点 - 浅灰色
  ],
});

interface SendAreaProps {
  isConnected: boolean;
}

export default function SendArea({ isConnected }: SendAreaProps) {
  const [sendText, setSendText] = useState('');
  const [hexMode, setHexMode] = useState(false);
  const [removeComments, setRemoveComments] = useState(true);
  const [autoMinify, setAutoMinify] = useState(true); // 默认开启自动压缩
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
    // JSON5 可以直接解析带注释的 JSON，无需先移除注释
    let textToProcess = text.trim();

    // 1. 尝试直接解析完整 JSON5
    try {
      const parsed = JSON5.parse(textToProcess);
      return JSON.stringify(parsed);
    } catch (e) {
      console.log('JSON5 parse failed:', e);
      // 2. 尝试提取并压缩带帧头帧尾的 JSON
      const jsonMatch = textToProcess.match(/[\{\[][\s\S]*[\}\]]/);
      if (jsonMatch) {
        try {
          const jsonStr = jsonMatch[0];
          const parsed = JSON5.parse(jsonStr);
          const before = textToProcess.substring(0, jsonMatch.index);
          const after = textToProcess.substring(jsonMatch.index! + jsonStr.length);
          const minified = JSON.stringify(parsed);

          // 拼接帧头 + 压缩的JSON + 帧尾
          return before + minified + after;
        } catch (e2) {
          console.log('JSON5 parse with frame failed:', e2);
          // JSON 解析失败，返回原文本
          return textToProcess;
        }
      }

      // 3. 没有找到 JSON 结构，返回原文本
      return textToProcess;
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
          bytes.push(parseInt(hexString.substring(i, i + 2), 16));
        }
        dataToSend = String.fromCharCode(...bytes);
      }

      await invoke('send_data', { data: dataToSend });

      // 将数据添加到接收区（由接收区的"显示发送"选项控制）
      if ((window as any).__addSentDataToReceiveArea) {
        (window as any).__addSentDataToReceiveArea(dataToSend);
      }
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
          <CodeMirror
            value={sendText}
            onChange={(value) => setSendText(value)}
            extensions={[
              json5(),
              EditorView.lineWrapping,
            ]}
            theme={vscDarkTheme}
            basicSetup={{
              lineNumbers: false,
              foldGutter: false,
              highlightActiveLine: false,
            }}
            style={{
              fontSize: `${fontSize}px`,
              height: '100%',
              fontFamily: '"JetBrains Mono", "Fira Code", "Consolas", "Monaco", "Courier New", "Microsoft YaHei", "微软雅黑", "SimHei", "黑体", sans-serif, monospace',
            }}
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
