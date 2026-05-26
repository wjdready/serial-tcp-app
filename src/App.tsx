import { useState, useEffect, useRef } from 'react';
import { listen } from '@tauri-apps/api/event';
import ConfigPanel from './components/ConfigPanel';
import ReceiveArea from './components/ReceiveArea';
import SendArea from './components/SendArea';
import './App.css';

function App() {
  const [isConnected, setIsConnected] = useState(false);
  const [receivedMessages, setReceivedMessages] = useState<string[]>([]);
  const [leftWidth, setLeftWidth] = useState(300); // 左侧面板宽度
  const [topHeight, setTopHeight] = useState(50); // 接收区高度百分比
  const isDraggingVertical = useRef(false);
  const isDraggingHorizontal = useRef(false);

  useEffect(() => {
    const unlistenSerial = listen<string>('serial-data', (event) => {
      setReceivedMessages((prev) => [...prev, event.payload]);
    });

    const unlistenTcp = listen<string>('tcp-data', (event) => {
      setReceivedMessages((prev) => [...prev, event.payload]);
    });

    return () => {
      unlistenSerial.then((fn) => fn());
      unlistenTcp.then((fn) => fn());
    };
  }, []);

  // 垂直拖动（左右调整）
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingVertical.current) {
        const newWidth = e.clientX;
        if (newWidth >= 200 && newWidth <= 500) {
          setLeftWidth(newWidth);
        }
      }
    };

    const handleMouseUp = () => {
      isDraggingVertical.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // 水平拖动（上下调整）
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingHorizontal.current) {
        const container = document.querySelector('.right-panel');
        if (container) {
          const rect = container.getBoundingClientRect();
          const newHeight = ((e.clientY - rect.top) / rect.height) * 100;
          if (newHeight >= 20 && newHeight <= 80) {
            setTopHeight(newHeight);
          }
        }
      }
    };

    const handleMouseUp = () => {
      isDraggingHorizontal.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const handleConnect = (_type: 'serial' | 'tcp') => {
    setIsConnected(true);
  };

  const handleDisconnect = () => {
    setIsConnected(false);
  };

  const handleClearReceive = () => {
    setReceivedMessages([]);
  };

  const handleAddSentData = (_data: string) => {
    // 这个函数会被传递给 ReceiveArea，但实际逻辑在 ReceiveArea 内部
    // 这里只是为了满足接口要求
  };

  const handleVerticalDragStart = () => {
    isDraggingVertical.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const handleHorizontalDragStart = () => {
    isDraggingHorizontal.current = true;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
  };

  return (
    <div className="app-container">
      <div className="left-panel" style={{ width: `${leftWidth}px` }}>
        <ConfigPanel
          onConnect={handleConnect}
          onDisconnect={handleDisconnect}
          isConnected={isConnected}
        />
      </div>
      <div className="resizer-vertical" onMouseDown={handleVerticalDragStart} />
      <div className="right-panel">
        <div className="receive-area-wrapper" style={{ height: `${topHeight}%` }}>
          <ReceiveArea
            messages={receivedMessages}
            onClear={handleClearReceive}
            onAddSentData={handleAddSentData}
          />
        </div>
        <div className="resizer-horizontal" onMouseDown={handleHorizontalDragStart} />
        <div className="send-area-wrapper" style={{ height: `${100 - topHeight}%` }}>
          <SendArea isConnected={isConnected} />
        </div>
      </div>
    </div>
  );
}

export default App;
