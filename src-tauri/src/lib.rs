use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, State};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SerialConfig {
    pub port: String,
    pub baud_rate: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TcpConfig {
    pub host: String,
    pub port: u16,
}

#[derive(Debug, Clone)]
pub enum ConnectionType {
    Serial(Arc<Mutex<Option<Box<dyn serialport::SerialPort>>>>),
    Tcp(Arc<Mutex<Option<TcpStream>>>),
    None,
}

pub struct AppState {
    connection: Arc<Mutex<ConnectionType>>,
}

// 内部断开连接函数，不暴露给前端
async fn disconnect_internal(state: &State<'_, AppState>) {
    let old_connection = {
        let mut conn = state.connection.lock().await;
        let old = conn.clone();
        *conn = ConnectionType::None;
        old
    };

    match old_connection {
        ConnectionType::Serial(port) => {
            let mut port_guard = port.lock().await;
            *port_guard = None;
        }
        ConnectionType::Tcp(stream) => {
            let mut stream_guard = stream.lock().await;
            *stream_guard = None;
        }
        ConnectionType::None => {}
    }
}

#[tauri::command]
async fn list_serial_ports() -> Result<Vec<String>, String> {
    let ports = serialport::available_ports().map_err(|e| e.to_string())?;
    Ok(ports.into_iter().map(|p| p.port_name).collect())
}

#[tauri::command]
async fn connect_serial(
    config: SerialConfig,
    state: State<'_, AppState>,
    app: AppHandle,
) -> Result<(), String> {
    // 先断开旧连接
    disconnect_internal(&state).await;

    let port = serialport::new(&config.port, config.baud_rate)
        .timeout(std::time::Duration::from_millis(100))
        .open()
        .map_err(|e| e.to_string())?;

    let port = Arc::new(Mutex::new(Some(port)));
    let port_clone = port.clone();

    *state.connection.lock().await = ConnectionType::Serial(port);

    tokio::spawn(async move {
        let mut buffer = [0u8; 1024];
        loop {
            let read_result = {
                let mut port_guard = port_clone.lock().await;
                if let Some(ref mut serial_port) = *port_guard {
                    serial_port.read(&mut buffer)
                } else {
                    break;
                }
            };

            match read_result {
                Ok(n) if n > 0 => {
                    let data = String::from_utf8_lossy(&buffer[..n]).to_string();
                    let _ = app.emit("serial-data", data);
                }
                Ok(_) => {
                    tokio::time::sleep(tokio::time::Duration::from_millis(10)).await;
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::TimedOut => {
                    tokio::time::sleep(tokio::time::Duration::from_millis(10)).await;
                }
                Err(_) => break,
            }
        }
    });

    Ok(())
}

#[tauri::command]
async fn connect_tcp(
    config: TcpConfig,
    state: State<'_, AppState>,
    app: AppHandle,
) -> Result<(), String> {
    // 先断开旧连接
    disconnect_internal(&state).await;

    let addr = format!("{}:{}", config.host, config.port);
    let stream = TcpStream::connect(&addr)
        .await
        .map_err(|e| e.to_string())?;

    let stream = Arc::new(Mutex::new(Some(stream)));
    let stream_clone = stream.clone();

    *state.connection.lock().await = ConnectionType::Tcp(stream);

    tokio::spawn(async move {
        let mut buffer = [0u8; 1024];
        loop {
            let read_result = {
                let mut stream_guard = stream_clone.lock().await;
                if let Some(ref mut tcp_stream) = *stream_guard {
                    tcp_stream.read(&mut buffer).await
                } else {
                    break;
                }
            };

            match read_result {
                Ok(n) if n > 0 => {
                    let data = String::from_utf8_lossy(&buffer[..n]).to_string();
                    let _ = app.emit("tcp-data", data);
                }
                Ok(_) => break,
                Err(_) => break,
            }
        }
    });

    Ok(())
}

#[tauri::command]
async fn send_data(data: String, state: State<'_, AppState>) -> Result<(), String> {
    let connection = state.connection.lock().await.clone();

    match connection {
        ConnectionType::Serial(port) => {
            let mut port_guard = port.lock().await;
            if let Some(ref mut serial_port) = *port_guard {
                serial_port
                    .write_all(data.as_bytes())
                    .map_err(|e| e.to_string())?;
                Ok(())
            } else {
                Err("Serial port not connected".to_string())
            }
        }
        ConnectionType::Tcp(stream) => {
            let mut stream_guard = stream.lock().await;
            if let Some(ref mut tcp_stream) = *stream_guard {
                tcp_stream
                    .write_all(data.as_bytes())
                    .await
                    .map_err(|e| e.to_string())?;
                Ok(())
            } else {
                Err("TCP connection not established".to_string())
            }
        }
        ConnectionType::None => Err("No connection established".to_string()),
    }
}

#[tauri::command]
async fn disconnect(state: State<'_, AppState>) -> Result<(), String> {
    disconnect_internal(&state).await;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(AppState {
            connection: Arc::new(Mutex::new(ConnectionType::None)),
        })
        .invoke_handler(tauri::generate_handler![
            list_serial_ports,
            connect_serial,
            connect_tcp,
            send_data,
            disconnect
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
