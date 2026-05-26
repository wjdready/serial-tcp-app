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
  type: 'send' | 'receive'; // 发送或接收
}

interface ReceiveAreaProps {
  messages: string[];
  onClear: () => void;
  onAddSentData?: (data: string) => void; // 暴露添加发送数据的方法
}

export default function ReceiveArea({ messages, onClear, onAddSentData }: ReceiveAreaProps) {
  const [packets, setPackets] = useState<DataPacket[]>([]);
  const [autoFormat, setAutoFormat] = useState(false);
  const [highlightEnabled, setHighlightEnabled] = useState(true);
  const [showSentData, setShowSentData] = useState(true); // 是否显示发送的数据
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const [autoScrollLocked, setAutoScrollLocked] = useState(false); // 自动滚动是否被锁定
  const [fontSize, setFontSize] = useState(13);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isUserScrolling = useRef(false); // 标记用户是否正在手动滚动

  // 添加发送数据的方法
  const addSentData = (data: string) => {
    if (!showSentData) return; // 如果不显示发送数据，直接返回

    const newPacket: DataPacket = {
      id: Date.now(),
      data: data,
      originalData: data,
      timestamp: new Date(),
      isFormatted: false,
      type: 'send',
    };
    setPackets((prev) => [...prev, newPacket]);
    setShouldAutoScroll(true);
  };

  // 暴露方法给父组件
  useEffect(() => {
    if (onAddSentData) {
      (window as any).__addSentDataToReceiveArea = addSentData;
    }
  }, [onAddSentData, showSentData]);

  useEffect(() => {
    if (messages.length > 0) {
      const rawData = messages[messages.length - 1];
      const newPacket: DataPacket = {
        id: Date.now(),
        data: autoFormat ? formatJSON(rawData) : rawData,
        originalData: rawData,
        timestamp: new Date(),
        isFormatted: autoFormat,
        type: 'receive',
      };
      setPackets((prev) => [...prev, newPacket]);
      setShouldAutoScroll(true); // 新消息到达时允许自动滚动
    }
  }, [messages]);

  useEffect(() => {
    if (scrollRef.current && shouldAutoScroll && !autoScrollLocked) {
      isUserScrolling.current = true; // 标记为程序滚动
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      setShouldAutoScroll(false); // 滚动后重置标志
      // 延迟重置标记，避免触发滚动监听
      setTimeout(() => {
        isUserScrolling.current = false;
      }, 100);
    }
  }, [packets, shouldAutoScroll, autoScrollLocked]);

  // 监听用户手动滚动
  useEffect(() => {
    const scrollElement = scrollRef.current;
    if (!scrollElement) return;

    let lastScrollTop = scrollElement.scrollTop;

    const handleScroll = () => {
      if (isUserScrolling.current) return; // 忽略程序触发的滚动

      const { scrollTop, scrollHeight, clientHeight } = scrollElement;
      const isAtBottom = Math.abs(scrollHeight - scrollTop - clientHeight) < 5;
      const isScrollingUp = scrollTop < lastScrollTop;

      // 只有当用户向上滚动且不在底部时才锁定
      if (isScrollingUp && !isAtBottom && !autoScrollLocked) {
        setAutoScrollLocked(true);
      }
      // 如果用户滚动到底部，解锁自动滚动
      else if (isAtBottom && autoScrollLocked) {
        setAutoScrollLocked(false);
      }

      lastScrollTop = scrollTop;
    };

    scrollElement.addEventListener('scroll', handleScroll);
    return () => scrollElement.removeEventListener('scroll', handleScroll);
  }, [autoScrollLocked]);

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

    const element = scrollRef.current;
    if (element) {
      element.addEventListener('wheel', handleWheel, { passive: false });
      return () => element.removeEventListener('wheel', handleWheel);
    }
  }, []);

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

  // 手动解锁自动滚动并滚动到底部
  const handleUnlockAutoScroll = () => {
    setAutoScrollLocked(false);
    setShouldAutoScroll(true);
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
    const arrow = packet.type === 'send' ? '↑' : '↓';
    const arrowColor = packet.type === 'send' ? '#28a745' : '#007bff';
    const borderColor = packet.type === 'send' ? '#28a745' : '#007bff';

    // 代码高亮独立于格式化
    if (highlightEnabled) {
      return (
        <div key={packet.id} className="data-packet" style={{ borderLeftColor: borderColor }}>
          <div className="packet-header-row">
            <span style={{ color: arrowColor, fontWeight: 'bold', marginRight: '4px' }}>
              {arrow}
            </span>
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
          <div style={{ fontSize: `${fontSize}px` }}>
            <SyntaxHighlighter
              language="json"
              style={vscDarkPlus}
              customStyle={{
                margin: 0,
                padding: '10px',
                fontSize: 'inherit',
                background: '#1e1e1e',
                borderRadius: '4px',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
              wrapLines={true}
              wrapLongLines={true}
              codeTagProps={{
                style: {
                  fontSize: 'inherit',
                  lineHeight: '1.5',
                }
              }}
            >
              {packet.data}
            </SyntaxHighlighter>
          </div>
        </div>
      );
    }

    // 无高亮，纯文本显示
    return (
      <div key={packet.id} className="data-packet" style={{ borderLeftColor: borderColor }}>
        <div className="packet-header-row">
          <span style={{ color: arrowColor, fontWeight: 'bold', marginRight: '4px' }}>
            {arrow}
          </span>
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
        <pre className="packet-text" style={{ fontSize: `${fontSize}px` }}>
          {packet.data}
        </pre>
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
          <label className="control-label">
            <input
              type="checkbox"
              checked={showSentData}
              onChange={(e) => setShowSentData(e.target.checked)}
            />
            显示发送
          </label>
          {autoScrollLocked && (
            <button
              className="btn-unlock-scroll"
              onClick={handleUnlockAutoScroll}
              title="点击滚动到底部并恢复自动滚动"
            >
              🔒 已锁定
            </button>
          )}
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
