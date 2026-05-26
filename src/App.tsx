import { useState, useEffect } from 'react';
import { listen } from '@tauri-apps/api/event';
import ConfigPanel from './components/ConfigPanel';
import ReceiveArea from './components/ReceiveArea';
import SendArea from './components/SendArea';
import './App.css';

function App() {
  const [isConnected, setIsConnected] = useState(false);
  const [receivedMessages, setReceivedMessages] = useState<string[]>([]);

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

  return (
    <div className="app-container">
      <div className="left-panel">
        <ConfigPanel
          onConnect={handleConnect}
          onDisconnect={handleDisconnect}
          isConnected={isConnected}
        />
      </div>
      <div className="right-panel">
        <ReceiveArea
          messages={receivedMessages}
          onClear={handleClearReceive}
          onAddSentData={handleAddSentData}
        />
        <SendArea isConnected={isConnected} />
      </div>
    </div>
  );
}

export default App;
