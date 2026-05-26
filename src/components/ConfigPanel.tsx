import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import './ConfigPanel.css';

interface ConfigPanelProps {
  onConnect: (type: 'serial' | 'tcp') => void;
  onDisconnect: () => void;
  isConnected: boolean;
}

export default function ConfigPanel({ onConnect, onDisconnect, isConnected }: ConfigPanelProps) {
  const [connectionType, setConnectionType] = useState<'serial' | 'tcp'>('serial');
  const [serialPorts, setSerialPorts] = useState<string[]>([]);
  const [selectedPort, setSelectedPort] = useState('');
  const [baudRate, setBaudRate] = useState('9600');
  const [tcpHost, setTcpHost] = useState('127.0.0.1');
  const [tcpPort, setTcpPort] = useState('8080');

  useEffect(() => {
    loadSerialPorts();
  }, []);

  const loadSerialPorts = async () => {
    try {
      const ports = await invoke<string[]>('list_serial_ports');
      setSerialPorts(ports);
      if (ports.length > 0) {
        setSelectedPort(ports[0]);
      }
    } catch (error) {
      console.error('Failed to load serial ports:', error);
    }
  };

  const handleConnect = async () => {
    try {
      if (connectionType === 'serial') {
        await invoke('connect_serial', {
          config: {
            port: selectedPort,
            baud_rate: parseInt(baudRate),
          },
        });
      } else {
        await invoke('connect_tcp', {
          config: {
            host: tcpHost,
            port: parseInt(tcpPort),
          },
        });
      }
      onConnect(connectionType);
    } catch (error) {
      alert(`连接失败: ${error}`);
    }
  };

  const handleDisconnect = async () => {
    try {
      await invoke('disconnect');
      onDisconnect();
    } catch (error) {
      console.error('Disconnect failed:', error);
    }
  };

  return (
    <div className="config-panel">
      <h2>连接配置</h2>

      <div className="config-section">
        <label>连接类型</label>
        <select
          value={connectionType}
          onChange={(e) => setConnectionType(e.target.value as 'serial' | 'tcp')}
          disabled={isConnected}
        >
          <option value="serial">串口</option>
          <option value="tcp">TCP</option>
        </select>
      </div>

      {connectionType === 'serial' ? (
        <>
          <div className="config-section">
            <label>串口</label>
            <div className="port-select-group">
              <select
                value={selectedPort}
                onChange={(e) => setSelectedPort(e.target.value)}
                disabled={isConnected}
              >
                {serialPorts.map((port) => (
                  <option key={port} value={port}>
                    {port}
                  </option>
                ))}
              </select>
              <button onClick={loadSerialPorts} disabled={isConnected}>
                刷新
              </button>
            </div>
          </div>

          <div className="config-section">
            <label>波特率</label>
            <select
              value={baudRate}
              onChange={(e) => setBaudRate(e.target.value)}
              disabled={isConnected}
            >
              <option value="9600">9600</option>
              <option value="19200">19200</option>
              <option value="38400">38400</option>
              <option value="57600">57600</option>
              <option value="115200">115200</option>
            </select>
          </div>
        </>
      ) : (
        <>
          <div className="config-section">
            <label>主机地址</label>
            <input
              type="text"
              value={tcpHost}
              onChange={(e) => setTcpHost(e.target.value)}
              disabled={isConnected}
              placeholder="127.0.0.1"
            />
          </div>

          <div className="config-section">
            <label>端口</label>
            <input
              type="number"
              value={tcpPort}
              onChange={(e) => setTcpPort(e.target.value)}
              disabled={isConnected}
              placeholder="8080"
            />
          </div>
        </>
      )}

      <div className="config-actions">
        {!isConnected ? (
          <button className="btn-connect" onClick={handleConnect}>
            连接
          </button>
        ) : (
          <button className="btn-disconnect" onClick={handleDisconnect}>
            断开
          </button>
        )}
      </div>
    </div>
  );
}
