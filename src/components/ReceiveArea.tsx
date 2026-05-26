import { useEffect, useRef, useState } from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import './ReceiveArea.css';

interface DataPacket {
  id: number;
  data: string;
  originalData: string; // 保存原始数据
  timestamp: Date;
  isFormatted: boolean;
}

interface ReceiveAreaProps {
  messages: string[];
  onClear: () => void;
}

export default function ReceiveArea({ messages, onClear }: ReceiveAreaProps) {
  const [packets, setPackets] = useState<DataPacket[]>([]);
  const [autoFormat, setAutoFormat] = useState(false);
  const [highlightEnabled, setHighlightEnabled] = useState(true);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length > 0) {
      const rawData = messages[messages.length - 1];
      const newPacket: DataPacket = {
        id: Date.now(),
        data: autoFormat ? formatJSON(rawData) : rawData,
        originalData: rawData,
        timestamp: new Date(),
        isFormatted: autoFormat,
      };
      setPackets((prev) => [...prev, newPacket]);
      setShouldAutoScroll(true); // 新消息到达时允许自动滚动
    }
  }, [messages]);

  useEffect(() => {
    if (scrollRef.current && shouldAutoScroll) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      setShouldAutoScroll(false); // 滚动后重置标志
    }
  }, [packets, shouldAutoScroll]);

  const formatJSON = (data: string): string => {
    // 1. 先尝试直接解析完整 JSON
    try {
      const parsed = JSON.parse(data);
      return JSON.stringify(parsed, null, 2);
    } catch {
      // 2. 尝试提取并解析带帧头帧尾的 JSON
      const jsonMatch = data.match(/[\{\[][\s\S]*[\}\]]/);
      if (jsonMatch) {
        try {
          const jsonStr = jsonMatch[0];
          const parsed = JSON.parse(jsonStr);
          const before = data.substring(0, jsonMatch.index);
          const after = data.substring(jsonMatch.index! + jsonStr.length);
          const formatted = JSON.stringify(parsed, null, 2);

          if (before || after) {
            return before + '\n' + formatted + '\n' + after;
          }
          return formatted;
        } catch {
          // 3. JSON 解析失败，尝试部分格式化
          return formatPartialJSON(data);
        }
      }

      // 4. 没有找到 JSON 结构，尝试部分格式化
      return formatPartialJSON(data);
    }
  };

  // 部分格式化：即使 JSON 不完整也尝试美化
  const formatPartialJSON = (data: string): string => {
    let result = data;
    let indent = 0;
    let formatted = '';
    let inString = false;
    let stringChar = '';

    for (let i = 0; i < result.length; i++) {
      const char = result[i];
      const prevChar = i > 0 ? result[i - 1] : '';

      // 检测字符串边界
      if ((char === '"' || char === "'") && prevChar !== '\\') {
        if (!inString) {
          inString = true;
          stringChar = char;
        } else if (char === stringChar) {
          inString = false;
        }
      }

      if (!inString) {
        if (char === '{' || char === '[') {
          formatted += char + '\n';
          indent++;
          formatted += '  '.repeat(indent);
        } else if (char === '}' || char === ']') {
          formatted += '\n';
          indent = Math.max(0, indent - 1);
          formatted += '  '.repeat(indent) + char;
        } else if (char === ',') {
          formatted += char + '\n';
          formatted += '  '.repeat(indent);
        } else if (char === ':') {
          formatted += char + ' ';
        } else if (char !== '\n' && char !== '\r') {
          formatted += char;
        }
      } else {
        formatted += char;
      }
    }

    return formatted.trim();
  };

  const handleClear = () => {
    setPackets([]);
    onClear();
  };

  // 切换单个数据包的格式化状态
  const togglePacketFormat = (id: number) => {
    setPackets((prev) =>
      prev.map((packet) => {
        if (packet.id === id) {
          if (packet.isFormatted) {
            // 恢复原始数据
            return {
              ...packet,
              data: packet.originalData,
              isFormatted: false,
            };
          } else {
            // 格式化数据
            return {
              ...packet,
              data: formatJSON(packet.originalData),
              isFormatted: true,
            };
          }
        }
        return packet;
      })
    );
    // 不触发自动滚动
  };

  const renderPacket = (packet: DataPacket) => {
    // 代码高亮独立于格式化
    if (highlightEnabled) {
      return (
        <div key={packet.id} className="data-packet">
          <div className="packet-header-row">
            <div className="packet-timestamp">
              {packet.timestamp.toLocaleTimeString()}
            </div>
            <button
              className="btn-format-mini"
              onClick={() => togglePacketFormat(packet.id)}
              title={packet.isFormatted ? '压缩为单行' : '展开格式化'}
            >
              {packet.isFormatted ? '▲' : '▼'}
            </button>
          </div>
          <SyntaxHighlighter
            language="json"
            style={vscDarkPlus}
            customStyle={{
              margin: 0,
              padding: '10px',
              fontSize: '13px',
              background: '#1e1e1e',
              borderRadius: '4px',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
            wrapLines={true}
            wrapLongLines={true}
          >
            {packet.data}
          </SyntaxHighlighter>
        </div>
      );
    }

    // 无高亮，纯文本显示
    return (
      <div key={packet.id} className="data-packet">
        <div className="packet-header-row">
          <div className="packet-timestamp">
            {packet.timestamp.toLocaleTimeString()}
          </div>
          <button
            className="btn-format-mini"
            onClick={() => togglePacketFormat(packet.id)}
            title={packet.isFormatted ? '压缩为单行' : '展开格式化'}
          >
            {packet.isFormatted ? '▲' : '▼'}
          </button>
        </div>
        <pre className="packet-text">{packet.data}</pre>
      </div>
    );
  };

  return (
    <div className="receive-area">
      <div className="receive-header">
        <h3>接收区</h3>
        <div className="receive-controls">
          <label className="control-label">
            <input
              type="checkbox"
              checked={autoFormat}
              onChange={(e) => setAutoFormat(e.target.checked)}
            />
            自动格式化
          </label>
          <label className="control-label">
            <input
              type="checkbox"
              checked={highlightEnabled}
              onChange={(e) => setHighlightEnabled(e.target.checked)}
            />
            代码高亮
          </label>
          <button className="btn-clear" onClick={handleClear}>
            清空
          </button>
        </div>
      </div>
      <div className="receive-content" ref={scrollRef}>
        {packets.length === 0 ? (
          <div className="empty-message">等待接收数据...</div>
        ) : (
          packets.map(renderPacket)
        )}
      </div>
    </div>
  );
}
