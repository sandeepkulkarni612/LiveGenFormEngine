using System.Net.WebSockets;
using System.Text;

namespace LiveGenFormEngineServer.Services
{
    public class WebSocketService
    {
        private readonly Dictionary<string, WebSocket> _sockets = new();
        private readonly object _lock = new();

        public string AddSocket(WebSocket socket)
        {
            var id = Guid.NewGuid().ToString();
            lock (_lock)
            {
                _sockets[id] = socket;
            }
            return id;
        }

        public void RemoveSocket(string id)
        {
            lock (_lock)
            {
                if (_sockets.TryGetValue(id, out var ws))
                {
                    try { ws.CloseAsync(WebSocketCloseStatus.NormalClosure, "Closed", CancellationToken.None).Wait(); } catch { }
                    _sockets.Remove(id);
                }
            }
        }

        public async Task HandleAsync(string connectionId, WebSocket socket)
        {
            var buffer = new byte[4 * 1024];
            try
            {
                var result = await socket.ReceiveAsync(new ArraySegment<byte>(buffer), CancellationToken.None);
                while (!result.CloseStatus.HasValue)
                {
                    if (result.MessageType == WebSocketMessageType.Text)
                    {
                        var message = Encoding.UTF8.GetString(buffer, 0, result.Count);

                        // Echo back to the sender
                        await SendAsync(socket, $"Echo: {message}");

                        // Broadcast to all others
                        await BroadcastExceptAsync(connectionId, $"From {connectionId}: {message}");
                    }

                    result = await socket.ReceiveAsync(new ArraySegment<byte>(buffer), CancellationToken.None);
                }
                await socket.CloseAsync(result.CloseStatus.Value, result.CloseStatusDescription, CancellationToken.None);
            }
            finally
            {
                RemoveSocket(connectionId);
            }
        }

        public async Task SendAsync(WebSocket socket, string message)
        {
            if (socket.State == WebSocketState.Open)
            {
                var bytes = Encoding.UTF8.GetBytes(message);
                await socket.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, CancellationToken.None);
            }
        }

        public async Task BroadcastAsync(string message)
        {
            var bytes = Encoding.UTF8.GetBytes(message);
            List<Task> tasks = new();
            lock (_lock)
            {
                foreach (var ws in _sockets.Values)
                {
                    if (ws.State == WebSocketState.Open)
                        tasks.Add(ws.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, CancellationToken.None));
                }
            }
            await Task.WhenAll(tasks);
        }

        public async Task BroadcastExceptAsync(string excludedId, string message)
        {
            var bytes = Encoding.UTF8.GetBytes(message);
            List<Task> tasks = new();
            lock (_lock)
            {
                foreach (var kv in _sockets)
                {
                    if (kv.Key == excludedId) continue;
                    if (kv.Value.State == WebSocketState.Open)
                        tasks.Add(kv.Value.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, CancellationToken.None));
                }
            }
            await Task.WhenAll(tasks);
        }
    }
}
